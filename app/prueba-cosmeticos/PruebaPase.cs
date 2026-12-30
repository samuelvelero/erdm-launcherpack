// Prueba de Pase.cs en Windows: escribe un pase en una carpeta temporal y comprueba la firma con la llave pública. No entra en Rincon.exe.
//   Compilar: csc /out:pase.exe /r:System.Security.dll PruebaPase.cs ..\Pase.cs
using System;
using System.IO;
using System.Security.Cryptography;
using System.Text;

namespace Rincon
{
    class Rutas
    {
        public string Dir; public string Minecraft { get { return Path.Combine(Dir, "mc"); } }
        public string Dato(string a) { return Path.Combine(Dir, a); }
        public void Log(string t) { Console.WriteLine("   log " + t); }
        public static string Leer(string r) { return File.Exists(r) ? File.ReadAllText(r).Trim() : ""; }
        public static void Escribir(string r, string t) { File.WriteAllText(r, t); }
        public static void Escribir(string r, byte[] b) { File.WriteAllBytes(r, b); }
    }
    static class PruebaPase
    {
        static int mal;
        static void Ver(string q, bool ok) { Console.WriteLine((ok ? "ok  " : "MAL ") + q); if (!ok) mal++; }
        static byte[] De(string s) { s = s.Replace('-', '+').Replace('_', '/'); return Convert.FromBase64String(s.PadRight((s.Length + 3) / 4 * 4, '=')); }
        static ECDsa Publica(byte[] xy) { var x = new byte[32]; var y = new byte[32]; Array.Copy(xy, 0, x, 0, 32); Array.Copy(xy, 32, y, 0, 32); var k = ECDsa.Create(); k.ImportParameters(new ECParameters { Curve = ECCurve.NamedCurves.nistP256, Q = new ECPoint { X = x, Y = y } }); return k; }
        static int Main()
        {
            var r = new Rutas { Dir = Path.Combine(Path.GetTempPath(), "pase-" + Guid.NewGuid().ToString("N")) }; Directory.CreateDirectory(r.Dir); var p = new Pase(r); string f = Path.Combine(r.Minecraft, Pase.Nombre);
            Ver("sin llave no escribe", !p.Escribir() && !File.Exists(f));
            byte[] xy = Convert.FromBase64String(p.Publica()); Ver("pública de 64 bytes y siempre la misma", xy.Length == 64 && p.Publica() == Convert.ToBase64String(xy));
            p.Hora((long)(DateTime.UtcNow - new DateTime(1970, 1, 1)).TotalSeconds + 100);
            Ver("escribe el pase", p.Escribir()); string[] s = File.ReadAllText(f).Split('.'); Ver("seis partes, versión 2", s.Length == 6 && s[0] == "2");
            string id; using (var h = SHA256.Create()) id = BitConverter.ToString(h.ComputeHash(xy)).Replace("-", "").ToLowerInvariant().Substring(0, 32); Ver("id de la llave", s[1] == id);
            long resta = long.Parse(s[3]) - (long)(DateTime.UtcNow - new DateTime(1970, 1, 1)).TotalSeconds; Ver("vence en un día, con el reloj corregido", resta > 86400 + 90 && resta < 86400 + 110);
            byte[] firma = De(s[4]); Ver("firma r||s válida", firma.Length == 64 && Publica(xy).VerifyData(Encoding.UTF8.GetBytes("erdm-sesion-2\n" + s[2] + "\n" + s[3]), firma, HashAlgorithmName.SHA256));
            using (var k = ECDsa.Create()) { byte[] sxy = De(s[2]), d = De(s[5]); var x = new byte[32]; var y = new byte[32]; Array.Copy(sxy, 0, x, 0, 32); Array.Copy(sxy, 32, y, 0, 32); k.ImportParameters(new ECParameters { Curve = ECCurve.NamedCurves.nistP256, Q = new ECPoint { X = x, Y = y }, D = d }); Ver("la llave del día firma y su pública la acepta", d.Length == 32 && Publica(sxy).VerifyData(new byte[] { 1 }, k.SignData(new byte[] { 1 }, HashAlgorithmName.SHA256), HashAlgorithmName.SHA256)); }
            p.Borrar(); Ver("borrar quita llave y pase", !File.Exists(f) && !File.Exists(r.Dato("pase.dat")));
            Directory.Delete(r.Dir, true); Console.WriteLine(mal == 0 ? "TODO BIEN" : mal + " MAL"); return mal;
        }
    }
}
