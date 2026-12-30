using System;
using System.IO;
using System.Net;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;

namespace Rincon
{
    static class Programa
    {
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        static extern IntPtr LoadLibrary(string ruta);

        [STAThread]
        static int Main(string[] args)
        {
            ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12;
            ServicePointManager.DefaultConnectionLimit = 12;
            AppDomain.CurrentDomain.AssemblyResolve += (s, e) =>
            {
                byte[] b = Recurso("dll/" + new AssemblyName(e.Name).Name + ".dll");
                return b == null ? null : Assembly.Load(b);
            };
            // --probar: el launcher que se está actualizando comprueba que este se deja abrir
            if (Array.IndexOf(args, "--probar") >= 0) return Recurso("ui/index.html") == null ? 1 : 0;
            string raiz = Rutas.BuscarRaiz(args);
            if (raiz == null)
            {
                MessageBox.Show("No encuentro la carpeta del juego.\n\nVuelve a instalar el launcher del Rincón.", "El Rincón de Minecraft", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                return 1;
            }
            var rutas = new Rutas(raiz);
            // --revisar: pone todo al día sin ventana y lo cuenta en el registro (para pruebas)
            if (Array.IndexOf(args, "--revisar") >= 0) return Motor.RevisarSinVentana(rutas);

            // --app: la app del Rincón en su propia ventana. Es otro proceso: sigue abierta aunque se cierre el launcher
            if (Array.IndexOf(args, "--app") >= 0) { AbrirApp(rutas); return 0; }

            bool primero;
            using (new Mutex(true, "Local\\RinconLauncher", out primero))
            using (var asomar = new EventWaitHandle(false, EventResetMode.AutoReset, "Local\\RinconAsomar"))
            {
                // Ya hay uno abierto: que se ponga delante, en vez de cerrarse este sin decir nada
                if (!primero && Array.IndexOf(args, "--reinicio") < 0) { asomar.Set(); return 0; }
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                CargarNativo(rutas);
                PonerIcono(rutas);
                Mostrar(rutas, asomar);
            }
            return 0;
        }

        static void AbrirApp(Rutas rutas)
        {
            bool primera;
            using (new Mutex(true, "Local\\RinconApp", out primera))
            using (var asomar = new EventWaitHandle(false, EventResetMode.AutoReset, "Local\\RinconAppAsomar"))
            {
                if (!primera) { asomar.Set(); return; }
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                CargarNativo(rutas);
                MostrarApp(rutas, asomar);
            }
        }

        [MethodImpl(MethodImplOptions.NoInlining)]
        static void MostrarApp(Rutas rutas, WaitHandle asomar)
        {
            Companera.Identificar();
            var ventana = new Companera(rutas);
            RegisteredWaitHandle espera = ThreadPool.RegisterWaitForSingleObject(asomar, (e, t) =>
            {
                try { ventana.BeginInvoke((Action)ventana.Asomar); } catch (InvalidOperationException) { }
            }, null, Timeout.Infinite, false);
            Application.Run(ventana);
            espera.Unregister(null);
        }

        /// <summary>Aparte de Main: Ventana necesita las DLL incrustadas y Main todavía no sabe encontrarlas cuando empieza.</summary>
        [MethodImpl(MethodImplOptions.NoInlining)]
        static void Mostrar(Rutas rutas, WaitHandle asomar)
        {
            // Recién actualizado, un fallo termina el programa sin avisos y vuelve el launcher anterior
            if (Ventana.Vigilado)
            {
                Application.ThreadException += (s, e) => { rutas.Log("ERROR " + e.Exception); if (Ventana.Vigilado) Environment.Exit(4); };
                AppDomain.CurrentDomain.UnhandledException += (s, e) => { rutas.Log("ERROR " + e.ExceptionObject); if (Ventana.Vigilado) Environment.Exit(4); };
            }
            var ventana = new Ventana(rutas);
            RegisteredWaitHandle espera = ThreadPool.RegisterWaitForSingleObject(asomar, (e, t) =>
            {
                try { ventana.BeginInvoke((Action)ventana.Asomar); } catch (InvalidOperationException) { } // aún sin crear, o cerrándose
            }, null, Timeout.Infinite, false);
            Application.Run(ventana);
            espera.Unregister(null);
        }

        [DllImport("shell32.dll")]
        static extern void SHChangeNotify(int evento, uint marcas, IntPtr a, IntPtr b);

        /// <summary>Los accesos directos usan ERDM.ico, que puso el instalador: si el icono cambió, se renueva y se avisa a Windows.</summary>
        static void PonerIcono(Rutas r)
        {
            string ico = Path.Combine(r.Raiz, "ERDM.ico");
            byte[] b = Recurso("ERDM.ico");
            try
            {
                if (!File.Exists(ico) || Convert.ToBase64String(File.ReadAllBytes(ico)) == Convert.ToBase64String(b)) return;
                File.WriteAllBytes(ico, b);
                SHChangeNotify(0x08000000, 0, IntPtr.Zero, IntPtr.Zero); // SHCNE_ASSOCCHANGED: vuelve a leer los iconos
            }
            catch (Exception ex) { r.Log("icono: " + ex.Message); }
        }

        static void CargarNativo(Rutas r)
        {
            string dll = Path.Combine(r.Datos, "WebView2Loader.dll");
            byte[] b = Recurso("dll/WebView2Loader.dll");
            try { if (!File.Exists(dll) || new FileInfo(dll).Length != b.Length) File.WriteAllBytes(dll, b); } catch (IOException) { }
            LoadLibrary(dll);
        }

        public static byte[] Recurso(string nombre)
        {
            using (Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream(nombre))
            {
                if (s == null) return null;
                var m = new MemoryStream(); s.CopyTo(m); return m.ToArray();
            }
        }
    }

    /// <summary>Dónde vive cada cosa. La raíz es la carpeta de Prism portable.</summary>
    class Rutas
    {
        public const string Instancia = "ERDM-Official";
        public readonly string Raiz, Datos, DirInstancia, Minecraft, Prism;

        public Rutas(string raiz)
        {
            Raiz = raiz;
            Datos = Path.Combine(raiz, "rincon");
            Directory.CreateDirectory(Datos);
            DirInstancia = Path.Combine(raiz, "instances", Instancia);
            Minecraft = Path.Combine(DirInstancia, "minecraft");
            Prism = Path.Combine(raiz, "prismlauncher.exe");
        }

        public static string BuscarRaiz(string[] args)
        {
            int i = Array.IndexOf(args, "--raiz");
            string[] sitios =
            {
                i >= 0 && i + 1 < args.Length ? args[i + 1] : null,
                AppDomain.CurrentDomain.BaseDirectory,
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), Instancia)
            };
            foreach (string s in sitios)
                if (s != null && File.Exists(Path.Combine(s, "prismlauncher.exe")) && Directory.Exists(Path.Combine(s, "instances", Instancia)))
                    return Path.GetFullPath(s);
            return null;
        }

        public string Mc(string archivo) { return Path.Combine(Minecraft, archivo); }
        public string Dato(string archivo) { return Path.Combine(Datos, archivo); }

        public static string Leer(string ruta)
        {
            try { return File.Exists(ruta) ? File.ReadAllText(ruta).Trim() : ""; } catch (IOException) { return ""; }
        }

        /// <summary>Escribe entero o nada: un apagón a mitad no deja un archivo cortado.</summary>
        public static void Escribir(string ruta, string texto) { Escribir(ruta, new System.Text.UTF8Encoding(false).GetBytes(texto)); }
        public static void Escribir(string ruta, byte[] datos)
        {
            string tmp = ruta + ".tmp";
            File.WriteAllBytes(tmp, datos);
            if (File.Exists(ruta)) File.Replace(tmp, ruta, null); else File.Move(tmp, ruta);
        }

        static readonly object candado = new object();
        public void Log(string texto)
        {
            lock (candado)
                try
                {
                    string f = Dato("rincon.log");
                    if (File.Exists(f) && new FileInfo(f).Length > 512 * 1024) File.Delete(f);
                    File.AppendAllText(f, DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss ") + texto + "\r\n");
                }
                catch (IOException) { }
        }
    }
}
