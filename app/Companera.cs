using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Rincon
{
    /// <summary>
    /// La app del Rincón (la misma web del celular) en su propia ventana, con su ícono y su acceso en el menú Inicio.
    /// Es una página de internet: no puede darle órdenes al launcher ni tocar los archivos del juego.
    /// </summary>
    class Companera : Form
    {
        /// <summary>El nombre que ve el jugador. Sale de aquí también para el botón del launcher; el instalador lo repite al desinstalar.</summary>
        public const string Nombre = "El Rincón";
        const string Sitio = "app.elrincondeminecraft.com", Id = "ERDM.Companera";
        // Aquí ya está instalada, y WebView2 no recibe avisos con la app cerrada: que no ofrezca ninguna de las dos cosas
        const string Preparar = "if(location.host==='" + Sitio + "'){try{Object.defineProperty(navigator,'standalone',{value:true})}catch(e){}try{delete window.PushManager}catch(e){}}";

        readonly Rutas rutas;
        readonly WebView2 web = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.FromArgb(0x06, 0x18, 0x2b) };
        FormWindowState antes;

        public Companera(Rutas r)
        {
            rutas = r;
            Text = Nombre;
            Icon = new Icon(new MemoryStream(Programa.Recurso("App.ico")));
            BackColor = Color.FromArgb(0x06, 0x18, 0x2b);
            Colocar();
            Controls.Add(web);
            Load += async (s, e) => await Iniciar();
            FormClosing += (s, e) => Recordar();
        }

        [DllImport("shell32.dll", CharSet = CharSet.Unicode)]
        static extern int SetCurrentProcessExplicitAppUserModelID(string id);
        /// <summary>Para Windows es otro programa: no se junta con el launcher en la barra de tareas.</summary>
        public static void Identificar() { SetCurrentProcessExplicitAppUserModelID(Id); }

        public void Asomar() { if (WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Normal; TopMost = true; TopMost = false; Activate(); }

        static string Orden(Rutas r) { return "--app --raiz \"" + r.Raiz.TrimEnd('\\') + "\""; }

        async Task Iniciar()
        {
            try
            {
                await Ventana.AsegurarWebView2();
                await web.EnsureCoreWebView2Async(await CoreWebView2Environment.CreateAsync(null, rutas.Dato("companera")));
            }
            catch (Exception ex)
            {
                rutas.Log("app: " + ex);
                MessageBox.Show(this, "A Windows le falta un componente para mostrar la app (WebView2) y no se pudo instalar.\n\nRevisa tu internet y vuelve a abrirla.", Nombre, MessageBoxButtons.OK, MessageBoxIcon.Warning);
                Close(); return;
            }
            CoreWebView2 c = web.CoreWebView2;
            c.Settings.IsStatusBarEnabled = false;
            c.Settings.AreDevToolsEnabled = false;
            await c.AddScriptToExecuteOnDocumentCreatedAsync(Preparar);
            c.NavigationStarting += (s, e) => { if (!EsDeAqui(e.Uri)) { e.Cancel = true; if (e.IsUserInitiated) Afuera(e.Uri); } };
            c.NewWindowRequested += (s, e) => { e.Handled = true; if (!e.IsUserInitiated) return; if (EsDeAqui(e.Uri)) c.Navigate(e.Uri); else Afuera(e.Uri); };
            c.ContainsFullScreenElementChanged += (s, e) => PantallaCompleta(c.ContainsFullScreenElement);
            c.Navigate("https://" + Sitio + "/#home");
            await Task.Run(() => { try { Acceso(); } catch (Exception ex) { rutas.Log("acceso de la app: " + ex.Message); } });
        }

        /// <summary>La app y la entrada con Discord. Lo demás se abre en el navegador del jugador.</summary>
        static bool EsDeAqui(string url)
        {
            Uri u; if (!Uri.TryCreate(url, UriKind.Absolute, out u)) return false;
            return u.Scheme == "https" && u.IsDefaultPort && (u.Host == Sitio || u.Host == "discord.com");
        }

        void Afuera(string url)
        {
            Uri u; if (!Uri.TryCreate(url, UriKind.Absolute, out u) || (u.Scheme != "https" && u.Scheme != "http")) return;
            try { Process.Start(new ProcessStartInfo(u.AbsoluteUri) { UseShellExecute = true }); } catch (Exception ex) { rutas.Log("enlace: " + ex.Message); }
        }

        void PantallaCompleta(bool si)
        {
            if (si) { antes = WindowState; WindowState = FormWindowState.Normal; FormBorderStyle = FormBorderStyle.None; WindowState = FormWindowState.Maximized; }
            else { FormBorderStyle = FormBorderStyle.Sizable; WindowState = antes; }
        }

        // ---- dónde estaba la ventana: "x,y,ancho,alto,maximizada"
        void Colocar()
        {
            string[] p = Rutas.Leer(rutas.Dato("companera.txt")).Split(','); int[] n = new int[5]; bool vale = p.Length == 5;
            for (int i = 0; vale && i < 5; i++) vale = int.TryParse(p[i], out n[i]);
            float escala = Ventana.Escala();
            MinimumSize = new Size((int)(380 * escala), (int)(480 * escala));
            var caja = new Rectangle(n[0], n[1], n[2], n[3]);
            // Hasta la 2.9.0 la primera vez se abría corrida hacia abajo a la derecha (centrada como si midiera 300 x 300): si sigue ahí, al centro
            if (vale && n[4] == 0 && Array.Exists(Screen.AllScreens, s => Math.Abs(s.WorkingArea.X + (s.WorkingArea.Width - 300) / 2 - n[0]) < 3 && Math.Abs(s.WorkingArea.Y + (s.WorkingArea.Height - 300) / 2 - n[1]) < 3)) vale = false;
            // Si ese monitor ya no está, se abre en el centro
            if (vale && Array.Exists(Screen.AllScreens, s => { Rectangle v = Rectangle.Intersect(s.WorkingArea, caja); return v.Width > 120 && v.Height > 120; }))
            { StartPosition = FormStartPosition.Manual; Bounds = caja; if (n[4] == 1) WindowState = FormWindowState.Maximized; return; }
            StartPosition = FormStartPosition.Manual; Bounds = Ventana.AlCentro(1120, 780);
        }

        void Recordar()
        {
            if (FormBorderStyle == FormBorderStyle.None) return;
            Rectangle b = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
            try { Rutas.Escribir(rutas.Dato("companera.txt"), string.Join(",", b.X, b.Y, b.Width, b.Height, WindowState == FormWindowState.Maximized ? 1 : 0)); } catch (Exception ex) { rutas.Log("ventana de la app: " + ex.Message); }
        }

        // ---- el acceso del menú Inicio
        /// <summary>Se crea la primera vez que se abre. Si el jugador lo borra, no vuelve.</summary>
        void Acceso()
        {
            string ico = Path.Combine(rutas.Raiz, "LarApp.ico"), marca = rutas.Dato("companera-acceso.txt");
            byte[] b = Programa.Recurso("App.ico");
            if (!File.Exists(ico) || new FileInfo(ico).Length != b.Length) File.WriteAllBytes(ico, b);
            string puesto = Rutas.Leer(marca).Trim(), inicio = Environment.GetFolderPath(Environment.SpecialFolder.Programs), lnk = Path.Combine(inicio, Nombre + ".lnk");
            if (puesto == Nombre) return;
            if (puesto != "")
            {
                // La app cambió de nombre: el acceso también, salvo que el jugador lo haya borrado
                string antes = Path.Combine(inicio, puesto + ".lnk");
                if (!File.Exists(antes)) { Rutas.Escribir(marca, Nombre); return; }
                File.Delete(antes);
            }
            var enlace = (IShellLinkW)new ShellLink();
            enlace.SetPath(Application.ExecutablePath);
            enlace.SetArguments(Orden(rutas));
            enlace.SetWorkingDirectory(rutas.Raiz);
            enlace.SetIconLocation(ico, 0);
            enlace.SetDescription("La app de El Rincón de Minecraft");
            // Con el mismo Id que la ventana, anclarla a la barra de tareas ancla la app y no el launcher
            var clave = new PropertyKey { Grupo = new Guid("9F4C2855-9F79-4B39-A8D0-E1D42DE1D5F3"), Numero = 5 };
            var valor = new PropVariant { Tipo = 31, Texto = Marshal.StringToCoTaskMemUni(Id) };
            try { var p = (IPropertyStore)enlace; p.SetValue(ref clave, ref valor); p.Commit(); }
            finally { Marshal.FreeCoTaskMem(valor.Texto); }
            ((System.Runtime.InteropServices.ComTypes.IPersistFile)enlace).Save(lnk, true);
            Rutas.Escribir(marca, Nombre);
        }

        [ComImport, Guid("00021401-0000-0000-C000-000000000046")] class ShellLink { }

        [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("000214F9-0000-0000-C000-000000000046")]
        interface IShellLinkW
        {
            void GetPath(IntPtr a, int b, IntPtr c, uint d);
            void GetIDList(out IntPtr a);
            void SetIDList(IntPtr a);
            void GetDescription(IntPtr a, int b);
            void SetDescription([MarshalAs(UnmanagedType.LPWStr)] string a);
            void GetWorkingDirectory(IntPtr a, int b);
            void SetWorkingDirectory([MarshalAs(UnmanagedType.LPWStr)] string a);
            void GetArguments(IntPtr a, int b);
            void SetArguments([MarshalAs(UnmanagedType.LPWStr)] string a);
            void GetHotkey(out short a);
            void SetHotkey(short a);
            void GetShowCmd(out int a);
            void SetShowCmd(int a);
            void GetIconLocation(IntPtr a, int b, out int c);
            void SetIconLocation([MarshalAs(UnmanagedType.LPWStr)] string a, int b);
            void SetRelativePath([MarshalAs(UnmanagedType.LPWStr)] string a, uint b);
            void Resolve(IntPtr a, uint b);
            void SetPath([MarshalAs(UnmanagedType.LPWStr)] string a);
        }

        [StructLayout(LayoutKind.Sequential, Pack = 4)] struct PropertyKey { public Guid Grupo; public uint Numero; }
        [StructLayout(LayoutKind.Explicit, Size = 24)] struct PropVariant { [FieldOffset(0)] public ushort Tipo; [FieldOffset(8)] public IntPtr Texto; }

        [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99")]
        interface IPropertyStore
        {
            void GetCount(out uint a);
            void GetAt(uint a, out PropertyKey b);
            void GetValue(ref PropertyKey a, out PropVariant b);
            void SetValue(ref PropertyKey a, ref PropVariant b);
            void Commit();
        }
    }
}
