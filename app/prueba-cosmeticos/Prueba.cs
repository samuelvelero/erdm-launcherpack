// Prueba de Cosmeticos.cs contra un ERDM_Web local (ERDM_DEV_LOGIN=1), sin ventana. No entra en Rincon.exe.
//   Compilar: csc /out:prueba.exe /r:System.Web.Extensions.dll /r:System.Security.dll Prueba.cs ..\Cosmeticos.cs
//   Usar:     prueba.exe http://127.0.0.1:8794 <nombre del jugador vinculado> [<skin.png>]
using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Web.Script.Serialization;

namespace Rincon
{
    class Rutas
    {
        public string Dir; public string Dato(string a) { return Path.Combine(Dir, a); }
        public void Log(string t) { Console.WriteLine("   log " + t); }
        public static void Escribir(string r, byte[] b) { File.WriteAllBytes(r, b); }
    }
    static class Prueba
    {
        static readonly JavaScriptSerializer js = new JavaScriptSerializer(); static readonly List<Dictionary<string, object>> llegan = new List<Dictionary<string, object>>(); static int n, mal;
        static void Ver(string q, bool ok, object x) { Console.WriteLine((ok ? "ok  " : "MAL ") + q + (ok ? "" : " " + js.Serialize(x))); if (!ok) mal++; }
        static object D(Dictionary<string, object> m, string k) { object v; return m != null && m.TryGetValue(k, out v) ? v : null; }
        static string Web(string sitio, CookieContainer c, string metodo, string ruta, string cuerpo)
        {
            var q = (HttpWebRequest)WebRequest.Create(ruta.StartsWith("http") ? ruta : sitio + ruta); q.CookieContainer = c; q.Method = metodo; q.Headers["x-erdm"] = "1"; q.Headers["Origin"] = sitio;
            if (cuerpo != null) { byte[] b = Encoding.UTF8.GetBytes(cuerpo); q.ContentType = "application/json"; q.ContentLength = b.Length; using (Stream s = q.GetRequestStream()) s.Write(b, 0, b.Length); }
            try { using (var a = q.GetResponse()) using (var l = new StreamReader(a.GetResponseStream())) return l.ReadToEnd(); }
            catch (WebException e) { using (var l = new StreamReader(e.Response.GetResponseStream())) return "ERROR " + (int)((HttpWebResponse)e.Response).StatusCode + " " + l.ReadToEnd(); }
        }
        static int Main(string[] a)
        {
            var r = new Rutas { Dir = Path.Combine(Path.GetTempPath(), "cos-" + Guid.NewGuid().ToString("N")) }; Directory.CreateDirectory(r.Dir); Cosmeticos.Sitio = a[0]; string abierta = null;
            var c = new Cosmeticos(r, m => { lock (llegan) llegan.Add((Dictionary<string, object>)m["cos"]); }, u => abierta = u);
            Func<string, Dictionary<string, object>, Dictionary<string, object>> pide = (q, d) => { c.Atender(q, ++n, d); lock (llegan) return llegan.FindLast(x => Equals(D(x, "n"), n)); };
            var t = pide("tienda", null); Ver("tienda sin vincular", Equals(D(t, "ok"), true), t);
            t = pide("yo", null); Ver("yo sin vincular pide vincular", Equals(D(t, "codigo"), "vincular"), t);
            t = pide("borrar-todo", null); Ver("acción desconocida se rechaza", Equals(D(t, "ok"), false), t);
            t = pide("vincular", null); string codigo = D(D(t, "datos") as Dictionary<string, object>, "codigo") as string; Ver("vincular da código y abre la página del sitio", codigo != null && abierta != null && abierta.StartsWith(a[0]), t);
            var k = new CookieContainer(); Web(a[0], k, "GET", "/api/v1/auth/dev?rol=jugador&nombre=" + a[1], null); string res = Web(a[0], k, "POST", "/api/v1/launcher/confirmar", js.Serialize(new Dictionary<string, object> { { "codigo", codigo } }));
            if (res.StartsWith("ERROR 404")) res = Web(a[0], k, "POST", "/api/v1/launcher/vincular/confirmar", js.Serialize(new Dictionary<string, object> { { "codigo", codigo } }));
            Ver("confirmar en la página", !res.StartsWith("ERROR"), res);
            Dictionary<string, object> ev = null; for (int i = 0; i < 24 && ev == null; i++) { Thread.Sleep(500); lock (llegan) ev = llegan.Find(x => x.ContainsKey("evento")); } Ver("el launcher se entera", Equals(D(ev, "evento"), "vinculado"), ev);
            string dat = r.Dato("cosmeticos.dat"); Ver("la llave queda cifrada en disco", File.Exists(dat) && !Regex.IsMatch(Encoding.ASCII.GetString(File.ReadAllBytes(dat)), "[A-Za-z0-9_-]{24,}"), null);
            lock (llegan) Ver("la llave nunca llega a la interfaz", !js.Serialize(llegan).Contains("token"), null);
            c = new Cosmeticos(r, m => { lock (llegan) llegan.Add((Dictionary<string, object>)m["cos"]); }, u => abierta = u); t = pide("yo", null); Ver("tras reiniciar sigue vinculado", Equals(D(t, "ok"), true), t); Console.WriteLine("    yo: " + js.Serialize(D(t, "datos")));
            t = pide("destinatarios", null); Ver("destinatarios", Equals(D(t, "ok"), true), t);
            if (a.Length > 2)
            {
                Func<string, Dictionary<string, object>> s = j => new Dictionary<string, object> { { "jugador", j }, { "png", Convert.ToBase64String(File.ReadAllBytes(a[2])) }, { "fino", false }, { "de", null } };
                t = pide("skin", s(a[1])); Ver("skin propia", Equals(D(t, "ok"), true), t); t = pide("skin", s("OtraPersona")); Ver("skin de otro, rechazada", Equals(D(t, "ok"), false), t); Console.WriteLine("    " + D(t, "codigo") + ": " + D(t, "texto"));
            }
            t = pide("comprar", new Dictionary<string, object> { { "piezas", new[] { "pirata" } }, { "comodin", true }, { "clave", Guid.NewGuid().ToString("N") } }); Ver("comprar sin permiso, rechazado", Equals(D(t, "ok"), false), t); Console.WriteLine("    " + D(t, "codigo") + ": " + D(t, "texto"));
            abierta = null; t = pide("pagar", new Dictionary<string, object> { { "piezas", new object[] { "cuernos", "pirata" } }, { "comodin", true }, { "para", "d9" } }); Ver("pagar abre la página de cobro", Equals(D(t, "ok"), true) && abierta == a[0] + "/api/v1/pagos/comprar?prendas=cuernos,pirata&para=d9&comodin=1", abierta);
            abierta = null; t = pide("pagar", new Dictionary<string, object> { { "piezas", new object[] { "x&comodin=1" } } }); Ver("pagar con un id raro, rechazado", Equals(D(t, "ok"), false) && abierta == null, t);
            t = pide("desvincular", null); Ver("desvincular borra la llave", Equals(D(t, "ok"), true) && !File.Exists(dat), t);
            Directory.Delete(r.Dir, true); Console.WriteLine(mal == 0 ? "TODO BIEN" : mal + " MAL"); return mal;
        }
    }
}
