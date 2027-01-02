using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Rincon
{
    /// <summary>La ventana sin marco que muestra la interfaz (HTML) y le pasa mensajes al motor.</summary>
    class Ventana : Form
    {
        const string Host = "rincon.launcher";
        readonly Rutas rutas;
        readonly Motor motor;
        readonly Cosmeticos cosmeticos;
        readonly WebView2 web = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.FromArgb(0x13, 0x13, 0x13) };
        readonly JavaScriptSerializer json = new JavaScriptSerializer();

        public Ventana(Rutas r)
        {
            rutas = r;
            Text = "El Rincón de Minecraft";
            Icon = new Icon(new MemoryStream(Programa.Recurso("ERDM.ico")));
            FormBorderStyle = FormBorderStyle.None;
            BackColor = Color.FromArgb(0x13, 0x13, 0x13);
            StartPosition = FormStartPosition.Manual;
            Bounds = AlCentro(1100, 680);
            Controls.Add(web);
            motor = new Motor(rutas, Enviar);
            cosmeticos = new Cosmeticos(rutas, Enviar, url => Process.Start(new ProcessStartInfo(url) { UseShellExecute = true }));
            motor.Pase = cosmeticos.Pase; motor.Rincon = cosmeticos;
            cosmeticos.Vinculado += () => EnHilo(Asomar);
            motor.JuegoCambio += abierto => EnHilo(() =>
            {
                if (abierto && motor.CerrarAlJugar)
                {
                    // Se esconde al instante y se cierra cuando la música termina su cierre
                    Hide();
                    var luego = new System.Windows.Forms.Timer { Interval = 3500 };
                    luego.Tick += (s, e) => { luego.Dispose(); Close(); };
                    luego.Start();
                }
                else if (abierto) WindowState = FormWindowState.Minimized;
                else { WindowState = FormWindowState.Normal; Activate(); }
            });
            motor.Reiniciar += () => EnHilo(async () =>
            {
                Hide();
                saliendo = true; web.Dispose(); // suelta la carpeta de WebView2: el nuevo puede necesitarla con otra configuración
                string exe = Application.ExecutablePath, raiz = " --raiz \"" + rutas.Raiz.TrimEnd('\\') + "\"";
                // Este se queda atrás hasta que el nuevo muestre su ventana. Si no lo logra, vuelve el anterior
                bool vive = await Task.Run(() =>
                {
                    using (var arranco = new EventWaitHandle(false, EventResetMode.ManualReset, Arranco))
                    using (Process p = Process.Start(new ProcessStartInfo(exe, "--reinicio" + raiz) { UseShellExecute = false }))
                    {
                        for (int k = 0; k < 180; k++) { if (arranco.WaitOne(500)) return true; if (p.HasExited) return p.ExitCode == 0; }
                        // Minuto y medio abierto sin mostrar nada (o parado en un aviso): no sirve
                        try { p.Kill(); p.WaitForExit(5000); } catch (Exception) { }
                        return false;
                    }
                });
                if (!vive)
                    try { motor.VolverAtras(exe); Process.Start(new ProcessStartInfo(exe, "--reinicio" + raiz) { UseShellExecute = false }); }
                    catch (Exception ex) { rutas.Log("no se pudo volver al launcher anterior: " + ex); }
                Close();
            });
            motor.AlFrente += () => EnHilo(Asomar);
            motor.Copiar += t => EnHilo(() =>
            {
                try { Clipboard.SetDataObject(t, true, 8, 120); Enviar(new Dictionary<string, object> { { "copiado", true } }); }
                catch (Exception ex) { rutas.Log("portapapeles: " + ex.Message); Enviar(new Dictionary<string, object> { { "copiado", false }, { "resumen", t } }); }
            });
            // La interfaz pide recargarse cuando no tiene ninguna ventana abierta: así no se pierde lo que el jugador está haciendo
            motor.InterfazNueva += () => Enviar(new Dictionary<string, object> { { "recargar", true } });
            recargar = () => EnHilo(() =>
            {
                if (saliendo) return;
                web.CoreWebView2.SetVirtualHostNameToFolderMapping(Host, motor.CarpetaInterfaz(), CoreWebView2HostResourceAccessKind.Deny);
                web.CoreWebView2.Navigate("https://" + Host + "/index.html");
            });
            motor.AbrirImagen += ruta => EnHilo(() => CopiarImagen(ruta));
            Load += async (s, e) => await Iniciar();
            FormClosing += (s, e) => motor.Parar();
        }

        public static float Escala() { using (Graphics g = Graphics.FromHwnd(IntPtr.Zero)) return g.DpiX / 96; }

        /// <summary>
        /// El centro de la pantalla donde está el mouse, sin salirse de ella ni tapar la barra de tareas. No se usa CenterScreen: Windows
        /// centra la ventana con el tamaño que tiene al crearse, y si después crece se va hacia abajo a la derecha.
        /// </summary>
        public static Rectangle AlCentro(int ancho, int alto)
        {
            Rectangle a = Screen.FromPoint(Cursor.Position).WorkingArea; float e = Escala();
            int w = Math.Min(a.Width, (int)(ancho * e)), h = Math.Min(a.Height, (int)(alto * e));
            return new Rectangle(a.X + (a.Width - w) / 2, a.Y + (a.Height - h) / 2, w, h);
        }

        // Botón de la barra de tareas también en una ventana sin marco
        protected override CreateParams CreateParams
        {
            get { CreateParams p = base.CreateParams; p.Style |= 0x20000; p.ClassStyle |= 0x20000; return p; }
        }

        void EnHilo(Action a) { if (!IsDisposed && IsHandleCreated) try { BeginInvoke(a); } catch (InvalidOperationException) { } }

        async Task Iniciar()
        {
            try
            {
                await AsegurarWebView2();
                var ent = await CoreWebView2Environment.CreateAsync(null, rutas.Dato("webview"));
                await web.EnsureCoreWebView2Async(ent);
            }
            catch (Exception ex)
            {
                rutas.Log("WebView2: " + ex);
                if (Vigilado) Environment.Exit(3); // el launcher anterior está esperando: que vuelva él, sin avisos
                MessageBox.Show(this, "A Windows le falta un componente para mostrar el launcher (WebView2) y no se pudo instalar.\n\nRevisa tu internet y vuelve a abrirlo.", Text, MessageBoxButtons.OK, MessageBoxIcon.Warning);
                Close(); return;
            }
            CoreWebView2 c = web.CoreWebView2;
            c.Settings.AreDefaultContextMenusEnabled = false;
            c.Settings.IsStatusBarEnabled = false;
            c.Settings.IsZoomControlEnabled = false;
            c.Settings.AreBrowserAcceleratorKeysEnabled = false;
            c.Settings.IsNonClientRegionSupportEnabled = true;
            c.Settings.AreDevToolsEnabled = motor.Canal == "pruebas";
            AjustarZoom(); ClientSizeChanged += (s, e) => AjustarZoom();
            c.NewWindowRequested += (s, e) => e.Handled = true;
            c.NavigationStarting += (s, e) => { if (!e.Uri.StartsWith("https://" + Host + "/")) e.Cancel = true; };
            c.WebMessageReceived += (s, e) => { if (e.Source.StartsWith("https://" + Host + "/")) try { Recibir(e.WebMessageAsJson); } catch (Exception ex) { rutas.Log("orden: " + ex); motor.Aviso("No se pudo", Motor.Explicar(ex), "danger"); } };
            c.SetVirtualHostNameToFolderMapping(Host, motor.CarpetaInterfaz(), CoreWebView2HostResourceAccessKind.Deny);
            // La galería: solo imágenes (DenyCors deja mostrarlas, no leerlas desde código)
            Directory.CreateDirectory(motor.Galeria.Carpeta); Directory.CreateDirectory(motor.Galeria.Miniaturas);
            c.SetVirtualHostNameToFolderMapping(Capturas.Host, motor.Galeria.Carpeta, CoreWebView2HostResourceAccessKind.DenyCors);
            c.SetVirtualHostNameToFolderMapping(Capturas.HostMini, motor.Galeria.Miniaturas, CoreWebView2HostResourceAccessKind.DenyCors);
            // La música puede sonar sin esperar un clic: se la despierta como si fuera un gesto
            c.NavigationCompleted += async (s, e) =>
            {
                try { await c.CallDevToolsProtocolMethodAsync("Runtime.evaluate", "{\"expression\":\"window.Musica&&Musica.despertar()\",\"userGesture\":true}"); }
                catch (Exception ex) { rutas.Log("música: " + ex.Message); }
            };
            c.Navigate("https://" + Host + "/index.html");
        }

        /// <summary>En pantallas pequeñas o con mucha escala de Windows, la interfaz se encoge para caber entera.</summary>
        void AjustarZoom()
        {
            if (saliendo || WindowState == FormWindowState.Minimized || ClientSize.Width == 0) return;
            double escala = DeviceDpi / 96.0, z = Math.Min(1, Math.Min(ClientSize.Width / escala / 940, ClientSize.Height / escala / 580));
            if (Math.Abs(web.ZoomFactor - z) > .005) web.ZoomFactor = Math.Max(.5, z);
        }

        public static async Task AsegurarWebView2()
        {
            try { if (!string.IsNullOrEmpty(CoreWebView2Environment.GetAvailableBrowserVersionString())) return; }
            catch (WebView2RuntimeNotFoundException) { }
            string exe = Path.Combine(Path.GetTempPath(), "MicrosoftEdgeWebview2Setup.exe");
            using (var w = new WebClient()) await w.DownloadFileTaskAsync("https://go.microsoft.com/fwlink/p/?LinkId=2124703", exe);
            await Task.Run(() => { using (Process p = Process.Start(exe, "/silent /install")) p.WaitForExit(); });
        }

        void CopiarImagen(string ruta)
        {
            try
            {
                using (var s = new FileStream(ruta, FileMode.Open, FileAccess.Read, FileShare.ReadWrite))
                using (Image i = Image.FromStream(s)) Clipboard.SetDataObject(new Bitmap(i), true, 8, 120);
                motor.Aviso("Captura copiada", "Pégala en Discord con Ctrl+V.", "success");
            }
            catch (Exception ex) { rutas.Log("copiar captura: " + ex.Message); motor.Aviso("No se copió", "Prueba otra vez.", "danger"); }
        }

        void Enviar(Dictionary<string, object> m)
        {
            string t = json.Serialize(m);
            EnHilo(() => { if (!saliendo && web.CoreWebView2 != null) web.CoreWebView2.PostWebMessageAsJson(t); });
        }

        bool saliendo; readonly Action recargar;
        const string Arranco = "Local\\RinconArranco";
        /// <summary>Recién actualizado, con el launcher anterior esperando a ver si este arranca.</summary>
        public static bool Vigilado { get { EventWaitHandle e; if (!EventWaitHandle.TryOpenExisting(Arranco, out e)) return false; using (e) return !e.WaitOne(0); } }
        static void AvisarQueArranco() { EventWaitHandle e; if (EventWaitHandle.TryOpenExisting(Arranco, out e)) using (e) e.Set(); }

        public void Asomar() { if (WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Normal; TopMost = true; TopMost = false; Activate(); }

        void Recibir(string texto)
        {
            var m = json.Deserialize<Dictionary<string, object>>(texto);
            object cmd, v, k; m.TryGetValue("cmd", out cmd); m.TryGetValue("valor", out v); m.TryGetValue("clave", out k);
            switch (cmd as string)
            {
                case "ventana": if ((v as string) == "cerrar") Close(); else WindowState = FormWindowState.Minimized; break;
                case "listo": AvisarQueArranco(); motor.InterfazLista(); break;
                case "jugar": motor.Jugar(v as string); break;
                case "recargar": recargar(); break;
                case "reintentar": motor.Revisar(!Equals(v, "suave")); break;
                case "version": motor.CambiarVersion(v as string); break;
                case "ajuste": motor.Ajuste(m["clave"] as string, v); break;
                case "ajustes": motor.EnviarJuego(); break;
                case "juego": object que; m.TryGetValue("que", out que); motor.CambiarJuego(que as string, k as string, v); break;
                case "skin": object quien, fino; m.TryGetValue("id", out quien); m.TryGetValue("fino", out fino); motor.Skin(k as string, quien as string, v as string, Equals(fino, true)); break;
                case "cuenta": if (k as string == "rincon" || k as string == "rincon-elegir") { motor.CuentaDelRincon(v as string); break; } if (k as string == "rincon-quitar") { motor.QuitarDelRincon(v as string); break; } motor.Cuenta(k as string, v as string); break;
                case "capturas": motor.AtenderCapturas(k as string, v); break;
                case "accion": motor.Accion(v as string); break;
                case "cos": object n, d; m.TryGetValue("n", out n); m.TryGetValue("datos", out d); Task.Run(() => cosmeticos.Atender(k as string, n, d as Dictionary<string, object>)); break;
            }
        }
    }
}
