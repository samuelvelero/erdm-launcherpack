using System;
using System.Collections;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;

namespace Rincon
{
    /// <summary>Lo que se ajusta desde el launcher con el juego cerrado: options.txt, packs de recursos y shaders.</summary>
    class Opciones
    {
        static readonly CultureInfo Inv = CultureInfo.InvariantCulture;
        static readonly string[] Idiomas = { "es_mx", "es_es", "es_ar", "es_cl", "es_ec", "es_uy", "es_ve", "en_us" };
        readonly string archivo, mc;
        readonly JavaScriptSerializer js = new JavaScriptSerializer();

        public Opciones(string minecraft) { mc = minecraft; archivo = Path.Combine(mc, "options.txt"); }

        /// <summary>Sin options.txt no se toca nada: lo crea Minecraft la primera vez, con todo lo demás que lleva dentro.</summary>
        public bool Hay { get { return File.Exists(archivo); } }

        static string Leer(string texto, string clave) { Match m = Regex.Match(texto, "(?m)^" + Regex.Escape(clave) + ":([^\r\n]*)"); return m.Success ? m.Groups[1].Value : null; }
        static double Num(string v, double defecto) { double d; return double.TryParse(v, NumberStyles.Float, Inv, out d) ? d : defecto; }

        public Dictionary<string, object> Todo()
        {
            if (!Hay) return null;
            string t = File.ReadAllText(archivo);
            return new Dictionary<string, object>
            {
                { "pantalla", Leer(t, "fullscreen") == "true" }, { "distancia", (int)Num(Leer(t, "renderDistance"), 12) },
                { "fov", (int)Math.Round(Num(Leer(t, "fov"), 0) * 40 + 70) }, { "interfaz", (int)Num(Leer(t, "guiScale"), 0) },
                { "fps", (int)Num(Leer(t, "maxFps"), 120) }, { "vsync", Leer(t, "enableVsync") == "true" },
                { "volumen", (int)Math.Round(Num(Leer(t, "soundCategory_master"), 1) * 100) }, { "musica", (int)Math.Round(Num(Leer(t, "soundCategory_music"), 1) * 100) },
                { "sensibilidad", (int)Math.Round(Num(Leer(t, "mouseSensitivity"), .5) * 200) }, { "idioma", (Leer(t, "lang") ?? "en_us").Trim('"') }
            };
        }

        /// <summary>Devuelve false si la clave no existe o el valor no tiene sentido.</summary>
        public bool Poner(string clave, object valor)
        {
            if (!Hay) return false;
            Func<int, int, double> n = (min, max) => Math.Max(min, Math.Min(max, Convert.ToDouble(valor, Inv)));
            string si = Equals(valor, true) ? "true" : "false";
            switch (clave)
            {
                case "pantalla": return Escribir("fullscreen", si);
                case "vsync": return Escribir("enableVsync", si);
                case "distancia": return Escribir("renderDistance", n(2, 32).ToString(Inv));
                case "fov": return Escribir("fov", ((n(30, 110) - 70) / 40).ToString("0.0###", Inv));
                case "interfaz": return Escribir("guiScale", n(0, 8).ToString(Inv));
                case "fps": return Escribir("maxFps", n(10, 260).ToString(Inv));
                case "volumen": return Escribir("soundCategory_master", (n(0, 100) / 100).ToString("0.0###", Inv));
                case "musica": return Escribir("soundCategory_music", (n(0, 100) / 100).ToString("0.0###", Inv));
                case "sensibilidad": return Escribir("mouseSensitivity", (n(0, 200) / 200).ToString("0.0###", Inv));
                case "idioma": return Idiomas.Contains(valor as string) && Escribir("lang", (string)valor);
            }
            return false;
        }

        bool Escribir(string clave, string valor)
        {
            string t = File.ReadAllText(archivo); var re = new Regex("(?m)^" + Regex.Escape(clave) + ":[^\r\n]*");
            string linea = clave + ":" + valor, fin = t.Contains("\r\n") ? "\r\n" : "\n";
            t = re.IsMatch(t) ? re.Replace(t, m => linea, 1) : t.TrimEnd('\r', '\n') + fin + linea + fin;
            Rutas.Escribir(archivo, t); return true;
        }

        // ---------------------------------------------------------------- por seguridad
        /// <summary>Pasa de Vulkan a OpenGL, que aguanta mejor en tarjetas modestas. False si ya estaba o no hay options.txt.</summary>
        public bool UsarOpenGL()
        {
            const string Clave = "preferredGraphicsBackend";
            if (!Hay || (Leer(File.ReadAllText(archivo), Clave) ?? "").Trim('"') == "opengl") return false;
            return Escribir(Clave, "\"opengl\"");
        }

        /// <summary>
        /// Esencial arranca viendo a poca distancia. Solo cambia lo que el jugador nunca tocó: sin valor, o el 12 de fábrica.
        /// En una instalación nueva deja el options.txt con esa línea y Minecraft completa el resto.
        /// </summary>
        public bool DistanciaLigera(int chunks)
        {
            string v = Hay ? Leer(File.ReadAllText(archivo), "renderDistance") : null;
            if (v != null && v != "12") return false;
            if (!Hay) { Directory.CreateDirectory(mc); Rutas.Escribir(archivo, "renderDistance:" + chunks + "\n"); return true; }
            return Escribir("renderDistance", chunks.ToString(Inv));
        }

        // ---------------------------------------------------------------- packs de recursos
        List<string> Lista(string clave)
        {
            string v = Leer(File.ReadAllText(archivo), clave);
            try { return v == null ? new List<string>() : ((IEnumerable)js.DeserializeObject(v)).Cast<string>().ToList(); } catch (Exception) { return new List<string>(); }
        }

        static IEnumerable<string> Contenido(string dir)
        {
            if (!Directory.Exists(dir)) return new string[0];
            return Directory.GetFiles(dir, "*.zip").Concat(Directory.GetDirectories(dir)).Select(Path.GetFileName).Where(x => !x.StartsWith(".")).OrderBy(x => x, StringComparer.CurrentCultureIgnoreCase);
        }
        static string Bonito(string archivo) { return Regex.Replace(Regex.Replace(archivo, @"\.zip$", ""), "§.", ""); }

        public List<object> Recursos()
        {
            List<string> on = Hay ? Lista("resourcePacks") : new List<string>();
            return Contenido(Path.Combine(mc, "resourcepacks")).Select(x => (object)new Dictionary<string, object> { { "id", x }, { "nombre", Bonito(x) }, { "activo", on.Contains("file/" + x) } }).ToList();
        }

        public bool Recurso(string id, bool activo)
        {
            if (!Hay || !Contenido(Path.Combine(mc, "resourcepacks")).Contains(id)) return false;
            // En las dos listas: si el pack es para otra versión y no está en la segunda, Minecraft lo apaga al abrir
            foreach (string clave in new[] { "resourcePacks", "incompatibleResourcePacks" })
            {
                List<string> l = Lista(clave); l.RemoveAll(x => x == "file/" + id);
                if (activo) { if (clave == "resourcePacks" && l.Count == 0) l.Add("vanilla"); l.Add("file/" + id); }
                Escribir(clave, Json(l));
            }
            return true;
        }

        /// <summary>
        /// El pack de ItemSwapper que viene dentro del mod va siempre activado: sin él la rueda sale vacía. Se llama antes de abrir
        /// el juego. Va justo encima de vanilla, así los packs del jugador mandan sobre él.
        /// </summary>
        public bool Obligatorios()
        {
            const string Id = "itemswapper:default";
            string mods = Path.Combine(mc, "mods");
            if (!Hay || !Directory.Exists(mods) || !Directory.GetFiles(mods, "itemswapper*.jar").Any()) return false;
            string v = Leer(File.ReadAllText(archivo), "resourcePacks");
            List<string> l = Lista("resourcePacks");
            if (l.Contains(Id) || (l.Count == 0 && v != null && v.Trim() != "[]")) return false; // una lista que no se entiende no se pisa
            if (l.Count == 0) l.Add("vanilla");
            l.Insert(l.FindLastIndex(x => x == "vanilla" || x == "fabric") + 1, Id);
            return Escribir("resourcePacks", Json(l));
        }
        static string Json(List<string> l) { return "[" + string.Join(",", l.Select(x => "\"" + x.Replace("\\", "\\\\").Replace("\"", "\\\"") + "\"")) + "]"; }

        // ---------------------------------------------------------------- shaders (Iris)
        string Iris { get { return Path.Combine(mc, "config", "iris.properties"); } }

        public Dictionary<string, object> Shaders()
        {
            string t = File.Exists(Iris) ? File.ReadAllText(Iris) : "";
            Func<string, string> v = k => { Match m = Regex.Match(t, "(?m)^" + k + "=([^\r\n]*)"); return m.Success ? Regex.Replace(Regex.Replace(m.Groups[1].Value, @"\\u([0-9a-fA-F]{4})", x => ((char)Convert.ToInt32(x.Groups[1].Value, 16)).ToString()), @"\\(.)", "$1") : ""; };
            string actual = v("enableShaders") == "false" ? "" : v("shaderPack");
            return new Dictionary<string, object> { { "actual", actual }, { "lista", Contenido(Path.Combine(mc, "shaderpacks")).Select(x => (object)new Dictionary<string, object> { { "id", x }, { "nombre", Bonito(x) } }).ToList() } };
        }

        public bool Shader(string id)
        {
            if (id != "" && !Contenido(Path.Combine(mc, "shaderpacks")).Contains(id)) return false;
            string t = File.Exists(Iris) ? File.ReadAllText(Iris) : "";
            Action<string, string> p = (k, v) => { var re = new Regex("(?m)^" + k + "=[^\r\n]*"); t = re.IsMatch(t) ? re.Replace(t, m => k + "=" + v, 1) : (t == "" ? "" : t.TrimEnd('\r', '\n') + "\n") + k + "=" + v + "\n"; };
            p("enableShaders", id == "" ? "false" : "true");
            if (id != "") p("shaderPack", string.Concat(id.Select(c => c > 126 ? "\\u" + ((int)c).ToString("X4") : ":=\\#!".IndexOf(c) >= 0 ? "\\" + c : c.ToString())));
            Directory.CreateDirectory(Path.GetDirectoryName(Iris)); Rutas.Escribir(Iris, t);
            return true;
        }
    }

    /// <summary>
    /// Las cuentas que ya están en Prism: verlas, elegir una y quitarla. Añadir una nueva (entrar con Microsoft) lo hace Prism.
    /// Aquí nunca salen los datos de acceso: a la interfaz solo le llegan el nombre, el identificador y la piel.
    /// </summary>
    class Cuentas
    {
        readonly string archivo;
        readonly JavaScriptSerializer js = new JavaScriptSerializer { MaxJsonLength = 32 * 1024 * 1024 };
        public Cuentas(string raiz) { archivo = Path.Combine(raiz, "accounts.json"); }

        public DateTime Cambio { get { return File.Exists(archivo) ? File.GetLastWriteTimeUtc(archivo) : DateTime.MinValue; } }

        static Dictionary<string, object> Sub(Dictionary<string, object> d, string k) { object o; return d.TryGetValue(k, out o) ? o as Dictionary<string, object> : null; }
        static string Txt(Dictionary<string, object> d, string k) { object o; return d != null && d.TryGetValue(k, out o) ? o as string ?? "" : ""; }

        Dictionary<string, object> Abrir(out List<Dictionary<string, object>> lista)
        {
            lista = new List<Dictionary<string, object>>();
            if (!File.Exists(archivo)) return null;
            var raiz = js.Deserialize<Dictionary<string, object>>(File.ReadAllText(archivo)); object a;
            if (raiz != null && raiz.TryGetValue("accounts", out a) && a is IEnumerable) lista = ((IEnumerable)a).Cast<Dictionary<string, object>>().ToList();
            return raiz;
        }

        public List<Dictionary<string, object>> Lista()
        {
            List<Dictionary<string, object>> l; Abrir(out l);
            return l.Where(c => Txt(Sub(c, "profile"), "id") != "").Select(c =>
            {
                var p = Sub(c, "profile"); object on;
                return new Dictionary<string, object> { { "id", Txt(p, "id") }, { "nombre", Txt(p, "name") }, { "activa", c.TryGetValue("active", out on) && Equals(on, true) }, { "piel", Txt(Sub(p, "skin"), "data") },
                    { "fino", Txt(Sub(p, "skin"), "variant").ToUpperInvariant() == "SLIM" }, { "microsoft", Txt(c, "type") == "MSA" }, { "skinUrl", Txt(Sub(p, "skin"), "url") } };
            }).ToList();
        }

        /// <summary>La llave de la cuenta para hablar con Mojang. No se guarda, no se registra y no va a la interfaz.</summary>
        internal string Llave(string id)
        {
            List<Dictionary<string, object>> l; Abrir(out l);
            return l.Where(c => Txt(Sub(c, "profile"), "id") == id && Txt(c, "type") == "MSA").Select(c => Txt(Sub(c, "ygg"), "token")).FirstOrDefault(x => x != "");
        }

        public bool Elegir(string id) { return Cambiar(id, (l, c) => { foreach (var x in l) x.Remove("active"); c["active"] = true; }); }
        public bool Quitar(string id) { return Cambiar(id, (l, c) => { l.Remove(c); if (l.Count == 1) l[0]["active"] = true; }); }

        /// <summary>Agrega una cuenta local compatible con PollyMC y la deja activa. Devuelve null si salió bien, o el motivo si no.</summary>
        public string Agregar(string nombre)
        {
            nombre = (nombre ?? "").Trim();
            if (!Regex.IsMatch(nombre, "^[A-Za-z0-9_]{3,16}$")) return "Usa entre 3 y 16 letras, números o _.";
            List<Dictionary<string, object>> l; var raiz = Abrir(out l);
            if (raiz == null) raiz = new Dictionary<string, object> { { "accounts", l }, { "formatVersion", 3 } };
            string id = OfflineId(nombre);
            // Una de Microsoft con otras mayúsculas no estorba: para el server es otro jugador
            if (l.Any(x => Txt(Sub(x, "profile"), "id") == id || Txt(Sub(x, "profile"), "name").Equals(nombre, Txt(x, "type") == "MSA" ? StringComparison.Ordinal : StringComparison.OrdinalIgnoreCase)))
                return "Ya tienes una cuenta con ese nombre.";
            foreach (var x in l) x.Remove("active");
            long iat = (long)(DateTime.UtcNow - new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc)).TotalSeconds;
            l.Add(new Dictionary<string, object>
            {
                { "active", true },
                { "entitlement", new Dictionary<string, object> { { "canPlayMinecraft", true }, { "ownsMinecraft", true } } },
                { "profile", new Dictionary<string, object> {
                    { "capes", new object[0] },
                    { "id", id },
                    { "name", nombre },
                    { "skin", new Dictionary<string, object> { { "id", "" }, { "url", "" }, { "variant", "" } } }
                } },
                { "type", "Offline" },
                { "ygg", new Dictionary<string, object> {
                    { "extra", new Dictionary<string, object> { { "clientToken", Guid.NewGuid().ToString("N") }, { "userName", nombre } } },
                    { "iat", iat },
                    { "token", "0" }
                } }
            });
            raiz["accounts"] = l;
            Rutas.Escribir(archivo, js.Serialize(raiz));
            return null;
        }

        static string OfflineId(string nombre)
        {
            using (var md5 = MD5.Create())
            {
                byte[] b = md5.ComputeHash(Encoding.UTF8.GetBytes("OfflinePlayer:" + nombre));
                b[6] = (byte)((b[6] & 0x0f) | 0x30);
                b[8] = (byte)((b[8] & 0x3f) | 0x80);
                return string.Concat(b.Select(x => x.ToString("x2")));
            }
        }

        bool Cambiar(string id, Action<List<Dictionary<string, object>>, Dictionary<string, object>> f)
        {
            List<Dictionary<string, object>> l; var raiz = Abrir(out l);
            var c = l.FirstOrDefault(x => Txt(Sub(x, "profile"), "id") == id); if (c == null) return false;
            f(l, c); raiz["accounts"] = l; Rutas.Escribir(archivo, js.Serialize(raiz)); return true;
        }
    }
}
