using System;
using System.Collections;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;

namespace Rincon
{
    /// <summary>
    /// Los mods que el jugador puso a mano. Cambiar de Esencial a Gráficos Sofisticados borra mods/ entera
    /// (lo hace la lógica del pack), así que antes se apartan y después se devuelven. Al cambiar de Minecraft
    /// se busca su versión nueva; si no la hay, el mod queda en pausa (.disabled) y vuelve solo cuando sirva.
    /// Nunca se borra un archivo del jugador.
    /// </summary>
    class ModsPropios
    {
        /// <summary>Dado un jar (sha512) y una versión de Minecraft, devuelve {nombre, contenido} de su actualización, o null.</summary>
        public delegate KeyValuePair<string, byte[]>? Buscador(string sha512, string minecraft);

        // Las mismas librerías que protege la lógica del pack: sin ellas el juego no arranca
        static readonly HashSet<string> Protegidos = new HashSet<string>(("fabric-api fabric-language-kotlin balm cloth-config craterlib creativecore " +
            "forge-config-api-port fzzy-config malilib placeholder-api player-animation-library puzzles-lib searchables yacl sodium voxy voxy-extra " +
            "voxy-worldgen voxy-server-side").Split(' '));
        const string Pausa = ".disabled";

        readonly string mc, mods, aparte, pausados, viejos, apagados;
        readonly HashSet<string> repartidos;
        readonly Action<string> log;
        readonly JavaScriptSerializer js = new JavaScriptSerializer { MaxJsonLength = 32 * 1024 * 1024 };

        /// <param name="repartidos">Todos los archivos que el pack repartió alguna vez: las instalaciones viejas no anotaban los suyos.</param>
        public ModsPropios(string minecraft, string datos, IEnumerable<string> repartidos, Action<string> log)
        {
            mc = minecraft; mods = Path.Combine(mc, "mods"); this.log = log;
            aparte = Path.Combine(datos, "tus-mods"); viejos = Path.Combine(datos, "tus-mods-anteriores");
            pausados = Path.Combine(datos, "mods-en-pausa.txt"); apagados = Path.Combine(datos, "mods-apagados.txt");
            this.repartidos = new HashSet<string>(repartidos, StringComparer.OrdinalIgnoreCase);
        }

        // ---------------------------------------------------------------- de quién es cada archivo
        internal Dictionary<string, object> Manifiesto()
        {
            string f = Path.Combine(mc, "packwiz.json");
            if (!File.Exists(f)) return new Dictionary<string, object>();
            try
            {
                object c; return js.Deserialize<Dictionary<string, object>>(File.ReadAllText(f)).TryGetValue("cachedFiles", out c) ? (Dictionary<string, object>)c : new Dictionary<string, object>();
            }
            catch (Exception ex) { log("packwiz.json: " + ex.Message); return new Dictionary<string, object>(); }
        }

        internal static string Lugar(KeyValuePair<string, object> e)
        {
            object l; return ((Dictionary<string, object>)e.Value).TryGetValue("cachedLocation", out l) && l is string ? (string)l : e.Key;
        }

        HashSet<string> DelPack()
        {
            var s = new HashSet<string>(repartidos, StringComparer.OrdinalIgnoreCase);
            foreach (var e in Manifiesto()) if (Lugar(e).StartsWith("mods/")) s.Add(Path.GetFileName(Lugar(e)));
            return s;
        }

        static string SinPausa(string f) { string n = Path.GetFileName(f); return n.EndsWith(Pausa, StringComparison.OrdinalIgnoreCase) ? n.Substring(0, n.Length - Pausa.Length) : n; }

        /// <summary>Todo lo que hay en mods/ y no es del pack: jars (activos o no) y lo que sea que guardara ahí el jugador.</summary>
        List<string> Suyos()
        {
            if (!Directory.Exists(mods)) return new List<string>();
            HashSet<string> pack = DelPack();
            return Directory.GetFiles(mods).Where(f => !pack.Contains(SinPausa(f)) && !f.EndsWith(".pw.toml", StringComparison.OrdinalIgnoreCase)).ToList();
        }

        // ---------------------------------------------------------------- cambio de pack: apartar y devolver
        public bool HayApartados { get { return Directory.Exists(aparte) && Directory.EnumerateFileSystemEntries(aparte).Any(); } }

        public void Apartar()
        {
            if (!Directory.Exists(mods)) return;
            // También cuenta qué mods del pack tenía apagados
            var ids = new HashSet<string>();
            string lista = Path.Combine(mc, "erdm-desactivados.txt");
            if (File.Exists(lista)) foreach (string l in File.ReadAllLines(lista)) ids.Add(l.Split('|')[0]);
            foreach (var e in Manifiesto())
                if (e.Key.StartsWith("mods/") && e.Key.EndsWith(".pw.toml"))
                {
                    string jar = Path.Combine(mc, Lugar(e).Replace('/', Path.DirectorySeparatorChar));
                    if (!File.Exists(jar) && File.Exists(jar + Pausa)) ids.Add(e.Key);
                }
            if (ids.Count > 0) File.WriteAllLines(apagados, ids);

            List<string> suyos = Suyos();
            foreach (string dir in Directory.GetDirectories(mods)) if (Path.GetFileName(dir) != ".index") { Directory.CreateDirectory(aparte); Directory.Move(dir, Libre(Path.Combine(aparte, Path.GetFileName(dir)))); }
            if (suyos.Count == 0) return;
            Directory.CreateDirectory(aparte);
            foreach (string f in suyos) File.Move(f, Libre(Path.Combine(aparte, Path.GetFileName(f))));
            // La ficha de Prism de cada uno, para que siga saliendo con su nombre y pueda actualizarse
            string fichas = Path.Combine(mods, ".index");
            if (Directory.Exists(fichas))
            {
                var nombres = new HashSet<string>(suyos.Select(SinPausa), StringComparer.OrdinalIgnoreCase);
                foreach (string t in Directory.GetFiles(fichas, "*.pw.toml"))
                {
                    Match m = Regex.Match(File.ReadAllText(t), "(?m)^filename\\s*=\\s*['\"](.+?)['\"]\\s*$");
                    if (!m.Success || !nombres.Contains(m.Groups[1].Value)) continue;
                    Directory.CreateDirectory(Path.Combine(aparte, ".index"));
                    File.Move(t, Libre(Path.Combine(aparte, ".index", Path.GetFileName(t))));
                }
            }
            log("apartados " + suyos.Count + " mods del jugador: " + string.Join(", ", suyos.Select(Path.GetFileName)));
        }

        /// <summary>Devuelve lo apartado. Sirve también si el cambio falló o si se fue la luz a mitad.</summary>
        public void Devolver()
        {
            if (Directory.Exists(aparte)) { Mover(aparte, mods); Directory.Delete(aparte, true); }
            if (!File.Exists(apagados)) return;
            var man = Manifiesto(); if (man.Count == 0) return; // el pack no llegó a instalarse: se intenta la próxima
            var lineas = new List<string>();
            foreach (string id in File.ReadAllLines(apagados))
            {
                if (!man.ContainsKey(id) || Protegidos.Contains(Path.GetFileName(id).Replace(".pw.toml", ""))) continue;
                string jar = Path.Combine(mc, Lugar(new KeyValuePair<string, object>(id, man[id])).Replace('/', Path.DirectorySeparatorChar));
                if (File.Exists(jar) && !File.Exists(jar + Pausa)) File.Move(jar, jar + Pausa);
                lineas.Add(id + "|" + Path.GetFileName(jar));
            }
            if (lineas.Count > 0) File.WriteAllLines(Path.Combine(mc, "erdm-desactivados.txt"), lineas);
            File.Delete(apagados);
        }

        static void Mover(string de, string a)
        {
            Directory.CreateDirectory(a);
            foreach (string f in Directory.GetFiles(de)) File.Move(f, Libre(Path.Combine(a, Path.GetFileName(f))));
            foreach (string d in Directory.GetDirectories(de)) Mover(d, Path.Combine(a, Path.GetFileName(d)));
        }

        /// <summary>Un nombre que no pise nada: "x.jar" pasa a "x (2).jar".</summary>
        static string Libre(string f)
        {
            string d = Path.GetDirectoryName(f), n = Path.GetFileName(f); int p = n.IndexOf(".jar", StringComparison.OrdinalIgnoreCase); if (p < 0) p = n.Length;
            for (int i = 2; File.Exists(f) || Directory.Exists(f); i++) f = Path.Combine(d, n.Substring(0, p) + " (" + i + ")" + n.Substring(p));
            return f;
        }

        // ---------------------------------------------------------------- que sirvan en este Minecraft
        class Ficha { public string Id, Nombre; public object Minecraft; }

        Ficha Leer(string jar)
        {
            try
            {
                using (ZipArchive z = ZipFile.OpenRead(jar))
                {
                    ZipArchiveEntry e = z.GetEntry("fabric.mod.json"); if (e == null) return null;
                    string t; using (var r = new StreamReader(e.Open(), Encoding.UTF8)) t = r.ReadToEnd();
                    var j = js.Deserialize<Dictionary<string, object>>(t); object dep, m = null, n;
                    if (j.TryGetValue("depends", out dep) && dep is Dictionary<string, object>) ((Dictionary<string, object>)dep).TryGetValue("minecraft", out m);
                    return new Ficha { Id = (string)j["id"], Nombre = j.TryGetValue("name", out n) && n is string ? (string)n : (string)j["id"], Minecraft = m };
                }
            }
            catch (Exception ex) { log("no se pudo leer " + Path.GetFileName(jar) + ": " + ex.Message); return null; }
        }

        /// <summary>Deja activos los mods del jugador que sirven y devuelve qué hubo que cambiar, en frases para mostrarle.</summary>
        public List<string> Revisar(string version, Buscador buscar)
        {
            var avisos = new List<string>();
            var enPausa = new HashSet<string>(File.Exists(pausados) ? File.ReadAllLines(pausados) : new string[0], StringComparer.OrdinalIgnoreCase);
            var antes = new HashSet<string>(enPausa, StringComparer.OrdinalIgnoreCase);
            List<string> suyos = Suyos().Where(f => SinPausa(f).EndsWith(".jar", StringComparison.OrdinalIgnoreCase)).ToList();
            // Si el jugador lo apagó él mismo no está en la lista, y se queda como lo dejó
            suyos = suyos.Where(f => !f.EndsWith(Pausa, StringComparison.OrdinalIgnoreCase) || enPausa.Contains(SinPausa(f))).ToList();
            enPausa.Clear();
            if (suyos.Count > 0)
            {
                HashSet<string> pack = DelPack();
                var ids = new HashSet<string>(Directory.GetFiles(mods, "*.jar").Where(f => pack.Contains(Path.GetFileName(f))).Select(Leer).Where(x => x != null).Select(x => x.Id));
                foreach (string f in suyos)
                {
                    bool parado = f.EndsWith(Pausa, StringComparison.OrdinalIgnoreCase); string nombre = SinPausa(f), activo = Path.Combine(mods, nombre);
                    Ficha x = Leer(f); if (x == null) continue;
                    string motivo = null;
                    if (ids.Contains(x.Id)) motivo = "ya viene en el pack";
                    else if (!Cumple(version, x.Minecraft))
                    {
                        KeyValuePair<string, byte[]>? nuevo = null;
                        try { nuevo = buscar(Sha512(f), version); } catch (Exception ex) { log("buscar " + nombre + ": " + ex.Message); }
                        if (nuevo != null)
                        {
                            string destino = Path.Combine(mods, nuevo.Value.Key);
                            File.WriteAllBytes(destino + ".tmp", nuevo.Value.Value);
                            Directory.CreateDirectory(viejos); File.Move(f, Libre(Path.Combine(viejos, nombre)));
                            if (File.Exists(destino)) File.Delete(destino + ".tmp"); else File.Move(destino + ".tmp", destino);
                            avisos.Add(x.Nombre + " se actualizó a Minecraft " + version); log("tuyo: " + nombre + " -> " + nuevo.Value.Key);
                            continue;
                        }
                        motivo = "todavía no sirve en Minecraft " + version;
                    }
                    if (motivo == null) { if (parado && !File.Exists(activo)) { File.Move(f, activo); avisos.Add(x.Nombre + " vuelve a estar activo"); } continue; }
                    if (!parado) { string p = activo + Pausa; if (File.Exists(p)) p = Libre(p); File.Move(f, p); nombre = SinPausa(p); }
                    enPausa.Add(nombre);
                    if (!antes.Contains(nombre)) { avisos.Add(x.Nombre + " quedó en pausa: " + motivo); log("tuyo en pausa: " + nombre + ", " + motivo); }
                }
            }
            if (enPausa.Count > 0) File.WriteAllLines(pausados, enPausa); else if (File.Exists(pausados)) File.Delete(pausados);
            return avisos;
        }

        // ---------------------------------------------------------------- encender y apagar desde Ajustes
        class Detalle { public string Id, Nombre; public HashSet<string> Trae = new HashSet<string>(), Pide = new HashSet<string>(); }
        static readonly Dictionary<string, Detalle> detalles = new Dictionary<string, Detalle>();

        /// <summary>Lo que un jar trae (contando los mods que lleva dentro) y lo que pide.</summary>
        Detalle Detallar(string f)
        {
            string clave = SinPausa(f) + "|" + new FileInfo(f).Length; Detalle d;
            lock (detalles) if (detalles.TryGetValue(clave, out d)) return d;
            d = new Detalle();
            try { using (Stream s = File.OpenRead(f)) Hurgar(s, d, true); } catch (Exception ex) { log("no se pudo leer " + Path.GetFileName(f) + ": " + ex.Message); }
            lock (detalles) detalles[clave] = d;
            return d;
        }

        void Hurgar(Stream s, Detalle d, bool afuera)
        {
            using (var z = new ZipArchive(s, ZipArchiveMode.Read))
            {
                ZipArchiveEntry e = z.GetEntry("fabric.mod.json"); if (e == null) return;
                string t; using (var r = new StreamReader(e.Open(), Encoding.UTF8)) t = r.ReadToEnd();
                var j = js.Deserialize<Dictionary<string, object>>(t); object o;
                d.Trae.Add((string)j["id"]);
                if (j.TryGetValue("provides", out o)) foreach (string p in ((IEnumerable)o).Cast<string>()) d.Trae.Add(p);
                if (afuera)
                {
                    d.Id = (string)j["id"]; d.Nombre = j.TryGetValue("name", out o) && o is string ? (string)o : d.Id;
                    if (j.TryGetValue("depends", out o) && o is Dictionary<string, object>) foreach (string k in ((Dictionary<string, object>)o).Keys) d.Pide.Add(k);
                }
                if (j.TryGetValue("jars", out o))
                    foreach (var n in ((IEnumerable)o).Cast<Dictionary<string, object>>())
                    {
                        ZipArchiveEntry i = z.GetEntry((string)n["file"]); if (i == null) continue;
                        var m = new MemoryStream(); using (Stream q = i.Open()) q.CopyTo(m); m.Position = 0; Hurgar(m, d, false);
                    }
            }
        }

        /// <summary>Los mods que el jugador puede encender y apagar. Las librerías y las piezas propias del pack no salen.</summary>
        public List<Dictionary<string, object>> Lista()
        {
            var l = new List<Dictionary<string, object>>();
            var enPausa = new HashSet<string>(File.Exists(pausados) ? File.ReadAllLines(pausados) : new string[0], StringComparer.OrdinalIgnoreCase);
            Action<string, bool> meter = (f, tuyo) =>
            {
                Detalle d = Detallar(f); if (d.Id == null) return; string n = SinPausa(f);
                l.Add(new Dictionary<string, object> { { "id", n }, { "nombre", d.Nombre }, { "activo", !f.EndsWith(Pausa, StringComparison.OrdinalIgnoreCase) }, { "tuyo", tuyo }, { "pausa", tuyo && enPausa.Contains(n) } });
            };
            foreach (var e in Manifiesto())
            {
                if (!e.Key.StartsWith("mods/") || !e.Key.EndsWith(".pw.toml") || Protegidos.Contains(Path.GetFileName(e.Key).Replace(".pw.toml", ""))) continue;
                string f = Path.Combine(mc, Lugar(e).Replace('/', Path.DirectorySeparatorChar));
                if (File.Exists(f)) meter(f, false); else if (File.Exists(f + Pausa)) meter(f + Pausa, false);
            }
            foreach (string f in Suyos()) if (SinPausa(f).EndsWith(".jar", StringComparison.OrdinalIgnoreCase)) meter(f, true);
            return l.OrderByDescending(x => (bool)x["tuyo"]).ThenBy(x => (string)x["nombre"], StringComparer.CurrentCultureIgnoreCase).ToList();
        }

        /// <summary>Enciende o apaga un mod. Si dejaría el juego sin abrir, no lo hace y devuelve por qué; null es que salió bien.</summary>
        public string Cambiar(string id, bool activo)
        {
            var x = Lista().FirstOrDefault(m => (string)m["id"] == id); if (x == null) return "Ese mod ya no está.";
            if ((bool)x["pausa"]) return "Está en pausa: no sirve en esta versión o ya viene en el pack.";
            if ((bool)x["activo"] == activo) return null;
            string f = Path.Combine(mods, id); Detalle d = Detallar(activo ? f + Pausa : f);
            List<Detalle> otros = Directory.GetFiles(mods, "*.jar").Where(o => !string.Equals(Path.GetFileName(o), id, StringComparison.OrdinalIgnoreCase)).Select(Detallar).ToList();
            var hay = new HashSet<string>(otros.SelectMany(o => o.Trae));
            if (activo)
            {
                // Solo se avisa de lo que está apagado aquí mismo: lo demás (Java, Minecraft, Fabric) no es un mod de la lista
                var falta = Directory.GetFiles(mods, "*.jar" + Pausa).Where(o => o != f + Pausa).Select(Detallar).Where(o => o.Trae.Any(t => d.Pide.Contains(t) && !hay.Contains(t) && !d.Trae.Contains(t))).Select(o => o.Nombre).ToList();
                if (falta.Count > 0) return "Enciende primero " + string.Join(" y ", falta) + ".";
                File.Move(f + Pausa, f);
            }
            else
            {
                var usan = otros.Where(o => o.Pide.Any(t => d.Trae.Contains(t) && !hay.Contains(t))).Select(o => o.Nombre).ToList();
                if (usan.Count > 0) return "Lo necesita " + string.Join(", ", usan) + ". Apágalo primero.";
                if (File.Exists(f + Pausa)) File.Delete(f + Pausa); // la misma copia, que ya estaba apagada
                File.Move(f, f + Pausa);
            }
            return null;
        }

        static string Sha512(string f) { using (var h = SHA512.Create()) using (var s = File.OpenRead(f)) return string.Concat(h.ComputeHash(s).Select(b => b.ToString("x2"))); }

        // ---------------------------------------------------------------- versiones como las compara Fabric
        /// <summary>¿La versión cumple la regla de fabric.mod.json? Una lista significa "cualquiera de estas".</summary>
        public static bool Cumple(string v, object regla)
        {
            if (regla == null) return true;
            if (!(regla is string)) return ((IEnumerable)regla).Cast<object>().Any(r => Cumple(v, r));
            foreach (string r in ((string)regla).Split(new[] { ' ' }, StringSplitOptions.RemoveEmptyEntries))
            {
                Match m = Regex.Match(r, @"^(>=|<=|>|<|=|~|\^)?(.*)$"); string op = m.Groups[1].Value, n = m.Groups[2].Value;
                if (n == "" || n == "*") continue;
                if (op == "" && Regex.IsMatch(n, @"\.[xX*]$")) { op = "~"; n = Regex.Replace(n, @"(\.[xX*])+$", ""); }
                int c = Comparar(v, n); bool bien;
                if (op == "~" || op == "^")
                {
                    int[] p = Numeros(n); var tope = p.Take(op == "^" ? 1 : Math.Min(2, p.Length)).ToArray();
                    if (tope.Length == 0) continue;
                    tope[tope.Length - 1]++;
                    bien = c >= 0 && CompararNumeros(Numeros(v), tope) < 0;
                }
                else bien = op == ">=" ? c >= 0 : op == "<=" ? c <= 0 : op == ">" ? c > 0 : op == "<" ? c < 0 : c == 0;
                if (!bien) return false;
            }
            return true;
        }

        static int[] Numeros(string v)
        {
            return v.Split('+')[0].Split('-')[0].Split('.').Select(x => { int n; return int.TryParse(x, NumberStyles.None, CultureInfo.InvariantCulture, out n) ? n : 0; }).ToArray();
        }
        static int CompararNumeros(int[] a, int[] b)
        {
            for (int i = 0; i < Math.Max(a.Length, b.Length); i++) { int c = (i < a.Length ? a[i] : 0).CompareTo(i < b.Length ? b[i] : 0); if (c != 0) return c; }
            return 0;
        }
        static int Comparar(string a, string b)
        {
            int c = CompararNumeros(Numeros(a), Numeros(b)); if (c != 0) return c;
            string x = a.Split('+')[0], y = b.Split('+')[0]; int i = x.IndexOf('-'), j = y.IndexOf('-');
            if (i < 0 || j < 0) return (i < 0).CompareTo(j < 0); // "26.3-rc" (y "26.3-") van antes que "26.3"
            string[] p = x.Substring(i + 1).Split('.'), q = y.Substring(j + 1).Split('.');
            for (int k = 0; k < Math.Min(p.Length, q.Length); k++)
            {
                int n, m; bool pn = int.TryParse(p[k], out n), qn = int.TryParse(q[k], out m);
                c = pn && qn ? n.CompareTo(m) : pn != qn ? (pn ? -1 : 1) : string.CompareOrdinal(p[k], q[k]);
                if (c != 0) return c;
            }
            return p.Length.CompareTo(q.Length);
        }
    }
}
