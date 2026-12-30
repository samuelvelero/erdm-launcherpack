// El login obligatorio de punta a punta, con el Rincon.exe de verdad, una carpeta temporal y una web de mentira que se controla con POST /ctl.
//   Compilar: mcs|csc -out:login.exe -r:System.Web.Extensions.dll LoginPrueba.cs     Correr: login.exe <Rincon.exe> <http://127.0.0.1:8791> <programa que haga de Prism>
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;

static class LoginPrueba
{
    const BindingFlags Todo = BindingFlags.Instance | BindingFlags.Static | BindingFlags.Public | BindingFlags.NonPublic;
    static int mal; static void Es(string q, bool b) { Console.WriteLine((b ? "ok   " : "MAL  ") + q); if (!b) mal++; }
    static int Main(string[] a)
    {
        var js = new JavaScriptSerializer(); var asm = Assembly.LoadFrom(Path.GetFullPath(a[0])); Type tM = asm.GetType("Rincon.Motor"), tR = asm.GetType("Rincon.Rutas"), tC = asm.GetType("Rincon.Cosmeticos");
        string raiz = Path.Combine(Path.GetTempPath(), "login-" + Guid.NewGuid().ToString("N")), mc = Path.Combine(raiz, "instances", "ERDM-Official", "minecraft"); Directory.CreateDirectory(mc);
        File.WriteAllText(Path.Combine(mc, "packwiz-sync.bat"), "setlocal"); File.Copy(a[2], Path.Combine(raiz, "prismlauncher.exe")); if (Path.DirectorySeparatorChar == '/') System.Diagnostics.Process.Start("chmod", "+x " + Path.Combine(raiz, "prismlauncher.exe")).WaitForExit();
        tC.GetField("Sitio", Todo).SetValue(null, a[1]);
        var salio = new List<Dictionary<string, object>>(); Action<Dictionary<string, object>> enviar = d => { lock (salio) salio.Add(d); };
        object rutas = Activator.CreateInstance(tR, raiz), motor = null, cos = null; string abierta = null; int n = 0;
        Action abrir = () => { motor = Activator.CreateInstance(tM, rutas, enviar); cos = Activator.CreateInstance(tC, rutas, enviar, (Action<string>)(u => { abierta = u; })); tM.GetField("Pase", Todo).SetValue(motor, tC.GetField("Pase", Todo).GetValue(cos)); tM.GetField("Rincon", Todo).SetValue(motor, cos); }; abrir();
        Func<string, Dictionary<string, object>, Dictionary<string, object>> pide = (q, d) => { n++; tC.GetMethod("Atender", Todo).Invoke(cos, new object[] { q, n, d }); lock (salio) return salio.Where(x => x.ContainsKey("cos")).Select(x => (Dictionary<string, object>)x["cos"]).Last(x => x.ContainsKey("n") && (int)x["n"] == n); };
        Func<object, Dictionary<string, object>> ctl = o => { using (var w = new WebClient()) return js.Deserialize<Dictionary<string, object>>(w.UploadString(a[1] + "/ctl", js.Serialize(o))); };
        Func<string, string> jugar = modo => { lock (salio) salio.Clear(); tM.GetField("abriendo", Todo).SetValue(motor, false); tM.GetMethod("Jugar").Invoke(motor, new object[] { modo });
            for (int i = 0; i < 300; i++) { Thread.Sleep(50); if (!(bool)tM.GetField("preparando", Todo).GetValue(motor)) break; }
            Thread.Sleep(Path.DirectorySeparatorChar == '/' ? 0 : 1500); // que termine el que hace de Prism
            lock (salio) { foreach (var x in salio) { if (x.ContainsKey("puerta")) return (string)x["puerta"]; if (x.ContainsKey("pedirCuenta")) return "cuenta"; if (x.ContainsKey("aviso")) return "aviso"; if (x.ContainsKey("caida")) return "caida"; } return (string)salio.Where(x => x.ContainsKey("estado")).Last()["estado"]; } };
        Func<List<Dictionary<string, object>>> lista = () => { object l = Activator.CreateInstance(asm.GetType("Rincon.Cuentas"), raiz); return (List<Dictionary<string, object>>)l.GetType().GetMethod("Lista").Invoke(l, null); };
        Func<string> activa = () => lista().Where(c => (bool)c["activa"]).Select(c => (string)c["nombre"]).FirstOrDefault();
        Action vincular = () => { pide("vincular", null); ctl(new { confirmar = true }); lock (salio) salio.Clear(); for (int i = 0; i < 40; i++) { Thread.Sleep(250); lock (salio) if (salio.Any(x => x.ContainsKey("cos") && ((Dictionary<string, object>)x["cos"]).ContainsKey("evento"))) break; } };
        Action<string> cuentaVieja = nom => { object l = Activator.CreateInstance(asm.GetType("Rincon.Cuentas"), raiz); l.GetType().GetMethod("Agregar").Invoke(l, new object[] { nom }); };

        ctl(new { modo = "sin" }); Es("web sin identidad y sin cuenta: pide cuenta como siempre", jugar(null) == "cuenta");
        cuentaVieja("Otro_Nombre"); Es("web sin identidad: se juega como siempre", jugar(null) == "abriendo");
        ctl(new { modo = "ok" }); Es("sin Discord no se abre el juego", jugar(null) == "entrar");
        Es("ni diciendo que no hay red", jugar("sin-cuenta") == "entrar");
        ctl(new { modo = "caida" }); Es("web caída y sin Discord: lo explica", jugar(null) == "sinred"); Es("web caída: Minecraft se abre sin server", jugar("sin-cuenta") == "abriendo");
        ctl(new { modo = "ok" }); vincular(); Es("se abre la página y hay enlace a mano", abierta != null && abierta.StartsWith(a[1]));
        Es("con Discord se juega", jugar(null) == "abriendo"); Es("y con el nombre del Discord, no con la cuenta que había", activa() == "Samuel_1");
        cuentaVieja("Tramposo"); jugar(null); Es("elegir otra cuenta no sirve", activa() == "Samuel_1");
        ctl(new { modo = "caida" }); abrir(); cuentaVieja("Tramposo2"); Es("web caída, ya vinculado: se juega", jugar(null) == "abriendo" && activa() == "Samuel_1");
        File.WriteAllText(Path.Combine(raiz, "accounts.json"), "{roto"); Es("cuentas dañadas: se rehace sola", jugar(null) == "abriendo" && activa() == "Samuel_1");
        var r1 = pide("desvincular", null); Es("sin red no se cierra la sesión a medias", !(bool)r1["ok"] && (bool)r1["vinculado"]);
        ctl(new { modo = "ok" }); pide("identidad", null); Thread.Sleep(1500); var c1 = ctl(new { limpia = true }); bool pc = ((Dictionary<string, object>)c1["llaves"]).Count == 1; bool mono = Type.GetType("Mono.Runtime") != null; Es("la PC queda registrada" + (mono ? " (no se puede en mono)" : ""), mono || pc);
        Es("cerrar sesión", (bool)pide("desvincular", null)["ok"]); tM.GetMethod("QuitarDelRincon").Invoke(motor, new object[] { "Samuel_1" });
        Es("la llave de la PC deja de valer", ((Dictionary<string, object>)ctl(new { })["llaves"]).Count == 0); Es("y la cuenta sale de la lista", !lista().Any(c => (string)c["nombre"] == "Samuel_1"));
        Es("sin sesión vuelve a pedir Discord", jugar(null) == "entrar");
        ctl(new { quien = "d2" }); vincular(); Es("otro Discord, sin nombre: lo pide", jugar(null) == "nombre");
        var r2 = pide("nombre", new Dictionary<string, object> { { "nombre", "Nuevo_2" } }); Es("reserva el nombre", (bool)r2["ok"]); Es("y juega con él", jugar(null) == "abriendo" && activa() == "Nuevo_2");
        ctl(new { jug = new { d2 = "NUEVO_2" } }); pide("identidad", null); jugar(null); Es("mayúsculas exactas, sin duplicar", activa() == "NUEVO_2" && lista().Count(c => ((string)c["nombre"]).ToLower() == "nuevo_2") == 1);
        ctl(new { revocar = true }); var r3 = pide("identidad", null); Es("sesión revocada: lo dice", (string)r3["codigo"] == "vincular" && !(bool)r3["vinculado"]); Es("y no se abre el juego", jugar(null) == "entrar");
        Es("la llave no sale a la interfaz ni al registro", !File.ReadAllText(Path.Combine(raiz, "rincon", "rincon.log")).Contains("token"));
        if (Environment.GetEnvironmentVariable("DEJA") == null) try { Directory.Delete(raiz, true); } catch (Exception) { }
        Console.WriteLine(mal == 0 ? "TODO BIEN" : mal + " MAL"); return mal;
    }
}
