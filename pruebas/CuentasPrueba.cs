// Guardar el nombre y los ajustes con una actualización en curso, y con Prism abierto. Usa el Rincon.exe de verdad y una carpeta temporal.
//   Compilar: mcs|csc -out:cuentas.exe -r:System.Web.Extensions.dll CuentasPrueba.cs     Correr: cuentas.exe <Rincon.exe> <programa que dure unos segundos> <sus argumentos>
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Threading;

static class CuentasPrueba
{
    const BindingFlags Todo = BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic;
    static int mal; static void Es(string q, bool b) { Console.WriteLine((b ? "ok   " : "MAL  ") + q); if (!b) mal++; }
    static int Main(string[] a)
    {
        var asm = Assembly.LoadFrom(Path.GetFullPath(a[0])); Type tM = asm.GetType("Rincon.Motor"), tR = asm.GetType("Rincon.Rutas");
        string raiz = Path.Combine(Path.GetTempPath(), "cuentas-" + Guid.NewGuid().ToString("N")), mc = Path.Combine(raiz, "instances", "ERDM-Official", "minecraft"); Directory.CreateDirectory(mc);
        File.WriteAllText(Path.Combine(mc, "options.txt"), "fov:0.0\nmaxFps:120\n");
        var salio = new List<Dictionary<string, object>>(); Action<Dictionary<string, object>> enviar = d => { lock (salio) salio.Add(d); };
        object motor = Activator.CreateInstance(tM, Activator.CreateInstance(tR, raiz), enviar);
        Action<string, object[]> haz = (m, x) => tM.GetMethod(m, Todo).Invoke(motor, x);
        Action<bool> ocupar = b => tM.GetField("ocupado", Todo).SetValue(motor, b);
        Func<string, object> dijo = k => { lock (salio) return salio.Where(d => d.ContainsKey(k)).Select(d => d[k]).LastOrDefault(); };
        Func<string> cuentas = () => { string f = Path.Combine(raiz, "accounts.json"); return File.Exists(f) ? File.ReadAllText(f) : ""; };
        Func<string, bool> activa = n => { object l = Activator.CreateInstance(asm.GetType("Rincon.Cuentas"), raiz); return ((List<Dictionary<string, object>>)l.GetType().GetMethod("Lista").Invoke(l, null)).Any(c => (string)c["nombre"] == n && (bool)c["activa"]); };
        Func<string, bool> opcion = t => File.ReadAllText(Path.Combine(mc, "options.txt")).Contains(t);

        ocupar(true);
        haz("Cuenta", new object[] { "nueva", "Jugador_1" }); Es("guarda el nombre mientras actualiza", activa("Jugador_1") && (string)dijo("cuentaNueva") == "Jugador_1" && dijo("aviso") == null);
        haz("Cuenta", new object[] { "nueva", "JUGADOR_1" }); Es("repetido: el error va al formulario", (string)dijo("cuentaError") == "Ya tienes una cuenta con ese nombre.");
        bool rincon = tM.GetMethod("CuentaDelRincon", Todo) != null; // desde la 2.9
        if (rincon) haz("CuentaDelRincon", new object[] { "DelRincon" }); Es("el nombre del Rincón también", !rincon || activa("DelRincon"));
        haz("CambiarJuego", new object[] { "opcion", "fps", 60 }); haz("CambiarJuego", new object[] { "opcion", "fov", 90 });
        Thread.Sleep(700); Es("los ajustes esperan", opcion("maxFps:120") && opcion("fov:0.0"));
        ocupar(false); Thread.Sleep(900); Es("y se guardan solos al terminar", opcion("maxFps:60") && opcion("fov:0.5") && dijo("aviso") == null);

        string prism = Path.Combine(raiz, "prismlauncher" + Path.GetExtension(a[1])); File.Copy(a[1], prism);
        if (Path.DirectorySeparatorChar == '/') Process.Start("chmod", "+x " + prism).WaitForExit();
        Process p = Process.Start(new ProcessStartInfo(prism, string.Join(" ", a.Skip(2))) { UseShellExecute = false, CreateNoWindow = true }); Thread.Sleep(500);
        string antes = cuentas();
        haz("Cuenta", new object[] { "nueva", "Otro_Mas" }); Es("con Prism abierto lo explica: " + dijo("cuentaError"), cuentas() == antes && ((string)dijo("cuentaError")).StartsWith("Cierra la ventana de Prism"));
        if (rincon) haz("CuentaDelRincon", new object[] { "Pendiente" }); Es("el del Rincón espera a que se cierre", cuentas() == antes);
        p.Kill(); p.WaitForExit(); Thread.Sleep(300);
        haz("Vigilar", null); Es("y se pone al cerrarse", !rincon || activa("Pendiente"));
        try { Directory.Delete(raiz, true); } catch (IOException) { }
        Console.WriteLine(mal == 0 ? "TODO BIEN" : mal + " MAL"); return mal;
    }
}
