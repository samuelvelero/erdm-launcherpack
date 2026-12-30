package dev.erdm.pase;

import com.google.gson.Gson;
import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import io.papermc.paper.connection.PlayerLoginConnection;
import java.io.File;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.security.PublicKey;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.Base64;
import java.util.HashSet;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;
import net.kyori.adventure.text.serializer.legacy.LegacyComponentSerializer;
import org.bukkit.NamespacedKey;
import org.bukkit.command.Command;
import org.bukkit.command.CommandSender;
import org.bukkit.configuration.file.YamlConfiguration;
import org.bukkit.event.EventHandler;
import org.bukkit.event.EventPriority;
import org.bukkit.event.Listener;
import org.bukkit.event.player.AsyncPlayerPreLoginEvent;
import org.bukkit.plugin.Plugin;
import org.bukkit.plugin.java.JavaPlugin;

/**
 * En modo offline el nombre lo escribe cualquiera. Al entrar, el server manda un reto y el mod del launcher lo devuelve
 * firmado con la llave de esa PC. La llave es de una cuenta de Discord y DiscordSRV dice qué jugador es esa cuenta.
 * Las llaves se guardan aquí: si la app web está apagada, quien ya entró alguna vez sigue entrando.
 */
public final class PasePlugin extends JavaPlugin implements Listener {
    record Llave(String discord, PublicKey publica) { }
    enum Fin { BIEN, SIN_PASE, LLAVE_MALA, OTRO_NOMBRE, SIN_VINCULO }

    private final Gson gson = new Gson();
    private final SecureRandom azar = new SecureRandom();
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(4)).build();
    private volatile Map<String, Llave> llaves = Map.of();
    private final Map<String, String> ultimo = new ConcurrentHashMap<>();
    private volatile boolean exigir;
    private volatile Set<String> direcciones = Set.of(), exentos = Set.of();
    private volatile String url = "", clave = "", etag = "";
    private volatile long traidas, inicio;
    private final java.util.concurrent.atomic.AtomicInteger esperando = new java.util.concurrent.atomic.AtomicInteger();
    private final Object traer = new Object();

    @Override public void onEnable() {
        saveDefaultConfig();
        leer();
        try { if (Files.exists(guardado())) poner(gson.fromJson(Files.readString(guardado()), JsonObject.class)); }
        catch (Exception e) { getLogger().warning("No se pudieron leer las llaves guardadas: " + e); }
        try { if (Files.exists(archivoVistos())) for (var x : gson.fromJson(Files.readString(archivoVistos()), JsonObject.class).entrySet()) vistos.put(x.getKey(), x.getValue().getAsString()); }
        catch (Exception e) { getLogger().warning("No se pudieron leer los vínculos guardados: " + e); }
        getServer().getPluginManager().registerEvents(this, this);
        long t = Math.max(5, getConfig().getInt("cada-segundos", 15));
        getServer().getAsyncScheduler().runAtFixedRate(this, x -> actualizar(false), 3, t, TimeUnit.SECONDS);
        getLogger().info("Modo " + (exigir ? "exigir" : "observar") + ", " + llaves.size() + " llaves guardadas.");
    }

    private Path guardado() { return new File(getDataFolder(), "llaves.json").toPath(); }

    private void leer() {
        reloadConfig();
        var c = getConfig();
        String modo = c.getString("modo", "observar");
        // Un modo mal escrito no debe abrir la puerta sin avisar
        exigir = !modo.equalsIgnoreCase("observar");
        if (exigir && !modo.equalsIgnoreCase("exigir")) getLogger().severe("modo «" + modo + "» no existe: se usa exigir.");
        direcciones = minusculas(c.getStringList("direcciones"));
        exentos = new HashSet<>(c.getStringList("exentos"));
        for (var op : getServer().getOperators()) if (op.getName() != null && exentos.contains(op.getName()))
            getLogger().severe(op.getName() + " es op y está exento: cualquiera que escriba ese nombre tendría op. Quítalo de «exentos».");
        String u = c.getString("url", ""), k = c.getString("clave", "");
        File f = new File(getDataFolder().getParentFile(), "ERDM_Enlace/config.yml");
        if ((u.isBlank() || k.isBlank()) && f.exists()) {
            var e = YamlConfiguration.loadConfiguration(f);
            if (u.isBlank()) u = e.getString("url", "");
            if (k.isBlank()) k = e.getString("clave", "");
        }
        url = u.replaceFirst("^ws", "http").replaceFirst("/api/.*$", "").replaceFirst("/+$", "");
        clave = k; etag = "";
        if (url.isBlank() || clave.isBlank()) getLogger().warning("Sin url o clave de la app: solo valen las llaves guardadas.");
    }

    private static Set<String> minusculas(List<String> l) {
        Set<String> s = new HashSet<>();
        for (String x : l) s.add(x.toLowerCase(Locale.ROOT));
        return s;
    }

    // ------------------------------------------------------------ entrada

    @EventHandler(priority = EventPriority.LOWEST)
    public void entra(AsyncPlayerPreLoginEvent e) {
        String nombre = e.getName();
        if (exentos.contains(nombre)) { ultimo.put(nombre, "exento"); return; }
        Fin fin;
        try { fin = comprobar(e.getConnection(), nombre, e.getUniqueId()); }
        // Throwable: si una actualización del server cambia algo que se usa aquí, la puerta se cierra en vez de abrirse
        catch (Throwable x) { getLogger().severe("Pase de " + nombre + ": " + x); fin = Fin.SIN_PASE; }
        ultimo.put(nombre, fin.name());
        if (fin == Fin.BIEN) { getLogger().info(nombre + ": pase correcto."); return; }
        getLogger().info(nombre + ": " + fin + (exigir ? ", no entra." : ", entraría rechazado (modo observar)."));
        if (exigir) e.disallow(AsyncPlayerPreLoginEvent.Result.KICK_OTHER, LegacyComponentSerializer.legacyAmpersand()
                .deserialize(getConfig().getString("mensajes." + fin.name().toLowerCase(Locale.ROOT).replace('_', '-'), "&fEntra desde el launcher de El Rincón.")));
    }

    private Fin comprobar(PlayerLoginConnection con, String nombre, UUID uuid) throws Exception {
        if (con == null) return Fin.SIN_PASE;
        byte[] b = new byte[16]; azar.nextBytes(b);
        String reto = HexFormat.of().formatHex(b);
        byte[] r;
        // Quien no tiene el mod responde al instante sin nada; el tope es para quien no responde
        try { r = con.retrieveCookie(new NamespacedKey("erdm", "pase/" + reto)).get(8, TimeUnit.SECONDS); }
        catch (java.util.concurrent.TimeoutException t) { return Fin.SIN_PASE; }
        if (r == null || r.length == 0 || r.length > 1024) return Fin.SIN_PASE;
        String[] p = new String(r, StandardCharsets.UTF_8).split("\n", -1);
        if (p.length != 7 || !p[0].equals("2")) return Fin.SIN_PASE;
        String direccion = p[2].toLowerCase(Locale.ROOT);
        Llave ll = llaves.get(p[1]);
        if (ll == null) { actualizar(true); ll = llaves.get(p[1]); } // PC recién registrada
        if (ll == null) return Fin.LLAVE_MALA;
        // 2 · id de la PC · dirección · llave de sesión · cuándo vence · firma de la PC · firma del reto
        try {
            Base64.Decoder d = Base64.getUrlDecoder();
            long vence = Long.parseLong(p[4]), ahora = System.currentTimeMillis() / 1000;
            // Dura un día; el otro día de margen es para PC con el reloj mal
            if (vence < ahora - 86400 || vence > ahora + 2 * 86400) { getLogger().info(nombre + ": pase vencido o reloj mal puesto."); return Fin.LLAVE_MALA; }
            if (!Llaves.vale(ll.publica(), d.decode(p[5]), Llaves.sesion(p[3], p[4]))) return Fin.LLAVE_MALA;
            if (!Llaves.vale(Llaves.publica(d.decode(p[3])), d.decode(p[6]), Llaves.texto(reto, nombre, p[2]))) return Fin.LLAVE_MALA;
        } catch (IllegalArgumentException x) { return Fin.LLAVE_MALA; }
        if (!direcciones.isEmpty() && !direcciones.contains(direccion)) { getLogger().warning(nombre + ": el pase es para «" + direccion.replaceAll("[^\\w.:-]", "?") + "»."); return Fin.LLAVE_MALA; }
        if (!DiscordSrv.listo(getServer())) { // DiscordSRV caído: vale el último vínculo que se vio
            String antes = vistos.get(uuid.toString()); if (antes == null) return Fin.SIN_VINCULO;
            return antes.equals(ll.discord()) ? Fin.BIEN : Fin.OTRO_NOMBRE;
        }
        String suyo = DiscordSrv.discordDe(getServer(), uuid);
        if (suyo == null) { actualizar(true); suyo = DiscordSrv.discordDe(getServer(), uuid); } // vínculo recién hecho en el launcher
        recordar(uuid.toString(), suyo);
        if (suyo == null) return Fin.SIN_VINCULO;
        return suyo.equals(ll.discord()) ? Fin.BIEN : Fin.OTRO_NOMBRE;
    }

    private final Map<String, String> vistos = new ConcurrentHashMap<>();
    private Path archivoVistos() { return new File(getDataFolder(), "vinculos.json").toPath(); }
    private synchronized void recordar(String uuid, String discord) {
        if (java.util.Objects.equals(discord, discord == null ? vistos.remove(uuid) : vistos.put(uuid, discord))) return;
        try {
            Path t = archivoVistos().resolveSibling("vinculos.json.tmp");
            Files.writeString(t, gson.toJson(vistos)); Files.move(t, archivoVistos(), StandardCopyOption.REPLACE_EXISTING);
        } catch (java.io.IOException e) { getLogger().warning("No se guardaron los vínculos: " + e); }
    }

    private volatile String ultimaFalla = "";
    /** Se avisa una vez por cada tipo de fallo, no cada 15 segundos. */
    private void falla(String t) { if (!t.equals(ultimaFalla)) getLogger().warning(t + " Siguen valiendo las llaves guardadas."); ultimaFalla = t; }

    // ------------------------------------------------------------ la app web

    /** Trae las llaves y los vínculos por hacer. `ya` = alguien espera en la puerta; las consultas van separadas medio segundo. */
    private void actualizar(boolean ya) {
        if (url.isBlank() || clave.isBlank()) return;
        long pedido = System.nanoTime();
        if (ya && esperando.get() >= 20) return; // una avalancha de llaves falsas no puede llenar la puerta
        esperando.incrementAndGet();
        try { synchronized (traer) {
            if (ya && traidas != 0 && inicio - pedido > 0) return; // otra consulta empezó después de este pedido: ya sirve
            try {
                long falta = 500 - (System.nanoTime() - traidas) / 1_000_000;
                if (ya && traidas != 0 && falta > 0) Thread.sleep(falta);
                inicio = System.nanoTime();
                var q = HttpRequest.newBuilder(URI.create(url + "/api/v1/identidad/server")).timeout(Duration.ofSeconds(6))
                        .header("Authorization", "Bearer " + clave).header("If-None-Match", etag.isEmpty() ? "\"\"" : etag).build();
                var a = http.send(q, HttpResponse.BodyHandlers.ofString());
                if (a.statusCode() == 200) {
                    JsonObject o = gson.fromJson(a.body(), JsonObject.class);
                    // Si la app pierde sus datos, nadie podría entrar. Una o dos llaves sí pueden irse de verdad
                    if (o != null && o.has("llaves") && o.getAsJsonArray("llaves").isEmpty() && llaves.size() > 2) { falla("La app dice que no hay ninguna llave y había " + llaves.size() + "."); return; }
                    poner(o); ultimaFalla = "";
                    JsonObject g = new JsonObject(); g.add("llaves", o.get("llaves"));
                    Path t = guardado().resolveSibling("llaves.json.tmp");
                    Files.writeString(t, gson.toJson(g)); Files.move(t, guardado(), StandardCopyOption.REPLACE_EXISTING);
                    if (vincular(o.getAsJsonArray("vincular"))) etag = a.headers().firstValue("ETag").orElse("");
                } else if (a.statusCode() == 304) ultimaFalla = ""; else falla("La app respondió " + a.statusCode() + ".");
            } catch (Exception e) { falla("No se llega a la app: " + e.getClass().getSimpleName() + "."); }
            finally { traidas = System.nanoTime(); }
        } } finally { esperando.decrementAndGet(); }
    }

    private void poner(JsonObject o) {
        if (o == null || !o.has("llaves")) throw new IllegalArgumentException("respuesta sin llaves");
        Map<String, Llave> m = new java.util.HashMap<>();
        for (JsonElement x : o.getAsJsonArray("llaves")) {
            JsonObject k = x.getAsJsonObject();
            try {
                byte[] xy = Base64.getDecoder().decode(k.get("publica").getAsString());
                m.put(Llaves.id(xy), new Llave(k.get("discord").getAsString(), Llaves.publica(xy)));
            } catch (Exception e) { getLogger().warning("Llave descartada: " + e.getMessage()); }
        }
        llaves = Map.copyOf(m);
    }

    /** Pone en DiscordSRV los nombres reservados en el launcher. Nunca cambia un vínculo que ya existe: eso lo decide un moderador. */
    private boolean vincular(JsonArray l) throws Exception {
        if (l == null || l.isEmpty()) return true;
        if (!DiscordSrv.listo(getServer())) return false; // se intenta en la próxima vuelta
        JsonArray hechos = new JsonArray();
        for (JsonElement x : l) {
            JsonObject v = x.getAsJsonObject();
            String discord = v.get("discord").getAsString(), nombre = v.get("nombre").getAsString();
            if (!discord.matches("\\d{15,22}") || !nombre.matches("\\w{3,16}")) continue;
            UUID uuid = UUID.nameUUIDFromBytes(("OfflinePlayer:" + nombre).getBytes(StandardCharsets.UTF_8));
            boolean aprobado = v.has("aprobado") && v.get("aprobado").getAsBoolean();
            String estado; // uno que falle no detiene a los demás
            try { estado = DiscordSrv.vincular(getServer(), discord, uuid, nombre, aprobado); }
            catch (Exception e) { getLogger().warning("Vínculo de " + nombre + ": " + e); continue; }
            JsonObject h = new JsonObject(); h.addProperty("discord", discord); h.addProperty("nombre", nombre); h.addProperty("estado", estado);
            hechos.add(h);
            getLogger().info("Vínculo de " + nombre + ": " + estado + ".");
        }
        JsonObject o = new JsonObject(); o.add("hechos", hechos);
        var q = HttpRequest.newBuilder(URI.create(url + "/api/v1/identidad/server")).timeout(Duration.ofSeconds(6)).header("Authorization", "Bearer " + clave)
                .header("Content-Type", "application/json").POST(HttpRequest.BodyPublishers.ofString(gson.toJson(o))).build();
        return http.send(q, HttpResponse.BodyHandlers.discarding()).statusCode() < 300;
    }

    // ------------------------------------------------------------ /pase

    @Override public boolean onCommand(CommandSender s, Command c, String l, String[] a) {
        if (a.length == 1 && a[0].equals("recargar")) { leer(); s.sendMessage("Pase recargado: modo " + (exigir ? "exigir" : "observar") + "."); return true; }
        if (a.length == 2 && a[0].equals("ver")) { s.sendMessage(a[1] + ": " + ultimo.getOrDefault(a[1], "no entró desde el último arranque")); return true; }
        if (a.length == 0 || a[0].equals("estado")) {
            long bien = ultimo.values().stream().filter("BIEN"::equals).count();
            s.sendMessage("Pase: modo " + (exigir ? "exigir" : "observar") + ", " + llaves.size() + " llaves. Desde el arranque, " + bien + " de " + ultimo.size() + " nombres entraron con pase.");
            return true;
        }
        return false;
    }
}
