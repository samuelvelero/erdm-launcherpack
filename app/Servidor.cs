using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net.Sockets;
using System.Text;
using System.Web.Script.Serialization;

namespace Rincon
{
    /// <summary>Pregunta al server cuánta gente hay (el mismo "ping" que hace la lista de servidores del juego).</summary>
    static class Servidor
    {
        public static Dictionary<string, object> Preguntar(string direccion)
        {
            string[] p = direccion.Split(':'); int puerto = p.Length > 1 ? int.Parse(p[1]) : 25565;
            using (var c = new TcpClient())
            {
                if (!c.ConnectAsync(p[0], puerto).Wait(4000)) throw new TimeoutException();
                c.ReceiveTimeout = c.SendTimeout = 4000;
                Stream s = c.GetStream();
                var m = new MemoryStream(); VarInt(m, 0); VarInt(m, -1);
                byte[] h = Encoding.UTF8.GetBytes(p[0]); VarInt(m, h.Length); m.Write(h, 0, h.Length);
                m.WriteByte((byte)(puerto >> 8)); m.WriteByte((byte)puerto); VarInt(m, 1);
                Paquete(s, m.ToArray()); Paquete(s, new byte[] { 0 });
                LeerVarInt(s); if (LeerVarInt(s) != 0) throw new InvalidDataException();
                int n = LeerVarInt(s); if (n < 0 || n > 1 << 20) throw new InvalidDataException();
                var b = new byte[n]; for (int i = 0, k; i < n; i += k) if ((k = s.Read(b, i, n - i)) <= 0) throw new EndOfStreamException();
                return Leer(Encoding.UTF8.GetString(b));
            }
        }

        public static Dictionary<string, object> Leer(string json)
        {
            var d = new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(json);
            var nombres = new List<string>(); int n = 0; object o;
            if (d.TryGetValue("players", out o) && o is Dictionary<string, object>)
            {
                var j = (Dictionary<string, object>)o; n = Convert.ToInt32(j["online"]); object lista;
                if (j.TryGetValue("sample", out lista) && lista is System.Collections.IEnumerable)
                    foreach (object x in (System.Collections.IEnumerable)lista)
                    {
                        var g = x as Dictionary<string, object>; string nom = g == null ? null : g["name"] as string;
                        // Algunos plugins meten texto con colores aquí: solo valen nombres de jugador
                        if (nom != null && nom.Length <= 16 && nom.All(ch => char.IsLetterOrDigit(ch) || ch == '_')) nombres.Add(nom);
                    }
            }
            return new Dictionary<string, object> { { "encendido", true }, { "jugando", n }, { "nombres", nombres } };
        }

        static void Paquete(Stream s, byte[] d) { var m = new MemoryStream(); VarInt(m, d.Length); m.Write(d, 0, d.Length); s.Write(m.ToArray(), 0, (int)m.Length); }
        static void VarInt(Stream s, int v) { uint u = (uint)v; while (u > 127) { s.WriteByte((byte)(u & 127 | 128)); u >>= 7; } s.WriteByte((byte)u); }
        static int LeerVarInt(Stream s) { int v = 0, d = 0, b; do { b = s.ReadByte(); if (b < 0 || d > 28) throw new EndOfStreamException(); v |= (b & 127) << d; d += 7; } while ((b & 128) != 0); return v; }
    }
}
