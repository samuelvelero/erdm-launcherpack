using System;
using System.Diagnostics;
using System.Runtime.InteropServices;

namespace Rincon
{
    /// <summary>Comprueba un .exe descargado antes de dejar que Windows lo abra.</summary>
    public static class Programas
    {
        [DllImport("kernel32.dll")]
        static extern uint SetErrorMode(uint modo);

        /// <summary>Cabeceras de un programa de Windows de 32 o 64 bits, con todas sus partes dentro del archivo.</summary>
        public static bool EsValido(byte[] b)
        {
            if (b == null || b.Length < 1024 || b[0] != 'M' || b[1] != 'Z') return false;
            int pe = BitConverter.ToInt32(b, 0x3C);
            if (pe < 0x40 || pe > b.Length - 24 || BitConverter.ToUInt32(b, pe) != 0x00004550) return false;
            int maquina = BitConverter.ToUInt16(b, pe + 4), partes = BitConverter.ToUInt16(b, pe + 6), tabla = pe + 24 + BitConverter.ToUInt16(b, pe + 20);
            if ((maquina != 0x14C && maquina != 0x8664) || partes == 0 || (long)tabla + partes * 40L > b.Length) return false;
            for (int i = 0; i < partes; i++)
            {
                long largo = BitConverter.ToUInt32(b, tabla + i * 40 + 16), inicio = BitConverter.ToUInt32(b, tabla + i * 40 + 20);
                if (inicio + largo > b.Length) return false;
            }
            return true;
        }

        /// <summary>Lo abre sin que Windows muestre ventanas de error si no puede: el fallo llega como excepción.</summary>
        public static Process AbrirSinAvisos(string exe, string args)
        {
            uint antes = SetErrorMode(1); // SEM_FAILCRITICALERRORS
            SetErrorMode(antes | 1);
            try { return Process.Start(new ProcessStartInfo(exe, args) { UseShellExecute = false }); }
            finally { SetErrorMode(antes); }
        }
    }
}
