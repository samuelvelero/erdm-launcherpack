#!/usr/bin/env python3
"""Arma app/App.ico, el ícono de Lar App, con los renders de herramientas/lar (llamita.py los genera con Blender).
icono_app.py [carpeta]  deja además los PNG para la web."""
import io, struct, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

AQUI = Path(__file__).resolve().parent
NOCHE = (0x0b, 0x1b, 0x47, 255)


def dibujar(lado, tam=.80, radio=.22):
    """Tres cuartos en general; de frente y más grande cuando los ojos se perderían."""
    chico = lado <= 24; tam = .96 if chico else tam; G = 1024
    t = Image.open(AQUI / "lar" / ("I.png" if chico else "J.png")).convert("RGBA"); t = t.crop(t.getchannel("A").getbbox())
    s = G * tam / max(t.size); t = t.resize((round(t.width * s), round(t.height * s)), Image.LANCZOS)
    capa = Image.new("RGBA", (G, G)); capa.paste(t, ((G - t.width) // 2, (G - t.height) // 2))
    luz = capa.resize((128, 128)).filter(ImageFilter.GaussianBlur(14)).resize((G, G), Image.BICUBIC); luz.putalpha(luz.getchannel("A").point(lambda v: int(v * .4)))
    im = Image.new("RGBA", (G, G), NOCHE); im.alpha_composite(luz); im.alpha_composite(capa)
    if radio:
        m = Image.new("L", (G, G)); ImageDraw.Draw(m).rounded_rectangle((0, 0, G - 1, G - 1), G * radio, fill=255); im.putalpha(m)
    return im.resize((lado, lado), Image.LANCZOS)


if __name__ == "__main__":
    tamanos = (16, 20, 24, 32, 40, 48, 64, 128, 256); pngs = []
    for t in tamanos:
        b = io.BytesIO(); dibujar(t).save(b, "PNG"); pngs.append(b.getvalue())
    cab = struct.pack("<HHH", 0, 1, len(pngs)); pos = 6 + 16 * len(pngs)
    for t, p in zip(tamanos, pngs):
        cab += struct.pack("<BBBBHHII", t % 256, t % 256, 0, 0, 1, 32, len(p), pos); pos += len(p)
    (AQUI.parent / "app" / "App.ico").write_bytes(cab + b"".join(pngs))
    # Botón del launcher: la llamita suelta, sin recuadro
    t = Image.open(AQUI / "lar" / "J.png").convert("RGBA"); t = t.crop(t.getchannel("A").getbbox()); t.thumbnail((108, 108), Image.LANCZOS)
    t.save(AQUI.parent / "ui" / "lar.png")
    if len(sys.argv) > 1:
        sal = Path(sys.argv[1]); sal.mkdir(parents=True, exist_ok=True)
        for t in (192, 512): dibujar(t).save(sal / f"app-{t}.png")
        dibujar(512, .62, 0).save(sal / "maskable-512.png"); dibujar(180, .74, 0).save(sal / "apple-touch-180.png")
