package dev.erdm.skins;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.IOException;
import java.lang.reflect.Method;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import javax.imageio.ImageIO;
import net.skinsrestorer.api.PropertyUtils;
import net.skinsrestorer.api.SkinsRestorer;
import net.skinsrestorer.api.SkinsRestorerProvider;
import net.skinsrestorer.api.property.SkinIdentifier;
import net.skinsrestorer.api.property.SkinProperty;
import net.skinsrestorer.api.property.SkinVariant;
import org.bukkit.configuration.file.YamlConfiguration;
import org.bukkit.entity.Player;
import org.bukkit.plugin.Plugin;

/**
 * La skin que el jugador eligió en el launcher, sin que escriba nada. El launcher la deja en la app con su Discord
 * vinculado; aquí se le pregunta a la app y se le pone solo a quien tiene ese mismo Discord según DiscordSRV, que es
 * quien verifica a los jugadores al entrar. El nombre que mande el launcher nunca decide de quién es la skin.
 *
 * <p>Minecraft solo muestra skins firmadas por Mojang. Si la imagen es la de una cuenta, se usa la firma de esa cuenta;
 * si es una imagen propia, la firma se pide con el generador de SkinsRestorer y se guarda para no pedirla otra vez.</p>
 */
final class DelLauncher {
    private static final long REINTENTO_MS = 5 * 60_000;

    private record Skin(String jugador, String huella, boolean fino, String de) {
        String marca() {
            return huella + (fino ? "|slim" : "|classic");
        }
    }

    private final SkinsPlugin plugin;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(8)).build();
    private final File archivo;
    /** Lo último que dijo la app, por cuenta de Discord. */
    private final Map<String, Skin> porDiscord = new ConcurrentHashMap<>();
    /** Lo último que se le puso a cada jugador desde el launcher. */
    private final Map<UUID, String> puestas = new ConcurrentHashMap<>();
    private final Map<String, Long> fallos = new ConcurrentHashMap<>();
    private volatile long desde;
    private volatile boolean avisado;

    DelLauncher(SkinsPlugin plugin) {
        this.plugin = plugin;
        archivo = new File(plugin.getDataFolder(), "launcher.yml");
        YamlConfiguration y = YamlConfiguration.loadConfiguration(archivo);
        for (String k : y.getKeys(false)) {
            puestas.put(UUID.fromString(k), y.getString(k, ""));
        }
    }

    /** Si a este jugador lo viste el launcher, lo que haya en Mojang con su nombre no se le pone encima. */
    boolean manda(UUID id) {
        return puestas.containsKey(id);
    }

    /** Fuera del hilo principal, cada 30 s y al entrar alguien. De a uno: dos vueltas a la vez pedirían la misma firma. */
    synchronized void mirar() {
        List<Player> gente = List.copyOf(plugin.getServer().getOnlinePlayers());
        if (gente.isEmpty()) {
            return;
        }
        try {
            preguntar();
            avisado = false;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return;
        } catch (Exception e) {
            if (!avisado) {
                plugin.getLogger().warning("La app no dijo qué skins cambiaron: " + e.getMessage());
            }
            avisado = true; // con lo que ya se sabe se sigue igual
        }
        if (porDiscord.isEmpty()) {
            return;
        }
        for (Player p : gente) {
            String discord = discord(p.getUniqueId());
            Skin s = discord == null ? null : porDiscord.get(discord);
            if (s == null || !p.isOnline() || !s.jugador().equalsIgnoreCase(p.getName()) || s.marca().equals(puestas.get(p.getUniqueId()))) {
                continue;
            }
            String clave = p.getUniqueId() + s.marca();
            if (System.currentTimeMillis() < fallos.getOrDefault(clave, 0L)) {
                continue;
            }
            try {
                poner(p, s);
                fallos.remove(clave);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                return;
            } catch (Exception e) {
                fallos.put(clave, System.currentTimeMillis() + REINTENTO_MS);
                plugin.getLogger().warning("No se pudo poner la skin del launcher a " + p.getName() + ", se reintenta en 5 min: " + e);
            }
        }
    }

    private void preguntar() throws Exception {
        JsonObject r = JsonParser.parseString(new String(pedir("skins/cambios?desde=" + desde), StandardCharsets.UTF_8)).getAsJsonObject();
        for (JsonElement e : r.getAsJsonArray("skins")) {
            JsonObject o = e.getAsJsonObject();
            String huella = o.get("huella").getAsString();
            String de = o.has("de") && !o.get("de").isJsonNull() ? o.get("de").getAsString() : null;
            if (!huella.matches("[0-9a-f]{64}") || de != null && !de.matches("\\w{2,16}")) {
                continue;
            }
            porDiscord.put(o.get("discord").getAsString(), new Skin(o.get("jugador").getAsString(), huella, o.get("fino").getAsBoolean(), de));
        }
        desde = r.get("ahora").getAsLong();
    }

    private void poner(Player p, Skin s) throws Exception {
        SkinsRestorer sr = SkinsRestorerProvider.get();
        UUID id = p.getUniqueId();
        String nombre = "erdm-" + id;
        SkinProperty firma = null;
        byte[] png = pedir("skins/" + s.huella() + ".png");
        if (!HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(png)).equals(s.huella())) {
            throw new IOException("la imagen no es la que se eligió");
        }
        if (s.de() != null) {
            firma = deCuenta(s, png);
        }
        if (firma == null) {
            firma = sr.getMineSkinAPI().genSkin(png, s.fino() ? SkinVariant.SLIM : SkinVariant.CLASSIC).getProperty();
        }
        sr.getSkinStorage().setCustomSkinData(nombre, firma);
        sr.getPlayerStorage().setSkinIdOfPlayer(id, SkinIdentifier.ofCustom(nombre));
        anotar(id, s.marca());
        SkinProperty puesta = firma;
        plugin.getServer().getScheduler().runTask(plugin, () -> {
            if (p.isOnline()) {
                sr.getSkinApplier(Player.class).applySkin(p, puesta);
                p.sendActionBar(net.kyori.adventure.text.Component.text("Ya llevas la skin de tu launcher"));
            }
        });
        plugin.getLogger().info("Skin del launcher puesta a " + p.getName());
    }

    /** La firma de Mojang de la cuenta de donde se copió, si hoy sigue llevando esa misma imagen. */
    private SkinProperty deCuenta(Skin s, byte[] png) throws InterruptedException {
        try {
            JsonObject c = JsonParser.parseString(new String(bajar(HttpRequest.newBuilder(URI.create("https://api.minecraftservices.com/minecraft/profile/lookup/name/" + s.de()))), StandardCharsets.UTF_8)).getAsJsonObject();
            SkinsPlugin.Mojang m = plugin.mojang(UUID.fromString(c.get("id").getAsString().replaceFirst("(.{8})(.{4})(.{4})(.{4})(.{12})", "$1-$2-$3-$4-$5")));
            if (m == null || (PropertyUtils.getSkinVariant(m.skin()) == SkinVariant.SLIM) != s.fino()) {
                return null;
            }
            String url = PropertyUtils.getSkinTextureUrl(m.skin()).replaceFirst("^http:", "https:");
            if (!url.startsWith("https://textures.minecraft.net/")) {
                return null;
            }
            return iguales(bajar(HttpRequest.newBuilder(URI.create(url))), png) ? m.skin() : null;
        } catch (InterruptedException e) {
            throw e;
        } catch (Exception e) {
            return null; // se firma como imagen propia
        }
    }

    /** Los mismos píxeles a la vista: lo transparente no cuenta, y Mojang vuelve a comprimir el archivo. */
    static boolean iguales(byte[] a, byte[] b) throws IOException {
        BufferedImage x = ImageIO.read(new ByteArrayInputStream(a));
        BufferedImage y = ImageIO.read(new ByteArrayInputStream(b));
        if (x == null || y == null || x.getWidth() != y.getWidth() || x.getHeight() != y.getHeight()) {
            return false;
        }
        for (int i = 0; i < x.getWidth(); i++) {
            for (int j = 0; j < x.getHeight(); j++) {
                int p = x.getRGB(i, j);
                int q = y.getRGB(i, j);
                if (p != q && (p >>> 24 != 0 || q >>> 24 != 0)) {
                    return false;
                }
            }
        }
        return true;
    }

    // ---------------------------------------------------------------- la app

    /** La dirección y la clave son las de ERDM_Enlace, que ya habla con la app: no hay otra clave que cuidar. */
    private byte[] pedir(String ruta) throws Exception {
        Plugin enlace = plugin.getServer().getPluginManager().getPlugin("ERDM_Enlace");
        if (enlace == null) {
            throw new IOException("falta ERDM_Enlace");
        }
        String clave = enlace.getConfig().getString("clave", "").strip();
        String url = enlace.getConfig().getString("url", "wss://app.elrincondeminecraft.com/api/v1/enlace");
        if (clave.isEmpty() || !url.matches("wss://.+/api/v1/enlace|ws://(127\\.0\\.0\\.1|localhost)(:\\d+)?/api/v1/enlace")) {
            throw new IOException("ERDM_Enlace no tiene clave o su url no es la de la app");
        }
        return bajar(HttpRequest.newBuilder(URI.create(url.replaceFirst("^ws", "http").replaceFirst("enlace$", "") + ruta)).header("Authorization", "Bearer " + clave));
    }

    private byte[] bajar(HttpRequest.Builder q) throws IOException, InterruptedException {
        HttpResponse<byte[]> r = http.send(q.timeout(Duration.ofSeconds(12)).build(), HttpResponse.BodyHandlers.ofByteArray());
        if (r.statusCode() != 200) {
            throw new IOException("respondió " + r.statusCode());
        }
        return r.body();
    }

    /** El Discord verificado de ese jugador, o null. Sin depender del jar de DiscordSRV para compilar. */
    private String discord(UUID id) {
        Plugin srv = plugin.getServer().getPluginManager().getPlugin("DiscordSRV");
        if (srv == null || !srv.isEnabled()) {
            return null;
        }
        try {
            Object gestor = srv.getClass().getMethod("getAccountLinkManager").invoke(srv);
            if (gestor == null) {
                return null;
            }
            Class<?> c = gestor.getClass(); // la clase concreta puede no ser accesible: se usa la pública de la que hereda
            while (c.getSuperclass() != Object.class) {
                c = c.getSuperclass();
            }
            Method m = c.getMethod("getDiscordId", UUID.class);
            return (String) m.invoke(gestor, id);
        } catch (ReflectiveOperationException | LinkageError e) {
            return null;
        }
    }

    private void anotar(UUID id, String marca) throws IOException {
        puestas.put(id, marca);
        YamlConfiguration y = new YamlConfiguration();
        puestas.forEach((k, v) -> y.set(k.toString(), v));
        y.save(archivo);
    }
}
