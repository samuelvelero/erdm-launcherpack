using System;
using System.Net;
using System.Net.Sockets;

namespace Rincon
{
    /// <summary>
    /// Hay redes con IPv6 a medias: .NET prueba esas direcciones una por una, unos 21 s cada una, antes de llegar a la IPv4
    /// (el navegador no, por eso a él sí le abre). Si algo caduca habiendo internet, desde ahí todo el launcher evita IPv6.
    /// </summary>
    static class Red
    {
        public static volatile bool Lenta;

        /// <summary>Atado a ::1, un destino IPv6 falla al instante y se pasa a la dirección siguiente.</summary>
        public static void SinIPv6(HttpWebRequest q)
        {
            if (Lenta) q.ServicePoint.BindIPEndPointDelegate = (s, destino, intento) =>
                destino.AddressFamily == AddressFamily.InterNetworkV6 && intento == 0 ? new IPEndPoint(IPAddress.IPv6Loopback, 0) : null;
        }

        /// <summary>true: fue un fallo al conectar y hay internet, así que vale la pena probar de nuevo sin IPv6.</summary>
        public static bool Evitar(WebException ex, string url)
        {
            if (Lenta || !url.StartsWith("https://") || (ex.Status != WebExceptionStatus.Timeout && ex.Status != WebExceptionStatus.ConnectFailure) || !HayInternet()) return false;
            return Lenta = true;
        }

        /// <summary>Distingue estar sin internet de que algo no deje llegar a un sitio en concreto.</summary>
        public static bool HayInternet()
        {
            try
            {
                var q = (HttpWebRequest)WebRequest.Create("http://www.msftconnecttest.com/connecttest.txt"); q.Timeout = q.ReadWriteTimeout = 5000; q.UserAgent = "RinconLauncher"; SinIPv6(q);
                using (var a = q.GetResponse()) using (var l = new System.IO.StreamReader(a.GetResponseStream())) return l.ReadToEnd() == "Microsoft Connect Test";
            }
            catch (Exception) { return false; }
        }
    }
}
