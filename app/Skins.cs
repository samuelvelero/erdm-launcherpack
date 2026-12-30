using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Text;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;

namespace Rincon
{
    /// <summary>
    /// Cambia la skin de la cuenta de Microsoft del jugador, en Mojang, igual que lo hace Prism. El server la recoge de ahí
    /// (plugin ERDM_Skins con SkinsRestorer), así que no interviene ningún otro servicio.
    /// La llave de la cuenta caduca cada día y solo Prism la renueva, al abrir el juego: si caducó, la skin queda en espera
    /// y se sube en cuanto Prism guarda la nueva.
    /// </summary>
    class Skins
    {
        internal static string Api = "https://api.minecraftservices.com", Sesion = "https://sessionserver.mojang.com";
        static readonly JavaScriptSerializer js = new JavaScriptSerializer();
        readonly string dir; readonly Cuentas cuentas;
        public Skins(string datos, Cuentas c) { dir = Path.Combine(datos, "skins"); cuentas = c; }

        static bool IdBien(string id) { return id != null && Regex.IsMatch(id, "^[0-9a-fA-F-]{32,36}$"); }
        string Png(string id) { return Path.Combine(dir, id + ".png"); }
        string Nota(string id) { return Path.Combine(dir, id + ".txt"); } // "<espera|subida>|<slim|classic>|<dirección de la skin anterior>"
        string[] Leer(string id) { string[] n = IdBien(id) && File.Exists(Png(id)) ? Rutas.Leer(Nota(id)).Split('|') : new string[0]; return n.Length == 3 ? n : null; }
        void Olvidar(string id) { File.Delete(Png(id)); File.Delete(Nota(id)); }

        /// <summary>Pone la skin recién guardada en la lista de cuentas hasta que Prism tenga la suya al día.</summary>
        public List<Dictionary<string, object>> Completar(List<Dictionary<string, object>> lista)
        {
            foreach (var c in lista)
            {
                string id = (string)c["id"], url = (string)c["skinUrl"]; c.Remove("skinUrl"); string[] n = Leer(id); if (n == null) continue;
                if (n[0] == "subida" && url != n[2]) { Olvidar(id); continue; }
                c["piel"] = Convert.ToBase64String(File.ReadAllBytes(Png(id))); c["fino"] = n[1] == "slim"; c["skinPendiente"] = n[0] == "espera";
            }
            return lista;
        }

        public static bool EsSkin(byte[] b)
        {
            if (b.Length < 33 || b.Length > 64 * 1024 || b[0] != 0x89 || b[1] != 'P' || b[2] != 'N' || b[3] != 'G') return false;
            int an = b[16] << 24 | b[17] << 16 | b[18] << 8 | b[19], al = b[20] << 24 | b[21] << 16 | b[22] << 8 | b[23];
            return an == 64 && (al == 64 || al == 32);
        }

        /// <summary>true: ya está en Mojang. false: queda en espera hasta que Prism renueve la llave.</summary>
        public bool Guardar(string id, byte[] png, bool fino, string urlDeAhora)
        {
            if (!IdBien(id) || !EsSkin(png)) throw new ArgumentException("esa imagen no es una skin");
            Directory.CreateDirectory(dir); File.WriteAllBytes(Png(id), png);
            Rutas.Escribir(Nota(id), "espera|" + (fino ? "slim" : "classic") + "|" + urlDeAhora);
            try { return Subir(id); } catch (Exception) { Olvidar(id); throw; }
        }

        /// <summary>Sube la que esté en espera. null: no había ninguna.</summary>
        public bool? Pendiente(string id) { string[] n = Leer(id); return n == null || n[0] != "espera" ? (bool?)null : Subir(id); }

        bool Subir(string id)
        {
            string llave = cuentas.Llave(id); if (llave == null) return false;
            string[] n = Leer(id); string corte = "rincon" + Guid.NewGuid().ToString("N");
            var q = (HttpWebRequest)WebRequest.Create(Api + "/minecraft/profile/skins");
            q.Method = "POST"; q.Timeout = q.ReadWriteTimeout = 15000; q.UserAgent = "RinconLauncher"; q.AllowAutoRedirect = false;
            q.ContentType = "multipart/form-data; boundary=" + corte; q.Headers["Authorization"] = "Bearer " + llave;
            byte[] a = Encoding.ASCII.GetBytes("--" + corte + "\r\nContent-Disposition: form-data; name=\"variant\"\r\n\r\n" + n[1] + "\r\n--" + corte + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\"skin.png\"\r\nContent-Type: image/png\r\n\r\n"),
                b = File.ReadAllBytes(Png(id)), z = Encoding.ASCII.GetBytes("\r\n--" + corte + "--\r\n");
            q.ContentLength = a.Length + b.Length + z.Length;
            try { using (Stream s = q.GetRequestStream()) { s.Write(a, 0, a.Length); s.Write(b, 0, b.Length); s.Write(z, 0, z.Length); } using (q.GetResponse()) { } }
            catch (WebException ex) { var w = ex.Response as HttpWebResponse; if (w != null && w.StatusCode == HttpStatusCode.Unauthorized) return false; throw; }
            Rutas.Escribir(Nota(id), "subida|" + n[1] + "|" + n[2]);
            return true;
        }

        static byte[] Bajar(string url)
        {
            var q = (HttpWebRequest)WebRequest.Create(url); q.Timeout = q.ReadWriteTimeout = 12000; q.UserAgent = "RinconLauncher"; Red.SinIPv6(q);
            using (WebResponse a = q.GetResponse()) using (Stream s = a.GetResponseStream()) { var m = new MemoryStream(); s.CopyTo(m); return m.ToArray(); }
        }
        static Dictionary<string, object> Json(byte[] b) { return js.Deserialize<Dictionary<string, object>>(Encoding.UTF8.GetString(b)); }

        /// <summary>La skin de un jugador por su nombre. null si no existe.</summary>
        public static byte[] Buscar(string nombre, out bool fino)
        {
            fino = false; if (nombre == null || !Regex.IsMatch(nombre, "^\\w{2,16}$")) return null;
            Dictionary<string, object> quien;
            try { quien = Json(Bajar(Api + "/minecraft/profile/lookup/name/" + nombre)); }
            catch (WebException ex) { var w = ex.Response as HttpWebResponse; if (w != null && (w.StatusCode == HttpStatusCode.NotFound || w.StatusCode == HttpStatusCode.NoContent)) return null; throw; }
            object id, x; if (quien == null || !quien.TryGetValue("id", out id)) return null;
            foreach (Dictionary<string, object> p in (System.Collections.IEnumerable)Json(Bajar(Sesion + "/session/minecraft/profile/" + id))["properties"])
            {
                if ((string)p["name"] != "textures") continue;
                var t = (Dictionary<string, object>)Json(Convert.FromBase64String((string)p["value"]))["textures"];
                if (!t.TryGetValue("SKIN", out x)) return null; var s = (Dictionary<string, object>)x;
                fino = s.TryGetValue("metadata", out x) && (x as Dictionary<string, object>) != null && ((Dictionary<string, object>)x).ContainsKey("model");
                string u = Regex.Replace((string)s["url"], "^http:", "https:");
                if (!Regex.IsMatch(u, @"^https://textures\.minecraft\.net/")) return null;
                byte[] png = Bajar(u); return EsSkin(png) ? png : null;
            }
            return null;
        }

        /// <summary>La skin de quien está en el server, guardada un día en disco para no preguntar a cada rato. null si no tiene.</summary>
        public Dictionary<string, object> DeVecino(string nombre)
        {
            if (nombre == null || !Regex.IsMatch(nombre, "^[A-Za-z0-9_]{2,16}$")) return null;
            string d = Path.Combine(dir, "gente"), f = Path.Combine(d, nombre.ToLowerInvariant() + ".txt"); // "<slim|classic>|<png>", o "-" si no tiene
            string t = File.Exists(f) ? Rutas.Leer(f) : null;
            if (t == null || DateTime.UtcNow - File.GetLastWriteTimeUtc(f) > TimeSpan.FromDays(1))
                try
                {
                    bool fino; byte[] png = Buscar(nombre, out fino);
                    t = png == null ? "-" : (fino ? "slim" : "classic") + "|" + Convert.ToBase64String(png);
                    Directory.CreateDirectory(d); Rutas.Escribir(f, t);
                }
                catch (Exception) { if (t == null) throw; } // sin red vale la de ayer
            string[] n = t.Split('|'); if (n.Length != 2) return null;
            return new Dictionary<string, object> { { "png", n[1] }, { "fino", n[0] == "slim" } };
        }
    }
}
