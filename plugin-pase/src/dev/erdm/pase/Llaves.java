package dev.erdm.pase;

import java.math.BigInteger;
import java.nio.charset.StandardCharsets;
import java.security.AlgorithmParameters;
import java.security.KeyFactory;
import java.security.MessageDigest;
import java.security.PublicKey;
import java.security.Signature;
import java.security.spec.ECFieldFp;
import java.security.spec.ECGenParameterSpec;
import java.security.spec.ECParameterSpec;
import java.security.spec.ECPoint;
import java.security.spec.ECPublicKeySpec;
import java.util.Arrays;
import java.util.HexFormat;

/** Llaves públicas P-256 (X||Y, 64 bytes) y la comprobación de una respuesta. Sin Bukkit, para poder probarla sola. */
final class Llaves {
    static final String MARCA = "erdm-pase-2", SESION = "erdm-sesion-2";
    private static final ECParameterSpec P256;
    static {
        try {
            AlgorithmParameters a = AlgorithmParameters.getInstance("EC");
            a.init(new ECGenParameterSpec("secp256r1"));
            P256 = a.getParameterSpec(ECParameterSpec.class);
        } catch (Exception e) { throw new ExceptionInInitializerError(e); }
    }

    static String id(byte[] xy) throws Exception {
        return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(xy), 0, 16);
    }

    static PublicKey publica(byte[] xy) throws Exception {
        if (xy.length != 64) throw new IllegalArgumentException("llave de " + xy.length + " bytes");
        BigInteger x = new BigInteger(1, Arrays.copyOfRange(xy, 0, 32)), y = new BigInteger(1, Arrays.copyOfRange(xy, 32, 64));
        BigInteger p = ((ECFieldFp) P256.getCurve().getField()).getP();
        if (x.compareTo(p) >= 0 || y.compareTo(p) >= 0
                || !y.multiply(y).mod(p).equals(x.pow(3).add(P256.getCurve().getA().multiply(x)).add(P256.getCurve().getB()).mod(p)))
            throw new IllegalArgumentException("la llave no está en la curva");
        return KeyFactory.getInstance("EC").generatePublic(new ECPublicKeySpec(new ECPoint(x, y), P256));
    }

    /** Lo que se firma: el reto de esta entrada, el nombre exacto y la dirección que marcó el jugador. */
    static byte[] texto(String reto, String nombre, String direccion) {
        return (MARCA + "\n" + reto + "\n" + nombre + "\n" + direccion).getBytes(StandardCharsets.UTF_8);
    }

    /** Lo que firma la llave de la PC: una llave de un día para el juego. Así la de siempre nunca sale del launcher. */
    static byte[] sesion(String xy, String vence) { return (SESION + "\n" + xy + "\n" + vence).getBytes(StandardCharsets.UTF_8); }

    /** Firmas de 64 bytes (r||s), como las hace .NET. */
    static boolean vale(PublicKey llave, byte[] firma, byte[] texto) {
        try {
            Signature s = Signature.getInstance("SHA256withECDSAinP1363Format");
            s.initVerify(llave);
            s.update(texto);
            return s.verify(firma);
        } catch (Exception e) { return false; }
    }

    private Llaves() { }
}
