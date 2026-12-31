using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;

namespace Rincon
{
    /// <summary>Cuando algo va mal: qué mods faltan o están rotos, por qué se cerró Minecraft y el resumen para pedir ayuda.</summary>
    static class Salud
    {
        // ---------------------------------------------------------------- mods del pack
        /// <summary>
        /// Los jars del pack que faltan o no sirven. La mirada rápida ve si están y si se dejan abrir; la completa compara su huella.
        /// Un mod apagado cuenta como presente.
        /// </summary>
        public static List<string> Danados(string mc, Dictionary<string, object> manifiesto, bool completo)
        {
            var malos = new List<string>();
            foreach (var e in manifiesto)
            {
                string lugar = ModsPropios.Lugar(e);
                if (!lugar.StartsWith("mods/") || !lugar.EndsWith(".jar", StringComparison.OrdinalIgnoreCase)) continue;
                string f = Path.Combine(mc, lugar.Replace('/', Path.DirectorySeparatorChar));
                if (!File.Exists(f)) { if (!File.Exists(f + ".disabled")) malos.Add(f); continue; }
                bool? bien = completo ? MismaHuella(f, (Dictionary<string, object>)e.Value) : null;
                if (!(bien ?? SeAbre(f))) malos.Add(f);
            }
            return malos;
        }

        static bool SeAbre(string f)
        {
            try { using (ZipArchive z = ZipFile.OpenRead(f)) return z.Entries.Count > 0; }
            catch (InvalidDataException) { return false; }
            catch (IOException) { return true; } // en uso: no es que esté roto
            catch (UnauthorizedAccessException) { return true; }
        }

        /// <summary>null si packwiz no anotó una huella que sepamos calcular.</summary>
        static bool? MismaHuella(string f, Dictionary<string, object> ficha)
        {
            object h; if (!ficha.TryGetValue("linkedFileHash", out h) || !(h is Dictionary<string, object>)) { if (!ficha.TryGetValue("hash", out h) || f.EndsWith(".pw.toml")) return null; }
            var d = h as Dictionary<string, object>; object tipo, valor; if (d == null || !d.TryGetValue("type", out tipo) || !d.TryGetValue("value", out valor)) return null;
            string t = ((tipo as string) ?? "").ToLowerInvariant().Replace("-", "");
            using (HashAlgorithm a = t == "sha512" ? SHA512.Create() : t == "sha256" ? SHA256.Create() : t == "sha1" ? (HashAlgorithm)SHA1.Create() : null)
            {
                if (a == null || !(valor is string)) return null;
                try { using (Stream s = File.OpenRead(f)) return string.Concat(a.ComputeHash(s).Select(b => b.ToString("x2"))).Equals((string)valor, StringComparison.OrdinalIgnoreCase); }
                catch (IOException) { return null; }
            }
        }

        // ---------------------------------------------------------------- por qué se cerró
        public class Caida { public string Titulo = "Minecraft se cerró solo", Texto, Ayuda = "", Detalle = ""; public bool SinCausa; }

        // Los errores de Vulkan que no tienen arreglo dentro del juego; otros (como la ventana que cambia de tamaño) son normales
        const string FalloVulkan = "VK_ERROR_(OUT_OF_DEVICE_MEMORY|OUT_OF_HOST_MEMORY|DEVICE_LOST|INITIALIZATION_FAILED|UNKNOWN)";

        /// <summary>
        /// Cuándo falló por última vez la tarjeta de video con Vulkan, mirando lo escrito después de «desde»; null si no falló.
        /// El juego puede quedarse abierto y solo fallar al cargar un paquete: por eso se mira también el registro.
        /// </summary>
        public static DateTime? FallaGrafica(string mc, DateTime desde)
        {
            string[] donde = { Reciente(Path.Combine(mc, "logs"), "latest.log", desde), Reciente(Path.Combine(mc, "crash-reports"), "crash-*.txt", desde), Reciente(mc, "hs_err_pid*.log", desde) };
            var con = donde.Where(f => f != null && Regex.IsMatch(Final(f, 400000), FalloVulkan)).Select(File.GetLastWriteTimeUtc).ToList();
            return con.Count > 0 ? con.Max() : (DateTime?)null;
        }

        static string Final(string f, int max)
        {
            try
            {
                using (var s = new FileStream(f, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete))
                {
                    if (s.Length > max) s.Seek(-max, SeekOrigin.End);
                    using (var l = new StreamReader(s, Encoding.UTF8)) return l.ReadToEnd();
                }
            }
            catch (Exception) { return ""; }
        }

        static string Reciente(string dir, string patron, DateTime desde)
        {
            try { return Directory.Exists(dir) ? Directory.GetFiles(dir, patron).Where(f => File.GetLastWriteTimeUtc(f) >= desde).OrderByDescending(File.GetLastWriteTimeUtc).FirstOrDefault() : null; }
            catch (Exception) { return null; }
        }

        /// <summary>null si el juego se cerró con normalidad.</summary>
        public static Caida PorQue(string mc, DateTime desde, int? codigo)
        {
            string informe = Reciente(Path.Combine(mc, "crash-reports"), "crash-*.txt", desde), java = Reciente(mc, "hs_err_pid*.log", desde);
            if (informe == null && java == null && (codigo ?? 0) == 0) return null;
            string registro = Reciente(Path.Combine(mc, "logs"), "latest.log", desde);
            string c = informe != null ? Final(informe, 400000) : "", j = java != null ? Final(java, 400000) : "", l = registro != null ? Final(registro, 200000) : "", todo = c + "\n" + j + "\n" + l;
            var r = new Caida();
            Match m;
            if (j.Contains("insufficient memory for the Java Runtime") || todo.Contains("Could not reserve enough space"))
            { r.Texto = "Tu PC no tenía suficiente memoria libre. Cierra otros programas, como el navegador, o baja la memoria de Minecraft."; r.Ayuda = "memoria"; }
            else if (todo.Contains("java.lang.OutOfMemoryError"))
            { r.Texto = "Minecraft se quedó sin memoria. Súbela un poco en Ajustes, o baja la distancia de visión."; r.Ayuda = "memoria"; }
            else if (Regex.IsMatch(todo, FalloVulkan))
                r.Texto = "Tu tarjeta de video no pudo con el juego. Baja la distancia de visión y apaga los shaders.";
            else if (Regex.IsMatch(j, @"# C\s+\[(ig\w*|nv\w*|ati\w*|amd\w*)\.dll", RegexOptions.IgnoreCase) || Regex.IsMatch(todo, "GLFW error 6554[23]|WGL: |Pixel format not accelerated|does not appear to support OpenGL"))
                r.Texto = "Falló el controlador de tu tarjeta de video. Actualízalo desde la página de Intel, NVIDIA o AMD y prueba otra vez.";
            else if (Regex.IsMatch(todo, "Incompatible mods? (set )?found|incompatible mod set|Mod resolution"))
            {
                m = Regex.Match(todo, @"[Mm]od '([^'\r\n]{1,60})' \(([\w-]+)\)");
                r.Texto = m.Success ? "El mod " + m.Groups[1].Value + " no encaja con los demás. Si lo pusiste tú, apágalo en Ajustes. Si no, repara el juego." : "Hay un mod que no encaja con los demás. Repara el juego, o apaga los mods que hayas puesto tú.";
                r.Ayuda = "mods";
            }
            else if ((m = Regex.Match(todo, @"(?:Mixin apply for mod |from mod )([\w-]+)")).Success && Regex.IsMatch(todo, "Mixin(ApplyError|TransformerError)|Mixin apply .*failed|InjectionError"))
            { r.Texto = "Falló el mod «" + m.Groups[1].Value + "». Si lo pusiste tú, apágalo en Ajustes. Si no, repara el juego."; r.Ayuda = "mods"; }
            else if (Regex.IsMatch(todo, "No space left on device|There is not enough space on the disk|Espacio en disco insuficiente"))
                r.Texto = "Tu disco está lleno. Libera espacio y vuelve a abrir el juego.";
            else if (registro == null && informe == null)
            { r.Titulo = "Minecraft no llegó a abrir"; r.Texto = "Repara el juego y prueba otra vez. Si sigue igual, copia el resumen y pide ayuda en Discord."; r.Ayuda = "reparar"; }
            else { r.SinCausa = true; r.Texto = "No pudimos saber la causa. Puedes abrirlo otra vez. Si se repite, repara el juego o pide ayuda en Discord."; r.Ayuda = "reparar"; }

            // Lo útil para quien ayude: el error y sus primeras líneas
            if (c != "") { m = Regex.Match(c, @"(?s)Description: .{0,700}"); r.Detalle = m.Success ? m.Value : c.Substring(0, Math.Min(700, c.Length)); }
            else if (j != "") { m = Regex.Match(j, @"(?s)#\s+EXCEPTION.{0,500}|#\s+There is insufficient.{0,300}"); r.Detalle = m.Success ? m.Value : ""; }
            else if (l != "") r.Detalle = string.Join("\n", l.Split('\n').Where(x => Regex.IsMatch(x, "ERROR|FATAL|Exception")).Reverse().Take(6).Reverse());
            r.Detalle = "código " + (codigo.HasValue ? codigo.Value.ToString() : "?") + "\n" + r.Detalle.Trim();
            return r;
        }

        // ---------------------------------------------------------------- resumen para pedir ayuda
        /// <summary>Quita lo que no debe acabar en un chat: llaves de acceso, correos, direcciones y el nombre de usuario de Windows.</summary>
        public static string Limpio(string t, string carpetaPersonal, string usuario)
        {
            t = Regex.Replace(t, @"eyJ[\w-]+\.[\w-]+(\.[\w-]*)?", "[llave]");
            t = Regex.Replace(t, @"(?i)(\w*token|session(?:\s?id)?|bearer|authorization)(""?(?:\s+is)?\s*[:=]?\s*""?)[\w.+/=:-]{8,}", "$1$2[llave]");
            t = Regex.Replace(t, @"[\w.+-]+@[\w-]+\.[\w.-]+", "[correo]");
            t = Regex.Replace(t, @"\b\d{1,3}(\.\d{1,3}){3}(:\d+)?\b", "[dirección]");
            t = Regex.Replace(t, @"(?i)(?<![\w:])([0-9a-f]{1,4}(:[0-9a-f]{0,4}){3,7}|[0-9a-f]{1,4}::[0-9a-f]{1,4}|::1)(?![\w:])", "[dirección]");
            if (!string.IsNullOrEmpty(carpetaPersonal)) t = Regex.Replace(t, Regex.Escape(carpetaPersonal), "~", RegexOptions.IgnoreCase);
            if (!string.IsNullOrEmpty(usuario) && usuario.Length > 2) t = Regex.Replace(t, @"(?<!\w)" + Regex.Escape(usuario) + @"(?!\w)", "[usuario]", RegexOptions.IgnoreCase);
            return t;
        }

        /// <summary>Cabe en un mensaje de Discord (2000 letras): si sobra, se recorta el registro por arriba.</summary>
        public static string Resumen(IEnumerable<string> datos, string caida, string registro, int max = 1900)
        {
            string cabeza = "**Necesito ayuda con el launcher del Rincón**\n" + string.Join("\n", datos) + "\n```\n", pie = "\n```";
            Func<string, string> seguro = x => x.Replace("```", "'''").Replace("\r", "");
            string medio = string.IsNullOrEmpty(caida) ? "" : seguro(caida); int libre = max - cabeza.Length - pie.Length;
            if (medio.Length > libre * 2 / 3) medio = medio.Substring(0, libre * 2 / 3) + "…";
            if (medio != "") medio += "\n---\n";
            string cola = seguro(registro).Trim(); int queda = Math.Max(0, libre - medio.Length);
            if (cola.Length > queda) { cola = cola.Substring(cola.Length - queda); int i = cola.IndexOf('\n'); if (i >= 0) cola = cola.Substring(i + 1); }
            return cabeza + medio + cola + pie;
        }

        public static string UltimasLineas(string archivo, int n)
        {
            return string.Join("\n", Final(archivo, 20000).Split('\n').Select(x => x.TrimEnd('\r')).Where(x => x != "" && !Regex.IsMatch(x, @"^\S+ \S+   \(\d+/\d+\)")).Reverse().Take(n).Reverse());
        }
    }
}
