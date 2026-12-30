using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Web.Script.Serialization;

namespace Rincon
{
    /// <summary>
    /// Cosméticos, regalos y comodines del jugador, que viven en la app web. La interfaz pide acciones de esta lista y nunca ve la llave:
    /// se guarda cifrada con la cuenta de Windows y solo sirve para cosméticos.
    /// Para conseguirla se abre una página donde el jugador entra con Discord y confirma el código que ve en el launcher.
    /// </summary>
    class Cosmeticos
    {
        internal static string Sitio = "https://app.elrincondeminecraft.com";
        const string Id = "^[A-Za-z0-9_-]{1,64}$";
        static readonly byte[] Sal = Encoding.UTF8.GetBytes("rincon-cosmeticos");
        readonly JavaScriptSerializer js = new JavaScriptSerializer { MaxJsonLength = 1024 * 1024 };
        readonly Rutas r; readonly Action<Dictionary<string, object>> enviar; readonly Action<string> abrir;
        volatile string llave; int intento;
        public readonly Pase Pase;

        public Cosmeticos(Rutas rutas, Action<Dictionary<string, object>> alEnviar, Action<string> alAbrir) { r = rutas; enviar = alEnviar; abrir = alAbrir; llave = LeerLlave(); Pase = new Pase(rutas); }

        string Archivo { get { return r.Dato("cosmeticos.dat"); } }
        string LeerLlave()
        {
            try { return File.Exists(Archivo) ? Encoding.UTF8.GetString(ProtectedData.Unprotect(File.ReadAllBytes(Archivo), Sal, DataProtectionScope.CurrentUser)) : null; }
            catch (Exception ex) { r.Log("cosméticos: no se pudo leer la llave: " + ex.GetType().Name); return null; } // carpeta traída de otra PC: se vincula otra vez
        }
        void GuardarLlave(string t) { Rutas.Escribir(Archivo, ProtectedData.Protect(Encoding.UTF8.GetBytes(t), Sal, DataProtectionScope.CurrentUser)); llave = t; registrado = DateTime.MinValue; Pase.Borrar(); GuardarNombre(null); } // puede ser otro Discord: la llave de la PC se hace de nuevo
        void OlvidarLlave() { llave = null; registrado = DateTime.MinValue; Pase.Borrar(); GuardarNombre(null); try { File.Delete(Archivo); } catch (IOException) { } }

        // El nombre que la web dio a este Discord. Se recuerda para poder jugar aunque la web no responda
        string ArchivoNombre { get { return r.Dato("rincon-nombre.txt"); } }
        string NombreGuardado() { string n = llave == null ? "" : Rutas.Leer(ArchivoNombre); return Regex.IsMatch(n, "^[A-Za-z0-9_]{3,16}$") ? n : null; }
        void GuardarNombre(string n)
        {
            try { if (n == null) File.Delete(ArchivoNombre); else if (n != Rutas.Leer(ArchivoNombre)) Rutas.Escribir(ArchivoNombre, n); }
            catch (IOException ex) { r.Log("nombre del Rincón: " + ex.Message); } catch (UnauthorizedAccessException ex) { r.Log("nombre del Rincón: " + ex.Message); }
        }
        /// <summary>Ya confirmó en el navegador: el launcher vuelve al frente.</summary>
        public event Action Vinculado;

        class Fallo : Exception { public readonly string Codigo; public Fallo(string codigo, string texto) : base(texto) { Codigo = codigo; } }

        Dictionary<string, object> Pedir(string metodo, string ruta, object cuerpo, string conLlave, int ms = 20000)
        {
            var q = (HttpWebRequest)WebRequest.Create(Sitio + "/api/v1/" + ruta);
            q.Method = metodo; q.Timeout = q.ReadWriteTimeout = ms; Red.SinIPv6(q); q.UserAgent = "RinconLauncher"; q.AllowAutoRedirect = false; q.Accept = "application/json";
            if (conLlave != null) q.Headers["Authorization"] = "Bearer " + conLlave;
            bool enviado = false; // lo que no llegó a salir se puede repetir sin miedo
            try
            {
                if (cuerpo != null)
                {
                    byte[] b = Encoding.UTF8.GetBytes(js.Serialize(cuerpo)); q.ContentType = "application/json"; q.ContentLength = b.Length;
                    using (Stream s = q.GetRequestStream()) s.Write(b, 0, b.Length);
                }
                else if (metodo != "GET") q.ContentLength = 0;
                enviado = metodo != "GET";
                using (var a = (HttpWebResponse)q.GetResponse())
                {
                    if ((int)a.StatusCode >= 300) throw new Fallo("respuesta", "El Rincón no respondió bien. Prueba en un momento.");
                    return Leer(a) ?? new Dictionary<string, object>();
                }
            }
            catch (WebException ex)
            {
                var a = ex.Response as HttpWebResponse;
                if (a == null)
                {
                    r.Log("red: " + ruta + ": " + ex.Status);
                    if (Red.Evitar(ex, q.RequestUri.AbsoluteUri) && !enviado) return Pedir(metodo, ruta, cuerpo, conLlave, ms);
                    throw new Fallo("sinred", "No se pudo conectar. Revisa tu internet y vuelve a intentar.");
                }
                using (a)
                {
                    int n = (int)a.StatusCode; Dictionary<string, object> d = null; object e; try { d = Leer(a); } catch (Exception) { }
                    var x = d != null && d.TryGetValue("error", out e) ? e as Dictionary<string, object> : null; object c = null, t = null; if (x != null) { x.TryGetValue("code", out c); x.TryGetValue("message", out t); }
                    if (n == 401 && conLlave != null) { if (llave == conLlave) OlvidarLlave(); throw new Fallo("vincular", "Vincula otra vez tu Discord para seguir."); }
                    throw new Fallo(c as string ?? "http" + n, n == 429 ? "Van muchos intentos seguidos. Espera unos minutos." : n == 404 ? "Esto todavía no está disponible." : t as string ?? "El Rincón no respondió bien. Prueba en un momento.");
                }
            }
        }
        Dictionary<string, object> Leer(HttpWebResponse a)
        {
            using (var s = new StreamReader(a.GetResponseStream(), Encoding.UTF8)) { string t = s.ReadToEnd(); return t.Trim() == "" ? null : js.DeserializeObject(t) as Dictionary<string, object>; }
        }

        static string Texto(Dictionary<string, object> d, string k) { object v; return d != null && d.TryGetValue(k, out v) ? v as string : null; }

        /// <summary>La dirección de la página de cobro. Solo identificadores: nada de lo que mande la interfaz cambia de sitio ni de ruta.</summary>
        static string Consulta(Dictionary<string, object> d)
        {
            var q = new List<string>(); object v;
            if (d.TryGetValue("piezas", out v) && v is System.Collections.IEnumerable && !(v is string))
            {
                var ids = new List<string>();
                foreach (object o in (System.Collections.IEnumerable)v) { var s = o as string; if (s == null || !Regex.IsMatch(s, Id)) throw new Fallo("datos", "Esa pieza no existe."); ids.Add(s); }
                if (ids.Count > 0) q.Add("prendas=" + string.Join(",", ids));
            }
            foreach (string c in new[] { "conjunto", "para" })
            {
                var s = Texto(d, c); if (s == null) continue; if (!Regex.IsMatch(s, Id)) throw new Fallo("datos", "Esa compra no se puede abrir.");
                q.Add(c + "=" + Uri.EscapeDataString(s));
            }
            if (d.TryGetValue("comodin", out v) && Equals(v, true)) q.Add("comodin=1");
            if (q.Count == 0) throw new Fallo("datos", "Elige una pieza.");
            return string.Join("&", q);
        }

        /// <summary>Quién es en el Rincón. disponible = false mientras la web no tenga esa parte: entonces se juega como siempre.</summary>
        Dictionary<string, object> Identidad(string k, int ms = 20000)
        {
            var a = new Dictionary<string, object> { { "disponible", true } };
            try
            {
                var yo = Pedir("GET", "identidad/yo", null, k, ms);
                if (k == null) return a;
                object h; if (yo.TryGetValue("hora", out h)) Pase.Hora(Convert.ToInt64(h));
                a["yo"] = yo; if (llave == k) GuardarNombre(Texto(yo, "nombre"));
                ThreadPool.QueueUserWorkItem(_ => Insistir(k));
            }
            catch (Fallo f)
            {
                if (f.Codigo == "http404" || f.Codigo == "not_found") a["disponible"] = false;
                else if (k != null || f.Codigo == "sinred" || f.Codigo.StartsWith("http5")) throw; // sin llave, cualquier otro rechazo quiere decir que la ruta existe
            }
            return a;
        }

        /// <summary>
        /// Antes de abrir el juego: con qué nombre se juega. Devuelve null si se puede, o lo que falta: "entrar" (Discord), "nombre" o "sinred".
        /// Quien ya entró alguna vez no necesita la web. Con nombre null y sin faltar nada, la web todavía no tiene esta parte.
        /// </summary>
        public string Falta(out string nombre)
        {
            string k = llave; nombre = NombreGuardado();
            if (nombre == null)
                try
                {
                    if (Equals(Identidad(k, 8000)["disponible"], false)) return null;
                    if (k == null) return "entrar";
                    nombre = NombreGuardado(); if (nombre == null) return "nombre";
                }
                catch (Fallo f) { return f.Codigo == "vincular" ? "entrar" : "sinred"; }
            if (registrado == DateTime.MinValue) Registrar(k, true, 6000); // si no se puede, se juega igual: el server puede conocer ya esta PC
            return null;
        }

        // La PC se registra al abrir y cada pocas horas. Si la red falla se insiste, cada vez con más pausa
        DateTime registrado = DateTime.MinValue; readonly object registrando = new object(); int insistiendo;
        void Insistir(string k)
        {
            if (Interlocked.Exchange(ref insistiendo, 1) == 1) return;
            try { for (int espera = 30; llave == k && !Registrar(k, true, 20000); espera = Math.Min(espera * 2, 900)) for (int i = 0; i < espera && llave == k; i++) Thread.Sleep(1000); }
            finally { insistiendo = 0; }
            string otra = llave; if (otra != null && otra != k) Insistir(otra); // se vinculó de nuevo mientras esperaba
        }

        /// <summary>true: esta PC ya está registrada con ese Discord.</summary>
        bool Registrar(string k, bool otraVez, int ms)
        {
            if (!Monitor.TryEnter(registrando, ms)) return false;
            try
            {
                if (DateTime.UtcNow - registrado < TimeSpan.FromHours(3)) return true;
                Pedir("PUT", "identidad/equipo", new Dictionary<string, object> { { "publica", Pase.Publica() }, { "equipo", Environment.MachineName } }, k, ms);
                if (llave != k) { Pase.Borrar(); return false; }
                registrado = DateTime.UtcNow; Pase.Escribir(); return true;
            }
            catch (Fallo f)
            {
                r.Log("pase: " + f.Codigo);
                if (otraVez && f.Codigo == "other_key") { Pase.Borrar(); return Registrar(k, false, ms); }
                return false;
            }
            catch (Exception ex) { r.Log("pase: " + ex.GetType().Name); return false; }
            finally { Monitor.Exit(registrando); }
        }

        /// <summary>Lo que la interfaz puede pedir. Nada fuera de esta lista llega a la web.</summary>
        Dictionary<string, object> Hacer(string que, Dictionary<string, object> d)
        {
            string k = llave;
            // Con llave, a quien prueba con la venta cerrada le llega completa
            if (que == "tienda") try { return Pedir("GET", "cosmeticos/tienda", null, k); } catch (Fallo f) { if (k == null || f.Codigo != "vincular") throw; return Pedir("GET", "cosmeticos/tienda", null, null); }
            if (que == "identidad") return Identidad(k);
            if (k == null) throw new Fallo("vincular", "Vincula tu Discord para seguir.");
            if (que == "pagar") { abrir(Sitio + "/api/v1/pagos/comprar?" + Consulta(d)); return new Dictionary<string, object>(); }
            switch (que)
            {
                case "yo": return Pedir("GET", "cosmeticos/yo", null, k);
                case "destinatarios": return Pedir("GET", "cosmeticos/destinatarios", null, k);
                case "nombre": var y = Pedir("PUT", "identidad/nombre", new Dictionary<string, object> { { "nombre", Texto(d, "nombre") } }, k); if (llave == k) GuardarNombre(Texto(y, "nombre")); return y;
                case "skin": return Pedir("PUT", "cosmeticos/skin", d, k);
                case "puesto": return Pedir("PUT", "cosmeticos/puesto", d, k);
                case "comprar": return Pedir("POST", "cosmeticos/comprar", d, k);
                case "regalar": return Pedir("POST", "cosmeticos/regalos", d, k);
                case "equipo": return Pedir("POST", "cosmeticos/equipo", d, k);
                case "equipo-apagar": return Pedir("DELETE", "cosmeticos/equipo", null, k);
                case "abrir":
                    string id = Texto(d, "id"); if (id == null || !Regex.IsMatch(id, Id)) throw new Fallo("datos", "Ese regalo ya no está.");
                    return Pedir("POST", "cosmeticos/regalos/" + id + "/abrir", new Dictionary<string, object>(), k);
                case "desvincular":
                    // Primero deja de valer la llave de esta PC: si no, contaría entre las PC de ese Discord para siempre
                    string pc = Pase.Id(); if (pc != null) try { Pedir("DELETE", "identidad/equipos/" + pc, null, k); } catch (Fallo f) { if (f.Codigo == "sinred") throw; }
                    try { Pedir("DELETE", "launcher/vincular", null, k); } catch (Fallo f) { if (f.Codigo != "vincular") throw; }
                    OlvidarLlave(); return new Dictionary<string, object>();
            }
            throw new Fallo("datos", "Esta versión del launcher no sabe hacer eso.");
        }

        /// <summary>Atiende un pedido de la interfaz y responde con su mismo número. Se llama fuera del hilo de la ventana.</summary>
        public void Atender(string que, object n, Dictionary<string, object> datos)
        {
            var m = new Dictionary<string, object> { { "n", n } };
            try
            {
                if (que == "vincular") Vincular(m);
                else if (que == "cancelar") Interlocked.Increment(ref intento);
                else m["datos"] = Hacer(que, datos ?? new Dictionary<string, object>());
                m["ok"] = true;
            }
            catch (Fallo f) { m["ok"] = false; m["codigo"] = f.Codigo; m["texto"] = f.Message; r.Log("cosméticos: " + que + ": " + f.Codigo); }
            catch (Exception ex) { m["ok"] = false; m["codigo"] = "error"; m["texto"] = "No se pudo. Prueba en un momento."; r.Log("cosméticos: " + que + ": " + ex); }
            m["vinculado"] = llave != null; enviar(new Dictionary<string, object> { { "cos", m } });
        }

        void Vincular(Dictionary<string, object> m)
        {
            int yo = Interlocked.Increment(ref intento);
            var a = Pedir("POST", "launcher/vincular", new Dictionary<string, object> { { "equipo", Environment.MachineName } }, null);
            string codigo = Texto(a, "codigo"), secreto = Texto(a, "secreto"), url = Texto(a, "url"); Uri u;
            // La dirección la manda el server: solo se abre si es una página del propio sitio
            if (url != null && url.StartsWith("/") && !url.StartsWith("//")) url = Sitio + url;
            if (codigo == null || secreto == null || !Uri.TryCreate(url, UriKind.Absolute, out u) || u.GetLeftPart(UriPartial.Authority) != new Uri(Sitio).GetLeftPart(UriPartial.Authority)) throw new Fallo("respuesta", "El Rincón no respondió bien. Prueba en un momento.");
            // Sin navegador predeterminado no se abre nada: la interfaz también muestra el enlace
            m["datos"] = new Dictionary<string, object> { { "codigo", codigo }, { "url", u.AbsoluteUri } };
            try { abrir(u.AbsoluteUri); } catch (Exception ex) { r.Log("cosméticos: no se abrió el navegador: " + ex.Message); }
            ThreadPool.QueueUserWorkItem(_ => Esperar(yo, secreto));
        }

        /// <summary>Pregunta cada 3 s si ya confirmó en el navegador; el código vale 10 minutos.</summary>
        void Esperar(int yo, string secreto)
        {
            string fin = "vencido", nombre = null; DateTime tope = DateTime.UtcNow.AddMinutes(10);
            while (DateTime.UtcNow < tope)
            {
                Thread.Sleep(3000); if (yo != intento) return;
                try
                {
                    var a = Pedir("POST", "launcher/estado", new Dictionary<string, object> { { "secreto", secreto } }, null); string e = Texto(a, "estado");
                    if (e == "pendiente") continue;
                    if (e == "listo" && Texto(a, "token") != null)
                    {
                        object j; if (a.TryGetValue("jugador", out j)) nombre = Texto(j as Dictionary<string, object>, "nombre");
                        GuardarLlave(Texto(a, "token")); fin = "vinculado";
                    }
                    break;
                }
                catch (Fallo f) { if (f.Codigo != "sinred" && !f.Codigo.StartsWith("http5")) { r.Log("cosméticos: vincular: " + f.Codigo); break; } }
                catch (Exception ex) { r.Log("cosméticos: vincular: " + ex); fin = "error"; break; }
            }
            if (yo != intento) return;
            if (fin == "vinculado" && Vinculado != null) Vinculado();
            enviar(new Dictionary<string, object> { { "cos", new Dictionary<string, object> { { "evento", fin }, { "nombre", nombre }, { "vinculado", llave != null } } } });
        }
    }
}
