#!/usr/bin/env python3
"""Dibuja app/App.ico, el ícono de Lar (la llamita con ojos).  icono_app.py [carpeta]  deja además los PNG para la web."""
import io, struct, sys
from pathlib import Path
from PIL import Image, ImageDraw

LLAMA = [(42, 6), (62, 26), (66, 38), (73, 31), (82, 48), (82, 66), (66, 86), (30, 86), (14, 66), (14, 48), (34, 26)]
OJOS = [(32, 55, 43, 71), (53, 55, 64, 71)]
NOCHE, CIAN = (0x0b, 0x1b, 0x47, 255), (0x00, 0xe0, 0xff, 255)


def dibujar(lado, tam=.86, radio=.22):
    k = 8 if lado < 300 else 4; L = lado * k; e = L / 96 * tam
    im = Image.new("RGBA", (L, L)); d = ImageDraw.Draw(im)
    if radio: d.rounded_rectangle((0, 0, L - 1, L - 1), L * radio, fill=NOCHE)
    else: im.paste(NOCHE, (0, 0, L, L))
    p = lambda x, y: (L / 2 + (x - 48) * e, L / 2 + (y - 46) * e)
    d.polygon([p(*q) for q in LLAMA], fill=CIAN)
    for a, b, c, f in OJOS: d.rectangle((*p(a, b), *p(c, f)), fill=NOCHE)
    return im.resize((lado, lado), Image.BOX)


if __name__ == "__main__":
    tamanos = (16, 20, 24, 32, 40, 48, 64, 128, 256); pngs = []
    for t in tamanos:
        b = io.BytesIO(); dibujar(t, 1.0 if t <= 24 else .86).save(b, "PNG"); pngs.append(b.getvalue())
    cab = struct.pack("<HHH", 0, 1, len(pngs)); pos = 6 + 16 * len(pngs)
    for t, p in zip(tamanos, pngs):
        cab += struct.pack("<BBBBHHII", t % 256, t % 256, 0, 0, 1, 32, len(p), pos); pos += len(p)
    (Path(__file__).resolve().parent.parent / "app" / "App.ico").write_bytes(cab + b"".join(pngs))
    if len(sys.argv) > 1:
        sal = Path(sys.argv[1]); sal.mkdir(parents=True, exist_ok=True)
        for t in (192, 512): dibujar(t).save(sal / f"app-{t}.png")
        dibujar(512, .66, 0).save(sal / "maskable-512.png"); dibujar(180, .8, 0).save(sal / "apple-touch-180.png")
