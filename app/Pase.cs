using System;
using System.Collections.Generic;
using System.IO;
using System.Security.Cryptography;
using System.Text;

namespace Rincon
{
    /// <summary>
    /// El pase para entrar a Tierras: esta PC tiene una llave propia (cifrada con la cuenta de Windows) registrada con el Discord del jugador.
    /// Antes de jugar se firma una llave de un día y se deja en erdm-pase.txt para el mod erdm-pase. Ese archivo no se registra en ningún lado.
    /// </summary>
    class Pase
    {
        public const string Nombre = "erdm-pase.txt";
        static readonly byte[] Sal = Encoding.UTF8.GetBytes("rincon-pase");
        readonly Rutas r; readonly object candado = new object();
        public Pase(Rutas rutas) { r = rutas; }

        string Archivo { get { return r.Dato("pase.dat"); } }
        string Reloj { get { return r.Dato("pase-reloj.txt"); } } // segundos que le faltan al reloj de esta PC
        static long Ahora() { return (long)(DateTime.UtcNow - new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc)).TotalSeconds; }
        static string B64u(byte[] b) { return Convert.ToBase64String(b).TrimEnd('=').Replace('+', '-').Replace('/', '_'); }
        static byte[] Juntar(params byte[][] p) { var m = new MemoryStream(); foreach (var b in p) m.Write(b, 0, b.Length); return m.ToArray(); }

        /// <summary>X, Y y D de la llave de esta PC, 32 bytes cada uno. null si no hay o es de otra PC.</summary>
        byte[] Leer()
        {
            try { if (!File.Exists(Archivo)) return null; byte[] b = ProtectedData.Unprotect(File.ReadAllBytes(Archivo), Sal, DataProtectionScope.CurrentUser); return b.Length == 96 ? b : null; }
            catch (Exception ex) { r.Log("pase: no se pudo leer la llave: " + ex.GetType().Name); return null; }
        }

        static ECParameters Nueva() { using (var k = ECDsa.Create(ECCurve.NamedCurves.nistP256)) return k.ExportParameters(true); }

        /// <summary>La parte pública, para registrarla en la web. Crea la llave si todavía no hay.</summary>
        public string Publica()
        {
            lock (candado)
            {
                byte[] b = Leer();
                if (b == null) { var p = Nueva(); b = Juntar(p.Q.X, p.Q.Y, p.D); Rutas.Escribir(Archivo, ProtectedData.Protect(b, Sal, DataProtectionScope.CurrentUser)); }
                byte[] xy = new byte[64]; Array.Copy(b, xy, 64); return Convert.ToBase64String(xy);
            }
        }

        static string IdDe(byte[] xyd) { using (var h = SHA256.Create()) return BitConverter.ToString(h.ComputeHash(xyd, 0, 64)).Replace("-", "").ToLowerInvariant().Substring(0, 32); }
        /// <summary>Cómo llama la web a la llave de esta PC. null si no hay.</summary>
        public string Id() { lock (candado) { byte[] b = Leer(); return b == null ? null : IdDe(b); } }

        public void Hora(long delServer) { try { Rutas.Escribir(Reloj, (delServer - Ahora()).ToString()); } catch (IOException) { } }

        /// <summary>Deja en la carpeta del juego un pase nuevo, válido un día. No necesita internet. false: esta PC no tiene llave.</summary>
        public bool Escribir()
        {
            lock (candado)
            {
                byte[] b = Leer(); if (b == null) return false;
                var x = new byte[32]; var y = new byte[32]; var d = new byte[32]; Array.Copy(b, 0, x, 0, 32); Array.Copy(b, 32, y, 0, 32); Array.Copy(b, 64, d, 0, 32);
                long dif; long.TryParse(Rutas.Leer(Reloj), out dif); long vence = Ahora() + dif + 86400;
                string id = IdDe(b);
                var s = Nueva(); string sxy = B64u(Juntar(s.Q.X, s.Q.Y)), firma;
                using (var k = ECDsa.Create())
                {
                    k.ImportParameters(new ECParameters { Curve = ECCurve.NamedCurves.nistP256, Q = new ECPoint { X = x, Y = y }, D = d });
                    firma = B64u(k.SignData(Encoding.UTF8.GetBytes("erdm-sesion-2\n" + sxy + "\n" + vence), HashAlgorithmName.SHA256));
                }
                Directory.CreateDirectory(r.Minecraft);
                Rutas.Escribir(Path.Combine(r.Minecraft, Nombre), string.Join(".", "2", id, sxy, vence.ToString(), firma, B64u(s.D)));
                return true;
            }
        }

        /// <summary>Al desvincular o cambiar de Discord.</summary>
        public void Borrar()
        {
            lock (candado)
                foreach (string f in new[] { Archivo, Path.Combine(r.Minecraft, Nombre) })
                    try { File.Delete(f); } catch (IOException) { } catch (UnauthorizedAccessException) { }
        }
    }
}
