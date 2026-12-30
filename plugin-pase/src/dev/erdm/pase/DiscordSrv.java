package dev.erdm.pase;

import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.bukkit.Server;
import org.bukkit.plugin.Plugin;

/** Los vínculos de DiscordSRV, sin depender de su jar para compilar. */
final class DiscordSrv {
    private static Object gestor(Server s) throws Exception {
        Plugin p = s.getPluginManager().getPlugin("DiscordSRV");
        return p == null || !p.isEnabled() ? null : p.getClass().getMethod("getAccountLinkManager").invoke(p);
    }
    private static Class<?> tipo(Object g) throws Exception { return Class.forName("github.scarsz.discordsrv.objects.managers.AccountLinkManager", false, g.getClass().getClassLoader()); }

    static boolean listo(Server s) { try { return gestor(s) != null; } catch (Exception e) { return false; } }

    static String discordDe(Server s, UUID u) throws Exception {
        Object g = gestor(s);
        return g == null ? null : (String) tipo(g).getMethod("getDiscordIdBypassCache", UUID.class).invoke(g, u);
    }

    /**
     * hecho | ya | ocupado (el nombre es de otro Discord) | otro (ese Discord ya tiene otro nombre) | revisar (jugó aquí y nadie lo reclamó:
     * puede ser de un jugador antiguo, lo aprueba un moderador).
     */
    static String vincular(Server s, String discord, UUID uuid, String nombre, boolean aprobado) throws Exception {
        Object g = gestor(s); Class<?> t = tipo(g);
        String dueno = (String) t.getMethod("getDiscordIdBypassCache", UUID.class).invoke(g, uuid);
        if (discord.equals(dueno)) return "ya";
        if (dueno != null) return "ocupado";
        if (t.getMethod("getUuidBypassCache", String.class).invoke(g, discord) != null) return "otro";
        // «ana» y «Ana» son jugadores distintos para el juego, pero no para la gente. El server puede haber olvidado
        // los nombres, así que se comparan los identificadores de todas las combinaciones de mayúsculas.
        Set<UUID> iguales = combinaciones(nombre);
        for (Object u : ((Map<?, ?>) t.getMethod("getLinkedAccounts").invoke(g)).values()) if (iguales.contains((UUID) u)) return "ocupado";
        if (!aprobado) for (var j : s.getOfflinePlayers()) if (iguales.contains(j.getUniqueId())) return "revisar";
        t.getMethod("link", String.class, UUID.class).invoke(g, discord, uuid);
        return discord.equals(t.getMethod("getDiscordIdBypassCache", UUID.class).invoke(g, uuid)) ? "hecho" : "error";
    }

    /** Como mucho 65 536 (16 letras): unas décimas de segundo, fuera del hilo del juego y solo al registrar un nombre. */
    static Set<UUID> combinaciones(String nombre) {
        char[] c = nombre.toLowerCase(Locale.ROOT).toCharArray(); int[] letras = new int[c.length]; int n = 0;
        for (int i = 0; i < c.length; i++) if (Character.isLetter(c[i])) letras[n++] = i;
        Set<UUID> r = new HashSet<>(1 << (n + 1));
        for (int m = 0; m < 1 << n; m++) {
            char[] x = c.clone();
            for (int i = 0; i < n; i++) if ((m >> i & 1) == 1) x[letras[i]] = Character.toUpperCase(x[letras[i]]);
            r.add(UUID.nameUUIDFromBytes(("OfflinePlayer:" + new String(x)).getBytes(StandardCharsets.UTF_8)));
        }
        return r;
    }
    private DiscordSrv() { }
}
