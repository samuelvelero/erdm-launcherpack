using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Linq;
using Microsoft.VisualBasic.FileIO;

namespace Rincon
{
    /// <summary>La galería: las capturas del jugador con una miniatura ligera de cada una.</summary>
    class Capturas
    {
        public const string Host = "rincon.capturas", HostMini = "rincon.miniaturas";
        const int Tanda = 24, Ancho = 400;
        public readonly string Carpeta, Miniaturas;
        public Capturas(Rutas r) { Carpeta = r.Mc("screenshots"); Miniaturas = r.Dato("miniaturas"); }

        FileInfo[] Todas()
        {
            var d = new DirectoryInfo(Carpeta);
            if (!d.Exists) return new FileInfo[0];
            return d.GetFiles("*.png").OrderByDescending(f => f.LastWriteTime).ToArray();
        }

        /// <summary>Las más nuevas primero, de 24 en 24: así una carpeta con miles de fotos no traba nada.</summary>
        public Dictionary<string, object> Pagina(int desde)
        {
            FileInfo[] todas = Todas();
            desde = Math.Max(0, Math.Min(desde, todas.Length));
            var lista = todas.Skip(desde).Take(Tanda).Select(f => (object)new Dictionary<string, object>
            {
                { "id", f.Name }, { "url", "https://" + Host + "/" + Uri.EscapeDataString(f.Name) }, { "mini", Mini(f) },
                { "fecha", f.LastWriteTime.ToString("yyyy-MM-dd HH:mm") }, { "peso", f.Length }
            }).ToList();
            return new Dictionary<string, object> { { "desde", desde }, { "total", todas.Length }, { "lista", lista } };
        }

        /// <summary>La dirección de la miniatura; si no se puede hacer (archivo a medias o raro), la de la foto entera.</summary>
        string Mini(FileInfo f)
        {
            string nombre = f.Name + "." + f.LastWriteTimeUtc.Ticks + ".jpg", destino = Path.Combine(Miniaturas, nombre);
            try
            {
                if (!File.Exists(destino))
                {
                    Directory.CreateDirectory(Miniaturas);
                    using (var s = new FileStream(f.FullName, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete))
                    using (Image original = Image.FromStream(s))
                    using (var chica = new Bitmap(Ancho, Math.Max(1, original.Height * Ancho / original.Width), PixelFormat.Format24bppRgb))
                    {
                        using (Graphics g = Graphics.FromImage(chica))
                        {
                            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                            g.DrawImage(original, 0, 0, chica.Width, chica.Height);
                        }
                        chica.Save(destino, ImageFormat.Jpeg);
                    }
                }
                return "https://" + HostMini + "/" + Uri.EscapeDataString(nombre);
            }
            catch (Exception) { return "https://" + Host + "/" + Uri.EscapeDataString(f.Name); }
        }

        /// <summary>La ruta de una captura que existe; null con cualquier otra cosa (nada de salir de la carpeta).</summary>
        public string Ruta(string id)
        {
            return Todas().Where(f => f.Name == id).Select(f => f.FullName).FirstOrDefault();
        }

        /// <summary>A la papelera de Windows, por si se borró sin querer.</summary>
        public void Borrar(string ruta)
        {
            FileSystem.DeleteFile(ruta, UIOption.OnlyErrorDialogs, RecycleOption.SendToRecycleBin);
            if (!Directory.Exists(Miniaturas)) return;
            foreach (string m in Directory.GetFiles(Miniaturas, Path.GetFileName(ruta) + ".*.jpg")) File.Delete(m);
        }
    }
}
