package erdm.pase;

import java.math.BigInteger;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.AlgorithmParameters;
import java.security.KeyFactory;
import java.security.Signature;
import java.security.spec.ECGenParameterSpec;
import java.security.spec.ECParameterSpec;
import java.security.spec.ECPrivateKeySpec;
import java.util.Base64;

/**
 * Firma el reto del server con la llave de un día que deja el launcher en erdm-pase.txt, en la carpeta del juego:
 * «2.id de la PC.llave pública.vence.firma de la PC.llave privada». Se lee en cada entrada: el launcher la renueva.
 */
public final class Pase {
    public static byte[] responder(Path carpeta, String reto, String nombre, String direccion) {
        try {
            Path f = carpeta.resolve("erdm-pase.txt");
            if (!reto.matches("[0-9a-f]{32}") || !Files.isRegularFile(f) || Files.size(f) > 2048) return null;
            String[] p = Files.readString(f).trim().split("\\.");
            if (p.length != 6 || !p[0].equals("2")) return null;
            AlgorithmParameters a = AlgorithmParameters.getInstance("EC");
            a.init(new ECGenParameterSpec("secp256r1"));
            Signature s = Signature.getInstance("SHA256withECDSAinP1363Format");
            s.initSign(KeyFactory.getInstance("EC").generatePrivate(new ECPrivateKeySpec(new BigInteger(1, Base64.getUrlDecoder().decode(p[5])), a.getParameterSpec(ECParameterSpec.class))));
            s.update(("erdm-pase-2\n" + reto + "\n" + nombre + "\n" + direccion).getBytes(StandardCharsets.UTF_8));
            String firma = Base64.getUrlEncoder().withoutPadding().encodeToString(s.sign());
            return String.join("\n", "2", p[1], direccion, p[2], p[3], p[4], firma).getBytes(StandardCharsets.UTF_8);
        } catch (Exception e) {
            System.err.println("[Pase del Rincón] " + e.getClass().getSimpleName()); // nunca el mensaje: podría llevar la llave
            return null;
        }
    }
    private Pase() { }
}
