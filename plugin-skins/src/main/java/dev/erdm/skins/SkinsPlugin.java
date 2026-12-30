package dev.erdm.skins;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import java.io.File;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import net.kyori.adventure.text.minimessage.MiniMessage;
import net.skinsrestorer.api.PropertyUtils;
import net.skinsrestorer.api.SkinsRestorer;
import net.skinsrestorer.api.SkinsRestorerProvider;
import net.skinsrestorer.api.property.SkinIdentifier;
import net.skinsrestorer.api.property.SkinProperty;
import org.bukkit.command.Command;
import org.bukkit.command.CommandSender;
import org.bukkit.configuration.file.YamlConfiguration;
import org.bukkit.entity.Player;
import org.bukkit.event.EventHandler;
import org.bukkit.event.EventPriority;
import org.bukkit.event.Listener;
import org.bukkit.event.player.PlayerJoinEvent;
import org.bukkit.plugin.java.JavaPlugin;

/**
 * El launcher cambia la skin en la cuenta de Minecraft del jugador. SkinsRestorer la guarda en caché y no vuelve a mirar
 * si el jugador eligió otra con /skin, así que aquí se compara al entrar y se pone la nueva. No se sube nada a ningún lado:
 * la skin ya viene firmada por Mojang.
 */
public final class SkinsPlugin extends JavaPlugin implements Listener {
    private static final MiniMessage MM = MiniMessage.miniMessage();
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(8)).build();
    /** Última skin de Mojang vista por jugador: "hash de la textura|modelo". */
    private final Map<UUID, String> vistas = new ConcurrentHashMap<>();
    private File archivo;

    private DelLauncher launcher;

    record Mojang(UUID id, SkinProperty skin, String huella) {}

    @Override
    public void onEnable() {
        archivo = new File(getDataFolder(), "vistas.yml");
        YamlConfiguration y = YamlConfiguration.loadConfiguration(archivo);
        for (String k : y.getKeys(false)) vistas.put(UUID.fromString(k), y.getString(k, ""));
        launcher = new DelLauncher(this);
        getServer().getPluginManager().registerEvents(this, this);
        getServer().getScheduler().runTaskTimerAsynchronously(this, launcher::mirar, 200L, 30L * 20L);
    }

    @EventHandler(priority = EventPriority.MONITOR)
    public void alEntrar(PlayerJoinEvent e) {
        Player p = e.getPlayer();
        getServer().getScheduler().runTaskLaterAsynchronously(this, launcher::mirar, 30L);
        // Dos miradas: Mojang puede tardar hasta un minuto en mostrar una skin recién cambiada
        for (long ticks : new long[] {40L, 75L * 20L}) {
            getServer().getScheduler().runTaskLaterAsynchronously(this, () -> mirar(p, false), ticks);
        }
    }

    @Override
    public boolean onCommand(CommandSender quien, Command c, String alias, String[] args) {
        if (!(quien instanceof Player p)) {
            quien.sendMessage("Solo para jugadores.");
            return true;
        }
        getServer().getScheduler().runTaskAsynchronously(this, () -> mirar(p, true));
        return true;
    }

    /** Fuera del hilo principal. Con pedida=true reemplaza también la skin elegida con /skin. */
    private void mirar(Player p, boolean pedida) {
        if (!p.isOnline() || launcher.manda(p.getUniqueId()) && !pedida) return;
        try {
            SkinsRestorer sr = SkinsRestorerProvider.get();
            Mojang m = mojang(sr, p.getName());
            if (m == null) {
                if (pedida) decir(p, "<yellow>No hay una cuenta de Minecraft con tu nombre.");
                return;
            }
            UUID id = p.getUniqueId();
            String antes = vistas.get(id);
            if (m.huella().equals(antes) && !pedida) return;

            Optional<SkinIdentifier> elegida = sr.getPlayerStorage().getSkinIdOfPlayer(id);
            boolean otra = elegida.isPresent() && !elegida.get().equals(SkinIdentifier.ofPlayer(m.id()));
            if (otra && !pedida) {
                anotar(id, m.huella());
                // La primera vez que lo vemos no sabemos si cambió algo: no se le molesta
                if (antes != null) decir(p, "<gray>Cambiaste tu skin de Minecraft. <green><click:run_command:'/miskin'><underlined>Usarla aquí</underlined></click>");
                return;
            }
            sr.getSkinStorage().setPlayerSkinData(m.id(), p.getName(), m.skin(), Instant.now().getEpochSecond());
            if (otra) sr.getPlayerStorage().removeSkinIdOfPlayer(id);
            anotar(id, m.huella());
            getServer().getScheduler().runTask(this, () -> {
                if (p.isOnline()) sr.getSkinApplier(Player.class).applySkin(p, m.skin());
            });
            if (antes != null || pedida) decir(p, "<green>Ya llevas puesta tu skin nueva.");
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
        } catch (Exception ex) {
            getLogger().warning("No se pudo mirar la skin de " + p.getName() + ": " + ex);
            if (pedida) decir(p, "<red>Mojang no responde. Prueba en un minuto.");
        }
    }

    private void decir(Player p, String texto) {
        p.sendMessage(MM.deserialize(texto));
    }

    /** Directo a Mojang, sin la caché de SkinsRestorer. null si no hay cuenta con ese nombre o no tiene skin propia. */
    private Mojang mojang(SkinsRestorer sr, String nombre) throws Exception {
        Optional<UUID> id = sr.getCacheStorage().getUUID(nombre, true);
        return id.isEmpty() ? null : mojang(id.get());
    }

    Mojang mojang(UUID id) throws IOException, InterruptedException {
        URI u = URI.create("https://sessionserver.mojang.com/session/minecraft/profile/" + id.toString().replace("-", "") + "?unsigned=false");
        HttpResponse<String> r = http.send(HttpRequest.newBuilder(u).timeout(Duration.ofSeconds(10)).build(), HttpResponse.BodyHandlers.ofString());
        if (r.statusCode() == 204 || r.statusCode() == 404) return null;
        if (r.statusCode() != 200) throw new IOException("Mojang respondió " + r.statusCode());
        for (JsonElement e : JsonParser.parseString(r.body()).getAsJsonObject().getAsJsonArray("properties")) {
            JsonObject o = e.getAsJsonObject();
            if (!o.get("name").getAsString().equals("textures") || !o.has("signature")) continue;
            SkinProperty s = SkinProperty.of(o.get("value").getAsString(), o.get("signature").getAsString());
            if (PropertyUtils.getSkinProfileData(s).getTextures().getSKIN() == null) return null;
            return new Mojang(id, s, PropertyUtils.getSkinTextureHash(s) + "|" + PropertyUtils.getSkinVariant(s));
        }
        return null;
    }

    private synchronized void anotar(UUID id, String huella) throws IOException {
        vistas.put(id, huella);
        YamlConfiguration y = new YamlConfiguration();
        vistas.forEach((k, v) -> y.set(k.toString(), v));
        y.save(archivo);
    }
}
