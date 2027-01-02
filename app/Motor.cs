using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;

namespace Rincon
{
    /// <summary>
    /// Lo que hace el launcher por detrás. El backend es el de siempre: Prism abre el juego y
    /// packwiz-sync.bat (con la lógica auto-actualizable) baja el pack. Esto lo orquesta, le pone
    /// progreso, y además aplica la versión de Minecraft y Fabric que pida el pack.
    /// </summary>
    class Motor
    {
        const string Repo = "https://raw.githubusercontent.com/samuelvelero/erdm-launcherpack/";
        const string Java = "https://api.adoptium.net/v3/binary/latest/25/ga/windows/x64/jre/hotspot/normal/eclipse";
        static readonly Dictionary<string, string> Ramas = new Dictionary<string, string> { { "esencial", "main" }, { "graficos-sofisticados", "sofisticado" } };

        readonly Rutas r;
        readonly Action<Dictionary<string, object>> enviar;
        readonly JavaScriptSerializer json = new JavaScriptSerializer { MaxJsonLength = 16 * 1024 * 1024 };
        readonly System.Threading.Timer vigia;
        readonly object candado = new object();
        bool ocupado, jugando, parado, abriendo; volatile bool preparando;
        DateTime abiertoEn;
        int vueltas;
        string servidor = "";
        string[] repartidos = new string[0];

        public event Action<bool> JuegoCambio;
        public event Action Reiniciar;
        public readonly string Canal;
        public string UltimoEstado { get; private set; }

        public Motor(Rutas rutas, Action<Dictionary<string, object>> alEnviar)
        {
            r = rutas; enviar = alEnviar;
            servidor = Rutas.Leer(r.Dato("servidor.txt")); // el de la última vez, por si hoy no se llega a GitHub
            Canal = Rutas.Leer(r.Dato("canal.txt")) == "pruebas" ? "pruebas" : "estable";
            vigia = new System.Threading.Timer(_ => Vigilar(), null, Timeout.Infinite, Timeout.Infinite);
        }

        /// <summary>Se cierra la ventana: la descarga se corta con cuidado, para no dejar procesos sueltos ni mods apartados.</summary>
        public void Parar()
        {
            parado = true; vigia.Dispose(); if (!ocupado) return;
            Cancelar(); for (int i = 0; i < 50 && ocupado; i++) Thread.Sleep(100);
        }

        // ---------------------------------------------------------------- mensajes
        static Dictionary<string, object> M(params object[] kv)
        {
            var d = new Dictionary<string, object>();
            for (int i = 0; i < kv.Length; i += 2) d[(string)kv[i]] = kv[i + 1];
            return d;
        }
        void Estado(string e, params object[] kv)
        {
            UltimoEstado = e; r.Log("estado: " + e + (kv.Length > 0 ? " " + json.Serialize(M(kv)) : ""));
            var d = M(kv); d["estado"] = e; enviar(d);
        }
        public void Aviso(string titulo, string texto, string tono) { enviar(M("aviso", M("titulo", titulo, "texto", texto, "icono", "info", "tono", tono))); }

        // ---------------------------------------------------------------- red
        static HttpWebRequest Pedir(string url, int ms)
        {
            var q = (HttpWebRequest)WebRequest.Create(url); q.UserAgent = "RinconLauncher"; q.AutomaticDecompression = DecompressionMethods.GZip; q.ReadWriteTimeout = 30000;
            q.Timeout = Red.Lenta ? 120000 : ms;
            Red.SinIPv6(q);
            return q;
        }
        static WebResponse Responder(string url, int ms)
        {
            var q = Pedir(url, ms);
            try { return q.GetResponse(); }
            catch (WebException ex)
            {
                if (!Red.Evitar(ex, url)) throw;
                return Pedir(url, ms).GetResponse();
            }
        }
        static byte[] Bajar(string url, int ms = 12000)
        {
            using (WebResponse a = Responder(url, ms)) using (Stream s = a.GetResponseStream())
            {
                var m = new MemoryStream(); s.CopyTo(m); return m.ToArray();
            }
        }
        static string Texto(byte[] b) { return Encoding.UTF8.GetString(b).TrimStart('\uFEFF'); }
        static string Sha(byte[] b) { using (var h = SHA256.Create()) return string.Concat(h.ComputeHash(b).Select(x => x.ToString("x2"))); }
        static void BajarArchivo(string url, string destino, Action<double> avance)
        {
            using (WebResponse a = Responder(url, 20000)) using (Stream s = a.GetResponseStream()) using (FileStream f = File.Create(destino))
            {
                var b = new byte[81920]; long n = 0, t = a.ContentLength; int k; var reloj = Stopwatch.StartNew();
                while ((k = s.Read(b, 0, b.Length)) > 0) { f.Write(b, 0, k); n += k; if (t > 0 && reloj.ElapsedMilliseconds > 150) { avance((double)n / t); reloj.Restart(); } }
                if (t > 0 && n != t) throw new IOException("descarga incompleta");
            }
        }

        string RamaLauncher { get { return Repo + (Canal == "pruebas" ? "launcher-pruebas" : "launcher") + "/"; } }
        string RamaPack(string perfil) { return Repo + Ramas[perfil] + (Canal == "pruebas" ? "-pruebas" : ""); }
        string Perfil { get { string p = Rutas.Leer(r.Mc("erdm-perfil.txt")); return Ramas.ContainsKey(p) ? p : null; } }

        // ---------------------------------------------------------------- interfaz (se actualiza sola)
        /// <summary>Carpeta de la interfaz: la última descargada y verificada, o la que trae el .exe.</summary>
        public string CarpetaInterfaz()
        {
            string mia = Assembly.GetExecutingAssembly().GetName().Version.ToString(3);
            string[] g = Rutas.Leer(r.Dato("interfaz.txt")).Split('|'); // "<versión de interfaz>|<versión del .exe que la bajó>"
            if (g.Length == 2 && g[1] == mia && File.Exists(Path.Combine(r.Dato("ui-" + g[0]), "index.html"))) return r.Dato("ui-" + g[0]);
            string dir = r.Dato("ui-base"); Directory.CreateDirectory(dir);
            foreach (string n in Assembly.GetExecutingAssembly().GetManifestResourceNames().Where(x => x.StartsWith("ui/")))
                File.WriteAllBytes(Path.Combine(dir, n.Substring(3)), Programa.Recurso(n));
            return dir;
        }

        /// <summary>Este .exe es más nuevo que lo anunciado (recién instalado): su interfaz propia es la buena, no la publicada.</summary>
        static bool Adelantado(Dictionary<string, object> l)
        {
            object a; Version v, mia = Assembly.GetExecutingAssembly().GetName().Version;
            return l.TryGetValue("app", out a) && Version.TryParse(((Dictionary<string, object>)a)["version"] as string, out v) && v < new Version(mia.Major, mia.Minor, mia.Build);
        }

        /// <summary>Devuelve true si hay interfaz nueva que mostrar.</summary>
        bool ActualizarInterfaz(Dictionary<string, object> ui)
        {
            string v = Convert.ToString(ui["version"], CultureInfo.InvariantCulture), mia = Assembly.GetExecutingAssembly().GetName().Version.ToString(3);
            if (!Regex.IsMatch(v, "^[0-9]+$") || Rutas.Leer(r.Dato("interfaz.txt")) == v + "|" + mia) return false;
            string dir = r.Dato("ui-" + v); Directory.CreateDirectory(dir);
            foreach (var a in (Dictionary<string, object>)ui["archivos"])
            {
                if (!Regex.IsMatch(a.Key, @"^[\w-]+\.\w+$")) throw new InvalidDataException("nombre raro: " + a.Key);
                byte[] b = Bajar(RamaLauncher + "ui/" + a.Key);
                if (Sha(b) != (string)a.Value) throw new InvalidDataException(a.Key + " no coincide con su huella");
                File.WriteAllBytes(Path.Combine(dir, a.Key), b);
            }
            Rutas.Escribir(r.Dato("interfaz.txt"), v + "|" + mia);
            r.Log("interfaz " + v + " lista"); return true;
        }

        /// <summary>Cambia el propio .exe si hay uno más nuevo. Devuelve true si toca reiniciar.</summary>
        bool ActualizarApp(Dictionary<string, object> app)
        {
            var nueva = new Version((string)app["version"]); Version mia = Assembly.GetExecutingAssembly().GetName().Version;
            if (nueva <= new Version(mia.Major, mia.Minor, mia.Build)) return false;
            string yo = Assembly.GetExecutingAssembly().Location, url = (string)app["url"];
            if (!url.StartsWith("https://github.com/samuelvelero/erdm-launcherpack/")) throw new InvalidDataException("origen no permitido");
            // "<versión>|<día>": Windows no la dejó abrir o no arrancó. Se vuelve a intentar al día siguiente
            string rechazo = nueva + "|" + DateTime.Now.ToString("yyyy-MM-dd");
            if (Rutas.Leer(r.Dato("app-rechazada.txt")) == rechazo) return false;
            byte[] b = Bajar(url, 60000);
            if (Sha(b) != (string)app["sha256"]) throw new InvalidDataException("el launcher nuevo no coincide con su huella");
            string vieja = yo + ".anterior", prueba = Path.Combine(Path.GetDirectoryName(yo), "Rincon-nuevo.exe");
            // Se abre una vez antes de cambiarla: si el antivirus la frena o está rota, el jugador sigue con la que ya tiene
            try
            {
                // Un archivo cortado o que no es un programa no se llega a abrir: Windows le mostraría un aviso al jugador
                if (!Programas.EsValido(b)) throw new InvalidDataException("no es un programa de Windows completo");
                File.WriteAllBytes(prueba, b);
                Version trae; string dice = System.Diagnostics.FileVersionInfo.GetVersionInfo(prueba).FileVersion;
                if (!Version.TryParse(dice, out trae) || new Version(trae.Major, trae.Minor, Math.Max(0, trae.Build)) != nueva) throw new InvalidDataException("dice ser la versión " + dice);
                using (Process p = Programas.AbrirSinAvisos(prueba, "--probar"))
                    if (!p.WaitForExit(20000)) { p.Kill(); throw new IOException("no respondió"); } else if (p.ExitCode != 0) throw new IOException("salió con " + p.ExitCode);
                if (Sha(File.ReadAllBytes(prueba)) != (string)app["sha256"]) throw new IOException("cambió en el disco");
            }
            catch (Exception ex)
            {
                r.Log("launcher " + nueva + " no se puede abrir aquí, sigue el de ahora: " + ex.Message);
                Rutas.Escribir(r.Dato("app-rechazada.txt"), rechazo); try { File.Delete(prueba); } catch (Exception) { }
                return false;
            }
            foreach (string x in Directory.GetFiles(Path.GetDirectoryName(yo), "Rincon.exe.viejo-*")) try { File.Delete(x); } catch (Exception) { }
            Quitar(vieja);
            File.Move(yo, vieja);
            try { File.Move(prueba, yo); } catch { File.Move(vieja, yo); throw; }
            r.Log("launcher " + nueva + " instalado");
            return true;
        }

        /// <summary>La app puede llevar días abierta con ese mismo .exe: Windows no deja borrarlo, pero sí cambiarle el nombre.</summary>
        static void Quitar(string exe)
        {
            if (!File.Exists(exe)) return;
            try { File.Delete(exe); } catch (Exception) { File.Move(exe, Path.Combine(Path.GetDirectoryName(exe), "Rincon.exe.viejo-" + DateTime.Now.Ticks)); }
        }

        /// <summary>El launcher nuevo no arrancó: vuelve el anterior y hoy no se insiste con esa versión.</summary>
        public void VolverAtras(string yo)
        {
            string mala = System.Diagnostics.FileVersionInfo.GetVersionInfo(yo).ProductVersion ?? ""; Version v;
            if (Version.TryParse(Regex.Match(mala, @"^\d+\.\d+\.\d+").Value, out v)) Rutas.Escribir(r.Dato("app-rechazada.txt"), v + "|" + DateTime.Now.ToString("yyyy-MM-dd"));
            Quitar(yo); File.Copy(yo + ".anterior", yo);
            r.Log("el launcher " + mala + " no arrancó: vuelve el anterior");
        }

        // ---------------------------------------------------------------- arranque y revisión
        public void InterfazLista()
        {
            EnviarAjustes();
            EnviarCuentas();
            vueltas = 0; vecinos = new HashSet<string>(); vigia.Change(0, 2500);
            // Tras recargarse con una interfaz nueva, lo que el jugador pausó sigue en pausa
            if (pausada) { if (novedades != null) enviar(M("novedades", novedades)); Estado("pausada"); } else Revisar(false);
        }
        object novedades;
        void EnviarAjustes() { enviar(M("version", Perfil ?? "esencial", "ajustes", M("memoria", Memoria, "memoriaMax", MemoriaMax(), "memoriaIdeal", MemoriaIdeal(Ram()), "cerrar", CerrarAlJugar, "companera", Companera.Nombre, "tienda", true, "galeria", true, "pruebas", Canal == "pruebas", "app", Assembly.GetExecutingAssembly().GetName().Version.ToString(3) + (Canal == "pruebas" ? " (pruebas)" : "")))); }

        public void Revisar(bool forzar)
        {
            lock (candado) { if (ocupado || jugando) return; ocupado = true; }
            cancelar = pausada = sinRed = false;
            Task.Run(() =>
            {
                try { HacerRevision(forzar); }
                catch (Cancelado) { r.Log("actualización cancelada"); pausada = true; Estado("pausada"); }
                catch (Exception ex)
                {
                    if (cancelar) { pausada = true; Estado("pausada"); } // el corte también puede llegar como un fallo de red o de disco
                    else { r.Log("ERROR " + ex); sinRed = ex is SinRed; Estado("error", "error", Explicar(ex)); }
                }
                finally { ocupado = false; revisado = DateTime.UtcNow; }
                if (recargar && !jugando && !abriendo) { recargar = false; if (InterfazNueva != null) InterfazNueva(); }
            });
        }
        public event Action InterfazNueva;
        volatile bool recargar; DateTime revisado = DateTime.UtcNow;

        public static string Explicar(Exception ex)
        {
            if (ex is Explicado) return ex.Message;
            if (ex is WebException) return "Se cortó la conexión. Lo que ya bajó se conserva.";
            if (ex is UnauthorizedAccessException) return "Windows no deja cambiar ese archivo. Puede estar en solo lectura o frenarlo el antivirus.";
            if (ex is IOException) return "Windows no dejó escribir un archivo. Revisa el espacio libre.";
            return "Algo falló. Copia el resumen y pide ayuda en Discord.";
        }
        class Explicado : Exception { public Explicado(string m) : base(m) { } }
        /// <summary>Falló por no haber red: se vuelve a probar sin que nadie toque nada.</summary>
        class SinRed : Explicado { public SinRed(string m) : base(m) { } }
        class Cancelado : Exception { }

        // ---------------------------------------------------------------- cancelar y volver a probar
        volatile bool cancelar, pausada, sinRed; Process sync; int probando;
        public void Cancelar()
        {
            cancelar = true; Process p = sync; if (p == null) return;
            try { using (Process k = Process.Start(new ProcessStartInfo("taskkill", "/t /f /pid " + p.Id) { UseShellExecute = false, CreateNoWindow = true })) k.WaitForExit(5000); } catch (Exception ex) { r.Log("cancelar: " + ex.Message); }
        }

        /// <summary>Sin red, pregunta cada poco en silencio y solo revisa cuando ya se llega: así el botón Jugar no parpadea.</summary>
        void ProbarRed()
        {
            if (!sinRed || ocupado || Interlocked.Exchange(ref probando, 1) == 1) return;
            Task.Run(() =>
            {
                try { Bajar(RamaPack(Perfil ?? "esencial") + "/pack.toml", 6000); if (sinRed) { r.Log("volvió la conexión"); Revisar(false); } }
                catch (Exception) { Thread.Sleep(20000); }
                finally { probando = 0; }
            });
        }

        const string SinGitHub = "Hay internet, pero no se llega a los archivos del Rincón. Si usas VPN, apágala.";

        void HayEspacio()
        {
            long libre; try { libre = new DriveInfo(Path.GetPathRoot(r.Raiz)).AvailableFreeSpace >> 20; } catch (Exception) { return; }
            long pide = File.Exists(r.Dato("aplicado.txt")) ? 500 : 2500;
            if (libre < pide) throw new Explicado("Quedan " + libre + " MB libres en el disco y hacen falta " + (pide < 1000 ? pide + " MB" : "2,5 GB") + ". Libera espacio y reintenta.");
        }

        void HacerRevision(bool forzar)
        {
            Estado("comprobando");
            // 1) El propio launcher y las novedades. Si esto falla, se sigue: no impide jugar.
            try
            {
                var l = json.Deserialize<Dictionary<string, object>>(Texto(Bajar(RamaLauncher + "launcher.json")));
                object o;
                if (l.TryGetValue("servidor", out o)) { servidor = (string)o; Rutas.Escribir(r.Dato("servidor.txt"), servidor); }
                if (l.TryGetValue("repartidos", out o)) { repartidos = ((System.Collections.IEnumerable)o).Cast<string>().ToArray(); Rutas.Escribir(r.Dato("repartidos.txt"), string.Join("\n", repartidos)); }
                if (l.TryGetValue("novedades", out o)) enviar(M("novedades", novedades = o));
                if (l.TryGetValue("app", out o) && ActualizarApp((Dictionary<string, object>)o)) { if (Reiniciar != null) Reiniciar(); return; }
                if (l.TryGetValue("ui", out o) && !Adelantado(l)) recargar = ActualizarInterfaz((Dictionary<string, object>)o);
            }
            catch (Exception ex) { r.Log("launcher.json: " + ex.Message); }
            if (Red.Lenta) r.Log("red lenta: descargando sin IPv6");

            if (repartidos.Length == 0) repartidos = Rutas.Leer(r.Dato("repartidos.txt")).Split(new[] { '\n' }, StringSplitOptions.RemoveEmptyEntries);
            var suyos = new ModsPropios(r.Minecraft, r.Datos, repartidos, r.Log);

            // 2) El pack
            string perfil = Perfil;
            if (perfil == null) { enviar(M("pedirVersion", true)); return; }
            string pack, logica = "";
            try { pack = Texto(Bajar(RamaPack(perfil) + "/pack.toml")); }
            catch (WebException ex)
            {
                r.Log("pack.toml: " + ex.Message);
                if (Directory.Exists(r.Mc("mods")) && File.Exists(r.Dato("aplicado.txt"))) { sinRed = true; Estado("sinred", "error", Red.HayInternet() ? SinGitHub : null); return; }
                throw new SinRed(Red.HayInternet() ? SinGitHub : "Hace falta internet para la primera instalación. Sigo probando.");
            }
            try { logica = Sha(Bajar(Repo + "logica/logica.json")); } catch (WebException) { }

            string mc = Valor(pack, "minecraft"), fabric = Valor(pack, "fabric");
            string clave = Canal + "|" + perfil + "|" + Sha(Encoding.UTF8.GetBytes(pack)) + "|" + logica;
            enviar(M("minecraft", mc, "fecha", Valor(pack, "version")));
            bool falta = forzar || Rutas.Leer(r.Dato("aplicado.txt")) != clave || !File.Exists(r.Mc("packwiz.json")) || !Directory.Exists(r.Mc("mods")) || File.Exists(r.Mc("erdm-reset-config.flag")) || suyos.HayApartados;
            if (!JuegoAbierto())
            {
                // Sin los archivos rotos, packwiz los vuelve a bajar
                List<string> malos = Salud.Danados(r.Minecraft, suyos.Manifiesto(), reparar); reparar = false;
                if (malos.Count > 0)
                {
                    r.Log("mods que faltan o están dañados: " + string.Join(", ", malos.Select(Path.GetFileName))); reparados = malos.Count; falta = true;
                    if (!Mios("prismlauncher").Any()) foreach (string f in malos) if (File.Exists(f)) File.Delete(f);
                }
            }
            if (falta)
            {
                if (JuegoAbierto()) { jugando = true; Estado("jugando"); return; }
                if (Mios("prismlauncher").Any()) throw new Explicado("Cierra la ventana de Prism para poder actualizar.");
                Estado("actualizando", "progreso", 0, "hechos", 0, "total", 0, "archivo", "Preparando");
                HayEspacio();
                AsegurarJava();
                AplicarVersiones(mc, fabric);
                // La lógica del pack borra mods/ al cambiar de Esencial a Gráficos Sofisticados (o al revés)
                if (Rutas.Leer(r.Mc("erdm-pack-aplicado.txt")) != perfil) suyos.Apartar();
                try { Sincronizar(perfil); } finally { suyos.Devolver(); }
                Rutas.Escribir(r.Dato("aplicado.txt"), clave);
                List<string> siguen = Salud.Danados(r.Minecraft, suyos.Manifiesto(), false);
                if (siguen.Count > 0)
                {
                    r.Log("siguen faltando: " + string.Join(", ", siguen.Select(Path.GetFileName)));
                    // No se le impide jugar: puede que el mod no haga falta para abrir
                    enviar(M("caida", M("titulo", "Algo está borrando mods", "texto", "Se volvió a bajar " + Path.GetFileName(siguen[0]) + (siguen.Count > 1 ? " y " + (siguen.Count - 1) + " más" : "") + ", pero desapareció. Suele ser el antivirus: mira su historial. Minecraft podría no abrir.", "ayuda", "")));
                }
                else if (reparados > 0) Aviso("Juego reparado", reparados == 1 ? "Se volvió a bajar 1 mod." : "Se volvieron a bajar " + reparados + " mods.", "success");
                else if (avisarSano) Aviso("Todo en orden", "No encontramos mods dañados.", "success");
            }
            reparados = 0; avisarSano = false;
            if (!JuegoAbierto())
            {
                List<string> avisos = suyos.Revisar(mc, BuscarMod);
                if (avisos.Count > 0) Aviso("Tus mods", string.Join(". ", avisos) + ".", "info");
            }
            Estado("listo", "progreso", 1);
        }

        bool reparar, avisarSano; int reparados;
        /// <summary>Busca en Modrinth la versión de un mod del jugador para otro Minecraft, a partir de la huella de su archivo.</summary>
        KeyValuePair<string, byte[]>? BuscarMod(string sha512, string mc)
        {
            var q = (HttpWebRequest)WebRequest.Create("https://api.modrinth.com/v2/version_file/" + sha512 + "/update?algorithm=sha512");
            q.Method = "POST"; q.ContentType = "application/json"; q.UserAgent = "RinconLauncher"; q.Timeout = 12000;
            byte[] c = Encoding.UTF8.GetBytes(json.Serialize(M("loaders", new[] { "fabric" }, "game_versions", new[] { mc })));
            using (Stream s = q.GetRequestStream()) s.Write(c, 0, c.Length);
            string t;
            try { using (WebResponse a = q.GetResponse()) using (var l = new StreamReader(a.GetResponseStream(), Encoding.UTF8)) t = l.ReadToEnd(); }
            catch (WebException ex) { var h = ex.Response as HttpWebResponse; if (h != null && h.StatusCode == HttpStatusCode.NotFound) return null; throw; }
            var archivos = ((System.Collections.IEnumerable)json.Deserialize<Dictionary<string, object>>(t)["files"]).Cast<Dictionary<string, object>>().ToList();
            Dictionary<string, object> f = archivos.FirstOrDefault(x => Equals(x["primary"], true)) ?? archivos[0];
            string nombre = Path.GetFileName((string)f["filename"]), url = (string)f["url"];
            if (!nombre.EndsWith(".jar") || !url.StartsWith("https://cdn.modrinth.com/")) return null;
            byte[] b = Bajar(url, 60000);
            using (var h = SHA512.Create())
                if (string.Concat(h.ComputeHash(b).Select(x => x.ToString("x2"))) != (string)((Dictionary<string, object>)f["hashes"])["sha512"]) throw new InvalidDataException(nombre + " no coincide con su huella");
            return new KeyValuePair<string, byte[]>(nombre, b);
        }

        /// <summary>Lee clave = "valor" de un pack.toml.</summary>
        static string Valor(string toml, string clave) { Match m = Regex.Match(toml, "(?m)^" + clave + "\\s*=\\s*[\"']([^\"']+)[\"']"); return m.Success ? m.Groups[1].Value : null; }

        void AsegurarJava()
        {
            string dir = Path.Combine(r.Raiz, "java");
            if (Directory.Exists(dir) && Directory.GetDirectories(dir).Any(d => File.Exists(Path.Combine(d, "bin", "java.exe")))) return;
            Directory.CreateDirectory(dir);
            string zip = r.Dato("java.zip"), tmp = r.Dato("java-tmp");
            enviar(M("archivo", "Bajando Java, solo esta vez"));
            BajarArchivo(Java, zip, p => { if (cancelar) throw new Cancelado(); enviar(M("progreso", p * .25)); });
            if (Directory.Exists(tmp)) Directory.Delete(tmp, true);
            ZipFile.ExtractToDirectory(zip, tmp);
            Directory.Move(Directory.GetDirectories(tmp)[0], Path.Combine(dir, "jre-25"));
            Directory.Delete(tmp, true); File.Delete(zip);
        }

        /// <summary>
        /// Pone en la instancia la versión de Minecraft y Fabric que pide el pack. Antes esto exigía un
        /// instalador nuevo. LWJGL e Intermediary se quitan: Prism vuelve a elegir los que tocan.
        /// </summary>
        void AplicarVersiones(string mc, string fabric)
        {
            if (mc == null || fabric == null) throw new Explicado("El pack no dice qué versión de Minecraft usa.");
            string f = Path.Combine(r.DirInstancia, "mmc-pack.json");
            string nuevo = PackDePrism(File.Exists(f) ? File.ReadAllText(f) : null, mc, fabric);
            if (nuevo == null) return;
            if (File.Exists(f)) File.Copy(f, f + ".anterior", true);
            Rutas.Escribir(f, nuevo);
            r.Log("versiones: Minecraft " + mc + ", Fabric " + fabric);
        }

        public static string PackDePrism(string actual, string mc, string fabric)
        {
            var js = new JavaScriptSerializer();
            var viejos = new List<Dictionary<string, object>>();
            if (actual != null)
                foreach (object o in (System.Collections.IEnumerable)js.Deserialize<Dictionary<string, object>>(actual)["components"]) viejos.Add((Dictionary<string, object>)o);
            Func<string, string> version = uid => viejos.Where(c => (string)c["uid"] == uid).Select(c => c.ContainsKey("version") ? c["version"] as string : null).FirstOrDefault();
            if (version("net.minecraft") == mc && version("net.fabricmc.fabric-loader") == fabric) return null;
            var nuevos = new List<object> { M("uid", "net.minecraft", "version", mc, "important", true), M("uid", "net.fabricmc.fabric-loader", "version", fabric) };
            string[] fuera = { "net.minecraft", "net.fabricmc.fabric-loader", "net.fabricmc.intermediary", "org.lwjgl3", "org.lwjgl" };
            nuevos.AddRange(viejos.Where(c => !fuera.Contains((string)c["uid"])));
            return js.Serialize(M("components", nuevos, "formatVersion", 1));
        }

        void Sincronizar(string perfil)
        {
            ParcharBat();
            // Si el launcher se cerró de golpe, su descarga pudo quedar andando: dos a la vez se pisan
            foreach (Process viejo in Mios("java")) using (viejo) try { viejo.Kill(); viejo.WaitForExit(5000); r.Log("había otra descarga a medias, se corta"); } catch (Exception) { }
            if (cancelar) throw new Cancelado();
            var p = new Process
            {
                StartInfo = new ProcessStartInfo("cmd.exe", "/s /c \"\"" + r.Mc("packwiz-sync.bat") + "\"\"")
                { WorkingDirectory = r.Minecraft, UseShellExecute = false, CreateNoWindow = true, RedirectStandardOutput = true, RedirectStandardError = true, StandardOutputEncoding = Encoding.UTF8, StandardErrorEncoding = Encoding.UTF8 }
            };
            Entorno(p.StartInfo, false);
            // Sin ventana de Java: packwiz cuenta su avance por consola como "(3/166) Downloaded X"
            p.StartInfo.EnvironmentVariables["JAVA_TOOL_OPTIONS"] = "-Djava.awt.headless=true -Dfile.encoding=UTF-8 -Dstdout.encoding=UTF-8";
            string fallo = null; double baseP = .02; DateTime ultima = DateTime.UtcNow; var reloj = Stopwatch.StartNew();
            DataReceivedEventHandler leer = (s, e) =>
            {
                if (string.IsNullOrWhiteSpace(e.Data)) return;
                ultima = DateTime.UtcNow;
                r.Log("  " + e.Data);
                Match m = Regex.Match(e.Data, @"^\((\d+)/(\d+)\) (.*)$"); if (!m.Success) return;
                int n = int.Parse(m.Groups[1].Value), t = int.Parse(m.Groups[2].Value);
                Match f = Regex.Match(m.Groups[3].Value, "^Failed to download (.+?):"); if (f.Success && fallo == null) fallo = f.Groups[1].Value;
                double s1 = reloj.Elapsed.TotalSeconds;
                if (t > 1) enviar(M("hechos", n, "total", t, "progreso", baseP + (1 - baseP) * n / t, "queda", n >= 8 && s1 > 4 ? (int)(s1 * (t - n) / n) : -1));
            };
            p.OutputDataReceived += leer; p.ErrorDataReceived += leer;
            p.Start(); sync = p; if (cancelar) Cancelar(); p.BeginOutputReadLine(); p.BeginErrorReadLine();
            // Sin noticias durante 10 minutos = colgado
            while (!p.WaitForExit(5000))
                if (DateTime.UtcNow - ultima > TimeSpan.FromMinutes(10))
                {
                    sync = null; r.Log("sincronización colgada, se corta");
                    using (Process k = Process.Start(new ProcessStartInfo("taskkill", "/t /f /pid " + p.Id) { UseShellExecute = false, CreateNoWindow = true })) k.WaitForExit(10000);
                    throw new Explicado("La descarga se quedó sin respuesta. Lo que ya bajó se conserva.");
                }
            p.WaitForExit(); int codigo = p.ExitCode; sync = null; p.Dispose();
            if (cancelar) throw new Cancelado();
            if (codigo != 0) throw new Explicado(fallo != null ? "Se cortó la descarga de " + fallo + ". Lo que ya bajó se conserva." : "No se pudo bajar el pack. Revisa tu internet.");
        }

        void Entorno(ProcessStartInfo i, bool yaSincronizado)
        {
            if (Canal == "pruebas") foreach (var x in new[] { new[] { "ERDM_URL_ESENCIAL", "esencial" }, new[] { "ERDM_URL_SOFISTICADO", "graficos-sofisticados" } }) i.EnvironmentVariables[x[0]] = RamaPack(x[1]);
            if (yaSincronizado) i.EnvironmentVariables["ERDM_SYNC_HECHO"] = "1";
        }

        /// <summary>El .bat que Prism llama antes del juego: si el launcher ya sincronizó, no lo repite (y así se puede jugar sin internet).</summary>
        void ParcharBat()
        {
            string f = r.Mc("packwiz-sync.bat");
            if (!File.Exists(f)) throw new Explicado("Falta una pieza del launcher. Vuelve a instalarlo.");
            var enc = Encoding.GetEncoding(28591); string t = File.ReadAllText(f, enc);
            if (t.Contains("ERDM_SYNC_HECHO")) return;
            int i = t.IndexOf("setlocal", StringComparison.OrdinalIgnoreCase); if (i < 0) return;
            i += "setlocal".Length;
            Rutas.Escribir(f, enc.GetBytes(t.Substring(0, i) + "\r\nif \"%ERDM_SYNC_HECHO%\"==\"1\" exit /b 0" + t.Substring(i)));
        }

        // ---------------------------------------------------------------- jugar
        public Pase Pase;
        DateTime paseEscrito;
        void EscribirPase()
        {
            try { if (Pase != null && Pase.Escribir()) paseEscrito = DateTime.UtcNow; }
            catch (Exception ex) { r.Log("pase: " + ex.GetType().Name); }
        }

        public Cosmeticos Rincon;
        volatile string rinconEnEspera;
        /// <summary>Deja puesta la cuenta con el nombre que dice el Rincón, con sus mayúsculas exactas. Devuelve null, o lo que hay que cerrar antes.</summary>
        string PonerDelRincon(string nombre)
        {
            lock (cuentasCandado)
            {
                var l = Cuentas.Lista(); var activa = l.FirstOrDefault(x => (bool)x["activa"]) ?? (l.Count == 1 ? l[0] : null);
                if (activa != null && (string)activa["nombre"] == nombre) return null; // también si es la de Microsoft
                string cierra = Impide(); if (cierra != null) return cierra; // al cerrarse reescribe las cuentas y se perdería
                var ya = l.FirstOrDefault(x => (string)x["nombre"] == nombre);
                if (ya != null) Cuentas.Elegir((string)ya["id"]);
                else
                {
                    // Mismo nombre con otras mayúsculas: el server lo trata como otro jugador
                    foreach (var x in l) if (!(bool)x["microsoft"] && string.Equals((string)x["nombre"], nombre, StringComparison.OrdinalIgnoreCase)) Cuentas.Quitar((string)x["id"]);
                    string err = Cuentas.Agregar(nombre); if (err != null) throw new Explicado(err);
                    r.Log("cuenta del Rincón agregada");
                }
                EnviarCuentas(); return null;
            }
        }

        public void CuentaDelRincon(string nombre)
        {
            if (nombre == null || !Regex.IsMatch(nombre, "^[A-Za-z0-9_]{3,16}$")) return;
            // Con Prism o el juego abiertos espera, y lo pone Vigilar al cerrarse
            try { rinconEnEspera = PonerDelRincon(nombre) == null ? null : nombre; }
            catch (Exception ex) { rinconEnEspera = null; r.Log("cuenta del Rincón: " + ex.Message); }
        }

        /// <summary>Al cerrar la sesión de Discord. Si no se puede ahora no pasa nada: sin Discord no se juega con ella.</summary>
        public void QuitarDelRincon(string nombre)
        {
            rinconEnEspera = null;
            lock (cuentasCandado) try
            {
                if (Impide() == null) foreach (var x in Cuentas.Lista()) if (!(bool)x["microsoft"] && (string)x["nombre"] == nombre) Cuentas.Quitar((string)x["id"]);
            }
            catch (Exception ex) { r.Log("cuenta del Rincón: " + ex.Message); }
            EnviarCuentas();
        }

        /// <summary>La cuenta con la que se abre el juego. false: ya se le explicó al jugador qué falta.</summary>
        bool Preparar(string modo, out string cuenta)
        {
            string nombre = null, falta = Rincon == null ? null : Rincon.Falta(out nombre); cuenta = nombre;
            // Sin llegar a la web se puede abrir Minecraft, pero no entrar al server
            if (falta != null && !(falta == "sinred" && modo == "sin-cuenta")) { enviar(M("puerta", falta)); return false; }
            for (bool otra = true; ; otra = false)
                try
                {
                    if (nombre != null)
                    {
                        string cierra = PonerDelRincon(nombre); if (cierra == null) return true;
                        Aviso("Cierra " + cierra, "Hace falta para que entres como " + nombre + ". Después pulsa Jugar otra vez.", "danger"); return false;
                    }
                    var l = Cuentas.Lista(); var activa = l.FirstOrDefault(x => (bool)x["activa"]) ?? (l.Count == 1 ? l[0] : null);
                    if (activa == null) { EnviarCuentas(); enviar(M("pedirCuenta", true)); return false; }
                    cuenta = (string)activa["nombre"]; return true;
                }
                catch (IOException ex) { r.Log("cuentas: " + ex.Message); return true; } // en uso: que decida Prism
                catch (Explicado ex) { Aviso("No se pudo poner tu cuenta", ex.Message, "danger"); return false; }
                catch (Exception ex)
                {
                    // El archivo de cuentas está roto. Se aparta (no se borra) para que Prism empiece uno limpio
                    r.Log("cuentas dañadas: " + ex.GetType().Name); bool limpio = false;
                    if (!Mios("prismlauncher").Any()) try { string f = Path.Combine(r.Raiz, "accounts.json"), g = f + ".danado"; if (File.Exists(g)) File.Delete(g); File.Move(f, g); limpio = true; } catch (Exception e) { r.Log("cuentas: " + e.Message); }
                    if (limpio && nombre != null && otra) continue; // con Discord se sabe quién es: la cuenta se hace de nuevo sola
                    EnviarCuentas(); enviar(M("caida", M("titulo", "Entra otra vez con tu cuenta", "texto", "El archivo que guardaba tu cuenta se dañó. Tus mundos y tu progreso en el server siguen igual.", "ayuda", "cuenta"))); return false;
                }
        }

        /// <summary>modo: null, "sin-server" (está apagado) o "sin-cuenta" (no se pudo comprobar el Discord: solo abre Minecraft).</summary>
        public void Jugar(string modo)
        {
            bool alServer = modo == null; string antes = UltimoEstado;
            lock (candado) { if (ocupado || jugando || abriendo) return; abriendo = preparando = true; }
            Estado("abriendo");
            Task.Run(() =>
            {
                try
                {
                    string cuenta; if (!Preparar(modo, out cuenta)) { abriendo = false; Estado(antes == "sinred" ? antes : "listo", "progreso", 1); return; }
                    if (Memoria > MemoriaMax() && !Mios("prismlauncher").Any()) { r.Log("memoria: " + Memoria + " GB no caben, queda en " + MemoriaMax()); PonerMemoria(MemoriaMax()); }
                    ParcharBat();
                    EscribirPase();
                    try { SinVentanasDeError(); } catch (Exception ex) { r.Log("consola de Prism: " + ex.Message); }
                    try { SinParticulasBlancas(); } catch (Exception ex) { r.Log("partículas: " + ex.Message); }
                    try { Cuidar(); } catch (Exception ex) { r.Log("ajustes por seguridad: " + ex.Message); }
                    try { if (new Opciones(r.Minecraft).Obligatorios()) r.Log("ItemSwapper Default Pack activado"); } catch (Exception ex) { r.Log("packs obligatorios: " + ex.Message); }
                    string mas = cuenta != null && Regex.IsMatch(cuenta, "^\\w+$") ? " --profile " + cuenta : "";
                    if (alServer && EntrarDirecto && Regex.IsMatch(servidor, @"^[\w.-]+(:\d+)?$")) mas += " --server " + servidor;
                    var i = new ProcessStartInfo(r.Prism, "--launch \"" + Rutas.Instancia + "\"" + mas) { WorkingDirectory = r.Raiz, UseShellExecute = false };
                    Entorno(i, true);
                    abiertoEn = DateTime.UtcNow; lento = false; Process.Start(i);
                }
                catch (Exception ex) { abriendo = false; r.Log("ERROR " + ex); Estado("error", "error", "No se pudo abrir Prism. Vuelve a instalar el launcher."); }
                finally { preparando = false; }
            });
        }

        /// <summary>
        /// Si el juego se cae, el que lo explica es el launcher: Prism (o PollyMC) no abre su consola. Solo con Prism cerrado,
        /// porque al cerrarse vuelve a escribir su configuración.
        /// </summary>
        void SinVentanasDeError()
        {
            if (Mios("prismlauncher").Any() || !File.Exists(Cfg)) return;
            string antes = File.ReadAllText(Cfg), t = antes;
            foreach (var x in new[] { new[] { "OverrideConsole", "true" }, new[] { "ShowConsole", "false" }, new[] { "ShowConsoleOnError", "false" }, new[] { "AutoCloseConsole", "true" } }) t = PonerCfg(t, x[0], x[1]);
            if (t != antes) Rutas.Escribir(Cfg, t);
        }

        /// <summary>
        /// Los objetos comunes tirados ya no sueltan partículas blancas (Subtle Effects). Se cambia una sola vez y solo si
        /// seguía en "ON", que es como venía: si el jugador lo apagó o lo vuelve a encender, se respeta.
        /// </summary>
        void SinParticulasBlancas()
        {
            string hecho = r.Dato("particulas-items.txt"), f = r.Mc(Path.Combine("config", "subtle_effects", "items.toml"));
            if (File.Exists(hecho) || !File.Exists(f)) return;
            string t = File.ReadAllText(f);
            var re = new Regex("(\\[itemRarity\\][^\\[]*?particlesDisplayType\\s*=\\s*)\"ON\"");
            if (re.IsMatch(t)) { Rutas.Escribir(f, re.Replace(t, m => m.Groups[1].Value + "\"NOT_COMMON\"", 1)); r.Log("partículas blancas de los objetos: apagadas"); }
            Rutas.Escribir(hecho, "1");
        }

        IEnumerable<Process> Mios(string nombre)
        {
            foreach (Process p in Process.GetProcessesByName(nombre))
            {
                bool mio = false;
                try { mio = p.MainModule.FileName.StartsWith(r.Raiz, StringComparison.OrdinalIgnoreCase); } catch (Exception) { }
                if (mio) yield return p; else p.Dispose();
            }
        }
        // El juego es javaw.exe; packwiz usa java.exe
        bool JuegoAbierto() { return Mios("javaw").Any(); }

        void Vigilar()
        {
            if (parado) return;
            try
            {
                bool abierto = JuegoAbierto();
                if (abierto && juego == null) try { juego = Mios("javaw").FirstOrDefault(); if (juego != null) { IntPtr h = juego.Handle; juegoDesde = juego.StartTime.ToUniversalTime().AddSeconds(-2); } } catch (Exception ex) { r.Log("juego: " + ex.Message); }
                if (abierto != jugando && !(ocupado && !jugando))
                {
                    jugando = abierto; abriendo = false;
                    if (abierto) Estado("jugando");
                    if (JuegoCambio != null) JuegoCambio(abierto);
                    if (!abierto) { Cerrado(); Revisar(false); }
                }
                else if (abriendo && !preparando && DateTime.UtcNow - abiertoEn > TimeSpan.FromSeconds(12) && !Mios("prismlauncher").Any())
                {
                    abriendo = false; Estado("listo", "progreso", 1);
                    var no = Salud.PorQue(r.Minecraft, abiertoEn.AddSeconds(-2), 1);
                    caida = no; r.Log("Prism se cerró sin abrir Minecraft: " + no.Texto);
                    enviar(M("caida", M("titulo", "Minecraft no llegó a abrir", "texto", no.SinCausa ? "Prueba otra vez. Si sigue igual, repara el juego o pide ayuda en Discord." : no.Texto, "ayuda", no.SinCausa ? "reparar" : no.Ayuda)));
                }
                else if (abriendo && !preparando && !lento && DateTime.UtcNow - abiertoEn > TimeSpan.FromSeconds(90)) { lento = true; Estado("abriendo", "lento", true); }
                if (Cuentas.Cambio != cuentasVistas) { SkinEnEspera(); EnviarCuentas(); CuentaNueva(); }
                string espera = rinconEnEspera; if (espera != null && !jugando && !abriendo) CuentaDelRincon(espera);
                ProbarRed();
                if (vueltas++ % 12 == 0 && !jugando) Ping();
                if (jugando && DateTime.UtcNow - paseEscrito > TimeSpan.FromHours(3)) EscribirPase(); // para reconectar después de horas
                // Con la ventana abierta mucho rato también se entera de lo nuevo
                if (!jugando && !abriendo && !ocupado && !pausada && !sinRed && DateTime.UtcNow - revisado > TimeSpan.FromMinutes(30)) Revisar(false);
            }
            catch (Exception ex) { r.Log("vigía: " + ex.Message); }
        }

        // ---------------------------------------------------------------- cómo terminó el juego
        Process juego; DateTime juegoDesde; bool lento; Salud.Caida caida;
        public event Action<string> Copiar;
        void Cerrado()
        {
            int? codigo = null; Process p = juego; juego = null;
            if (p == null) return;
            try { if (p.WaitForExit(3000)) codigo = p.ExitCode; } catch (Exception ex) { r.Log("juego: " + ex.Message); } finally { p.Dispose(); }
            caida = Salud.PorQue(r.Minecraft, juegoDesde, codigo);
            r.Log("Minecraft se cerró, código " + (codigo.HasValue ? codigo.Value.ToString() : "?") + (caida == null ? "" : ": " + caida.Texto));
            try { PorSeguridad(); } catch (Exception ex) { r.Log("ajustes por seguridad: " + ex.Message); }
            if (caida != null) enviar(M("caida", M("titulo", caida.Titulo, "texto", caida.Texto, "ayuda", caida.Ayuda)));
        }

        /// <summary>
        /// OpenGL si la tarjeta falló con Vulkan, o si el juego se cayó dos veces seguidas sin una causa conocida.
        /// </summary>
        void PorSeguridad()
        {
            int seguidas = 0;
            if (caida != null && caida.SinCausa) { int.TryParse(Rutas.Leer(r.Dato("caidas.txt")), out seguidas); seguidas++; }
            Rutas.Escribir(r.Dato("caidas.txt"), seguidas.ToString());
            bool cambiado = Cuidar();
            if (seguidas >= 2 && new Opciones(r.Minecraft).UsarOpenGL()) { r.Log("dos caídas seguidas: el juego pasa a OpenGL"); cambiado = true; }
            if (cambiado && caida != null) caida.Texto = "Por seguridad cambiamos los gráficos a OpenGL. Vuelve a abrir el juego.";
        }

        /// <summary>
        /// Lo que se ajusta solo, con el juego cerrado. Cada fallo de la tarjeta se atiende una vez: si el jugador vuelve a
        /// Vulkan, se respeta hasta que falle de nuevo. Devuelve true si ahora pasó a OpenGL.
        /// </summary>
        bool Cuidar()
        {
            var o = new Opciones(r.Minecraft);
            string ligera = r.Dato("distancia-esencial.txt");
            if ((Perfil ?? "esencial") == "esencial" && !File.Exists(ligera))
            {
                if (o.DistanciaLigera(6)) r.Log("Esencial: distancia de visión a 6");
                Rutas.Escribir(ligera, "1");
            }
            long visto; long.TryParse(Rutas.Leer(r.Dato("opengl.txt")), out visto);
            DateTime? falla = Salud.FallaGrafica(r.Minecraft, new DateTime(Math.Max(0, visto), DateTimeKind.Utc));
            if (falla == null || falla.Value.Ticks <= visto || !o.UsarOpenGL()) return false;
            Rutas.Escribir(r.Dato("opengl.txt"), falla.Value.Ticks.ToString());
            r.Log("falló la tarjeta de video: el juego pasa a OpenGL");
            return true;
        }

        /// <summary>Al portapapeles, listo para pegar en Discord.</summary>
        void CopiarResumen()
        {
            var d = new List<string>();
            Action<string, Func<string>> dato = (k, f) => { string v; try { v = f(); } catch (Exception) { v = "?"; } d.Add(k + ": " + v); };
            dato("Launcher", () => Assembly.GetExecutingAssembly().GetName().Version.ToString(3) + (Canal == "pruebas" ? " (pruebas)" : "") + ", " + (Perfil ?? "sin elegir versión"));
            dato("Estado", () => UltimoEstado);
            dato("Windows", () => { using (var k = Microsoft.Win32.Registry.LocalMachine.OpenSubKey(@"SOFTWARE\Microsoft\Windows NT\CurrentVersion")) return (string)k.GetValue("ProductName") + " " + k.GetValue("CurrentBuild"); });
            dato("Memoria", () => Memoria + " GB para Minecraft de " + Ram() + " GB");
            dato("Video", () => { using (var k = Microsoft.Win32.Registry.LocalMachine.OpenSubKey(@"SYSTEM\CurrentControlSet\Control\Class\{4d36e968-e325-11ce-bfc1-08002be10318}")) return string.Join(" + ", k.GetSubKeyNames().Where(n => Regex.IsMatch(n, @"^\d{4}$")).Select(n => { using (var s = k.OpenSubKey(n)) return s.GetValue("DriverDesc") as string; }).Where(x => x != null).Distinct().Take(3)); });
            dato("Disco libre", () => (new DriveInfo(Path.GetPathRoot(r.Raiz)).AvailableFreeSpace >> 30) + " GB");
            dato("Mods propios", () => { var l = Mods.Lista().Where(x => (bool)x["tuyo"] && (bool)x["activo"]).Select(x => (string)x["nombre"]).ToList(); return l.Count == 0 ? "ninguno" : string.Join(", ", l.Take(8)) + (l.Count > 8 ? " y " + (l.Count - 8) + " más" : ""); });
            string casa = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), yo = Environment.UserName;
            string t = Salud.Resumen(d.Select(x => Salud.Limpio(x, casa, yo)), caida == null ? "" : Salud.Limpio(caida.Texto + "\n" + caida.Detalle, casa, yo), Salud.Limpio(Salud.UltimasLineas(r.Dato("rincon.log"), 25), casa, yo));
            if (Copiar != null) Copiar(t);
        }

        // ---------------------------------------------------------------- cuenta nueva
        HashSet<string> cuentasAntes;
        /// <summary>Prism acaba de guardar una cuenta que no estaba: se cierra Prism y se vuelve al launcher.</summary>
        void CuentaNueva()
        {
            if (cuentasAntes == null) return;
            var c = Cuentas.Lista().FirstOrDefault(x => !cuentasAntes.Contains((string)x["id"])); if (c == null) return;
            cuentasAntes = null; r.Log("cuenta nueva");
            foreach (Process p in Mios("prismlauncher")) using (p) try { p.CloseMainWindow(); } catch (Exception) { }
            enviar(M("cuentaNueva", c["nombre"])); if (AlFrente != null) AlFrente();
        }
        public event Action AlFrente;

        [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr v);
        [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool ShowWindow(IntPtr v, int como);
        void VerPrism()
        {
            foreach (Process p in Mios("prismlauncher")) using (p)
                if (p.MainWindowHandle != IntPtr.Zero) { ShowWindow(p.MainWindowHandle, 9); SetForegroundWindow(p.MainWindowHandle); return; }
            Aviso("No hay ventanas de Prism", "Espera un poco más, o cierra Prism desde el Administrador de tareas.", "info");
        }

        void Ping()
        {
            if (servidor == "") { vueltas = 0; return; }
            try { var s = Servidor.Preguntar(servidor); enviar(M("server", s)); PielesDe((List<string>)s["nombres"]); }
            catch (Exception) { enviar(M("server", M("encendido", false, "jugando", 0, "nombres", new string[0]))); }
        }

        // La interfaz recuerda las que ya recibió: solo se mandan las de quien acaba de llegar
        HashSet<string> vecinos = new HashSet<string>(); int buscandoPieles;
        void PielesDe(List<string> nombres)
        {
            if (Interlocked.Exchange(ref buscandoPieles, 1) == 1) return;
            var ya = vecinos; var faltan = nombres.Where(n => !ya.Contains(n)).ToList();
            ThreadPool.QueueUserWorkItem(_ =>
            {
                foreach (string n in faltan)
                {
                    if (parado) break;
                    try { var p = Skins.DeVecino(n); ya.Add(n); if (p != null) enviar(M("pieles", M(n, p))); }
                    catch (Exception ex) { r.Log("skin de " + n + ": " + ex.Message); } // se reintenta en la próxima vuelta
                }
                buscandoPieles = 0;
            });
        }

        // ---------------------------------------------------------------- perfiles
        Cuentas Cuentas { get { return new Cuentas(r.Raiz); } }
        DateTime cuentasVistas = DateTime.MaxValue;
        void EnviarCuentas()
        {
            cuentasVistas = Cuentas.Cambio;
            try { var lista = Skins.Completar(Cuentas.Lista()); enviar(M("cuentas", lista)); SkinsDeNombre(lista, cuentasVistas); } catch (Exception ex) { r.Log("cuentas: " + ex.Message); }
        }

        /// <summary>La cuenta que no trae skin lleva la de quien tiene ese nombre, como al copiar la de un jugador. La que se elija a mano manda (eso lo ve la interfaz).</summary>
        void SkinsDeNombre(List<Dictionary<string, object>> lista, DateTime visto)
        {
            var sin = lista.Where(c => string.IsNullOrEmpty(c["piel"] as string)).ToList(); if (sin.Count == 0) return;
            Task.Run(() =>
            {
                bool hay = false;
                foreach (var c in sin)
                    try { var p = Skins.DeVecino(c["nombre"] as string); if (p == null) continue; c["piel"] = p["png"]; c["fino"] = p["fino"]; c["pielDeNombre"] = true; hay = true; }
                    catch (Exception ex) { r.Log("skin de la cuenta: " + ex.Message); } // se intenta otra vez al cambiar las cuentas o al abrir
                if (hay && Cuentas.Cambio == visto) enviar(M("cuentas", lista)); // si las cuentas cambiaron, ya va otra lista en camino
            });
        }

        /// <summary>Lo que hay que cerrar antes de guardar, o null. Con Prism o el juego abiertos no se puede: al cerrarse reescriben sus archivos y se perdería el cambio.</summary>
        string Impide() { return JuegoAbierto() ? "Minecraft" : Mios("prismlauncher").Any() ? "la ventana de Prism" : null; }

        readonly object cuentasCandado = new object();
        public void Cuenta(string que, string id)
        {
            if (que == "agregar") { try { cuentasAntes = new HashSet<string>(Cuentas.Lista().Select(x => (string)x["id"])); } catch (Exception) { cuentasAntes = new HashSet<string>(); } Accion("cuenta"); return; }
            // La actualización no toca las cuentas: se guardan también mientras baja
            string cierra = Impide(), err = cierra == null ? null : "Cierra " + cierra + " y vuelve a intentarlo.";
            if (err == null)
                try
                {
                    lock (cuentasCandado)
                        if (que == "elegir") Cuentas.Elegir(id);
                        else if (que == "quitar") Cuentas.Quitar(id);
                        else if (que == "nueva" && (err = Cuentas.Agregar(id)) == null) r.Log("cuenta agregada");
                }
                catch (Exception ex) { r.Log("cuentas: " + ex); err = Explicar(ex); }
            EnviarCuentas();
            // El error del nombre nuevo se muestra junto a lo que escribió, sin borrarlo
            if (que == "nueva") enviar(err == null ? M("cuentaNueva", (id ?? "").Trim()) : M("cuentaError", err));
            else if (err != null) Aviso("No se guardó", err, "danger");
        }

        // ---------------------------------------------------------------- skin
        Skins Skins { get { return new Skins(r.Datos, Cuentas); } }

        /// <summary>Prism acaba de guardar sus cuentas: si renovó la llave, sube la skin que esperaba.</summary>
        void SkinEnEspera()
        {
            try
            {
                foreach (var c in Cuentas.Lista())
                    if (Skins.Pendiente((string)c["id"]) == true) { r.Log("skin subida (estaba en espera)"); Aviso("Skin cambiada", "Ya la llevas puesta en el Rincón.", "success"); }
            }
            catch (Exception ex) { r.Log("skin: " + ex.Message); }
        }

        public void Skin(string que, string id, string valor, bool fino)
        {
            Task.Run(() =>
            {
                try
                {
                    if (que == "buscar")
                    {
                        bool f; byte[] b = Skins.Buscar(valor, out f);
                        enviar(M("skinBuscada", b == null ? M("error", "No hay una cuenta con ese nombre.") : M("png", Convert.ToBase64String(b), "fino", f)));
                        return;
                    }
                    if (que != "guardar") return;
                    var c = Cuentas.Lista().FirstOrDefault(x => (string)x["id"] == id && (bool)x["microsoft"]); if (c == null) return;
                    bool ya = Skins.Guardar(id, Convert.FromBase64String(valor), fino, (string)c["skinUrl"]);
                    r.Log("skin: " + (ya ? "subida" : "en espera de que Prism renueve la cuenta"));
                    if (ya) Aviso("Skin guardada", "Se verá la próxima vez que entres al Rincón.", "success"); else Aviso("Skin lista", "Se aplica cuando pulses Jugar.", "info");
                }
                catch (Exception ex)
                {
                    r.Log("skin: " + ex.Message);
                    if (que == "buscar") enviar(M("skinBuscada", M("error", "No se pudo buscar. Revisa tu internet y prueba otra vez.")));
                    else Aviso("No se cambió la skin", "Mojang no la aceptó o no hay internet. Prueba en un minuto.", "danger");
                }
                if (que == "guardar") EnviarCuentas();
            });
        }

        // ---------------------------------------------------------------- ajustes del juego
        ModsPropios Mods { get { return new ModsPropios(r.Minecraft, r.Datos, repartidos.Length > 0 ? repartidos : Rutas.Leer(r.Dato("repartidos.txt")).Split(new[] { '\n' }, StringSplitOptions.RemoveEmptyEntries), r.Log); } }
        /// <summary>Encendido salvo que el jugador lo apague.</summary>
        bool EntrarDirecto { get { return !File.Exists(r.Dato("entrar-por-el-menu.txt")); } }

        /// <summary>Manda lo que muestra la ventana de Ajustes. Los mods van aparte: leerlos tarda un poco la primera vez.</summary>
        public void EnviarJuego()
        {
            Task.Run(() =>
            {
                try
                {
                    var o = new Opciones(r.Minecraft);
                    enviar(M("juego", o.Todo(), "recursos", o.Recursos(), "shaders", o.Shaders(), "entrar", EntrarDirecto));
                    if (!ocupado) enviar(M("mods", Mods.Lista()));
                }
                catch (Exception ex) { r.Log("ajustes: " + ex); }
            });
        }

        readonly object ajustesCandado = new object(); // los que esperaban se guardan de uno en uno
        public void CambiarJuego(string que, string id, object valor)
        {
            Task.Run(() =>
            {
                try
                {
                    if (que == "entrar") { if (Equals(valor, true)) File.Delete(r.Dato("entrar-por-el-menu.txt")); else Rutas.Escribir(r.Dato("entrar-por-el-menu.txt"), "1"); return; }
                    // La actualización también escribe estos archivos: el cambio espera a que termine y se guarda solo
                    while (ocupado && !parado) Thread.Sleep(200);
                    if (parado) return;
                    string cierra = Impide();
                    if (cierra != null) { Aviso("No se guardó", "Cierra " + cierra + " y vuelve a intentarlo.", "danger"); EnviarJuego(); return; }
                    var o = new Opciones(r.Minecraft); bool bien = true;
                    lock (ajustesCandado)
                    if (que == "opcion") bien = o.Poner(id, valor);
                    else if (que == "recurso") bien = o.Recurso(id, Equals(valor, true));
                    else if (que == "shader") bien = o.Shader(id ?? "");
                    else if (que == "mod") { string e = Mods.Cambiar(id, Equals(valor, true)); if (e != null) { Aviso("No se cambió", e, "danger"); enviar(M("mods", Mods.Lista())); } }
                    if (!bien) { Aviso("No se guardó", "Abre Minecraft una vez y vuelve a intentarlo.", "danger"); EnviarJuego(); }
                }
                catch (Exception ex) { r.Log("ajustes: " + ex); Aviso("No se guardó", Explicar(ex), "danger"); EnviarJuego(); }
            });
        }

        // ---------------------------------------------------------------- ajustes
        public void CambiarVersion(string v)
        {
            if (v == null || !Ramas.ContainsKey(v) || ocupado || jugando) return;
            Rutas.Escribir(r.Mc("erdm-perfil.txt"), v); enviar(M("version", v)); Revisar(false);
        }

        string Cfg { get { return Path.Combine(r.DirInstancia, "instance.cfg"); } }
        int Memoria
        {
            get
            {
                Match m = Regex.Match(Rutas.Leer(Cfg), @"(?m)^MaxMemAlloc=(\d+)"); return m.Success ? Math.Max(2, int.Parse(m.Groups[1].Value) / 1024) : 4;
            }
        }
        static int Ram() { return (int)Math.Round(new Microsoft.VisualBasic.Devices.ComputerInfo().TotalPhysicalMemory / 1073741824.0); }
        // Windows y lo demás necesitan su parte: 3 GB, o 1 en las PC más justas
        public static int MemoriaMax(int ram) { return Math.Max(Math.Min(3, Math.Max(2, ram - 1)), Math.Min(24, ram - 3)); }
        public static int MemoriaIdeal(int ram) { return ram <= 4 ? 2 : ram <= 6 ? 3 : ram <= 10 ? 4 : 6; }
        static int MemoriaMax() { return MemoriaMax(Ram()); }
        public bool CerrarAlJugar { get { return File.Exists(r.Dato("cerrar.txt")); } }

        public void Ajuste(string clave, object valor)
        {
            if (clave == "cerrar") { if (Equals(valor, true)) Rutas.Escribir(r.Dato("cerrar.txt"), "1"); else File.Delete(r.Dato("cerrar.txt")); return; }
            if (clave != "memoria") return;
            if (Mios("prismlauncher").Any()) { Aviso("No se guardó", "Cierra Prism y muévela otra vez.", "danger"); EnviarAjustes(); EnviarJuego(); return; }
            // Si no se pudo guardar, la barra vuelve a su sitio
            try { PonerMemoria(Math.Max(2, Math.Min(MemoriaMax(), Convert.ToInt32(valor)))); } catch (Exception) { EnviarAjustes(); EnviarJuego(); throw; }
        }
        void PonerMemoria(int gb)
        {
            if (!File.Exists(Cfg)) throw new Explicado("Falta una pieza del juego. Vuelve a instalar el launcher.");
            string t = File.ReadAllText(Cfg);
            t = PonerCfg(PonerCfg(t, "MaxMemAlloc", (gb * 1024).ToString()), "OverrideMemory", "true");
            Rutas.Escribir(Cfg, t);
        }
        /// <summary>Cambia una clave de la sección [General] sin tocar el resto (Prism es quisquilloso con las comillas).</summary>
        public static string PonerCfg(string t, string clave, string valor)
        {
            var re = new Regex("(?m)^" + clave + "=[^\r\n]*");
            if (re.IsMatch(t)) return re.Replace(t, clave + "=" + valor, 1);
            int i = t.IndexOf("[General]", StringComparison.Ordinal);
            return i < 0 ? "[General]\r\n" + clave + "=" + valor + "\r\n" + t : t.Insert(i + 9, "\r\n" + clave + "=" + valor);
        }

        public void Accion(string a)
        {
            if (a == "cuenta") Process.Start(new ProcessStartInfo(r.Prism) { WorkingDirectory = r.Raiz, UseShellExecute = false });
            else if (a == "companera") Process.Start(new ProcessStartInfo(System.Windows.Forms.Application.ExecutablePath, "--app --raiz \"" + r.Raiz.TrimEnd('\\') + "\"") { UseShellExecute = false });
            else if (a == "carpeta") Process.Start("explorer.exe", "\"" + r.Minecraft + "\"");
            else if (a == "registro") Process.Start("notepad.exe", "\"" + r.Dato("rincon.log") + "\"");
            else if (a == "capturas") { Directory.CreateDirectory(r.Mc("screenshots")); Process.Start("explorer.exe", "\"" + r.Mc("screenshots") + "\""); }
            else if (a == "respaldo") Task.Run(() => Respaldar());
            else if (a == "resumen") Task.Run(() => { try { CopiarResumen(); } catch (Exception ex) { r.Log("resumen: " + ex); Aviso("No se copió", Explicar(ex), "danger"); } });
            else if (a == "cancelar") Task.Run(() => Cancelar());
            else if (a == "prism") VerPrism();
            else if (a == "buscar") { if (JuegoAbierto()) Aviso("Minecraft está abierto", "Ciérralo para buscar actualizaciones.", "info"); else Revisar(false); }
            else if (a == "reparar")
            {
                if (JuegoAbierto()) { Aviso("No se reparó", "Cierra Minecraft y vuelve a intentarlo.", "danger"); return; }
                reparar = avisarSano = true; Revisar(true);
            }
            else if (a == "reponer") { File.WriteAllText(r.Mc("erdm-reset-config.flag"), ""); Revisar(true); }
        }

        // ---------------------------------------------------------------- galería
        Capturas galeria;
        public Capturas Galeria { get { return galeria ?? (galeria = new Capturas(r)); } }
        public event Action<string> AbrirImagen;
        public void AtenderCapturas(string que, object valor)
        {
            if (que == "ver") { int desde = Convert.ToInt32(valor ?? 0); Task.Run(() => { try { enviar(M("capturas", Galeria.Pagina(desde))); } catch (Exception ex) { r.Log("capturas: " + ex); Aviso("No se pudieron leer tus capturas", Explicar(ex), "danger"); } }); return; }
            string ruta = Galeria.Ruta(valor as string);
            if (ruta == null) { Aviso("Esa captura ya no está", "Se movió o se borró.", "info"); return; }
            if (que == "copiar") { if (AbrirImagen != null) AbrirImagen(ruta); }
            else if (que == "mostrar") Process.Start("explorer.exe", "/select,\"" + ruta + "\"");
            else if (que == "borrar") { Galeria.Borrar(ruta); enviar(M("capturaBorrada", valor)); }
        }

        /// <summary>Guarda los mundos de un jugador en un .zip con fecha. Los respaldos anteriores se quedan.</summary>
        void Respaldar()
        {
            string saves = r.Mc("saves"), dir = Path.Combine(r.Raiz, "respaldos"), zip = Path.Combine(dir, "mundos " + DateTime.Now.ToString("yyyy-MM-dd HH.mm.ss") + ".zip");
            if (!Directory.Exists(saves) || !Directory.GetDirectories(saves).Any()) { Aviso("Nada que respaldar", "No tienes mundos de un jugador.", "info"); return; }
            if (JuegoAbierto()) { Aviso("No se respaldó", "Cierra Minecraft y vuelve a intentarlo.", "danger"); return; }
            try
            {
                Aviso("Respaldando tus mundos", "Te aviso al terminar.", "info");
                Directory.CreateDirectory(dir); ZipFile.CreateFromDirectory(saves, zip + ".parte", CompressionLevel.Fastest, false); File.Move(zip + ".parte", zip);
                Aviso("Mundos respaldados", Path.GetFileName(zip), "success"); Process.Start("explorer.exe", "/select,\"" + zip + "\"");
            }
            catch (Exception ex) { r.Log("respaldo: " + ex); try { File.Delete(zip + ".parte"); } catch (Exception) { } Aviso("No se respaldó", Explicar(ex), "danger"); }
        }

        public static int RevisarSinVentana(Rutas r)
        {
            var m = new Motor(r, d => { });
            try { m.HacerRevision(false); } catch (Exception ex) { r.Log("ERROR " + ex); return 1; }
            return m.UltimoEstado == "listo" ? 0 : 2;
        }
    }
}
