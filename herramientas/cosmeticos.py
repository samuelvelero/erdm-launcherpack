#!/usr/bin/env python3
"""Trae al launcher el catálogo de cosméticos del Vestidor.

  cosmeticos.py CARPETA     CARPETA = fuentes del Vestidor (cosmeticos/ui, con mates.js, motor.js, ropa.js, vivo.js y lotes/)

Copia los materiales, las prendas y las piezas 3D tal cual, y al motor le añade lo necesario para dibujar dentro de la
isla: el WebGL, la cámara, la postura y la luz de escena.js. Si el motor del Vestidor cambió y un arreglo ya no encaja,
se detiene y dice cuál. Después: revisar FALTAN en ui/accesorios.js (piezas sin aprobar) y correr launcher.py ui.
"""
import sys
from pathlib import Path

UI = Path(__file__).resolve().parent.parent / "ui"
AVISO = "/* Copiado del Vestidor con herramientas/cosmeticos.py: los cambios se hacen allá. */\n"
MOTOR = [
    # La luz de la isla: la misma cuenta que usa escena.js con los demás personajes
    ("uniform float T,def;varying vec2 t;varying float l,x;", "uniform float T,def,ext,claro;uniform vec3 amb,bri,bor;varying vec3 lu;varying vec2 t;varying float l,x;"),
    ("t=u;o=p;kk=k;N=n;", "lu=vec3(l);if(ext>.5){float y=.6+.22*w.y+.34*max(0.,dot(w,normalize(vec3(-.4,.45,.8))));lu=mix(y*amb+bri*(.7+.22*w.y),vec3(y*1.06),claro)+bor*max(0.,dot(w,normalize(vec3(.75,.35,-.55))));}t=u;o=p;kk=k;N=n;"),
    ("varying vec2 t;varying float l,x;varying vec3 o,N,oj,kk;\n${COMUN}", "varying vec3 lu;varying vec2 t;varying float l,x;varying vec3 o,N,oj,kk;\n${COMUN}"),
    ("vec3 r=c*mix(l,1.,g);", "vec3 r=c*mix(lu,vec3(1),g);"),
    ("'s','msk'],AT=", "'s','msk','ext','claro','amb','bri','bor'],AT="),
    ("gl.uniform1f(g.U.gol,GG)}return g.U}", "gl.uniform1f(g.U.gol,GG);gl.uniform1f(g.U.ext,EX?1:0);if(EX){gl.uniform1f(g.U.claro,EX.claro);gl.uniform3fv(g.U.amb,EX.amb);gl.uniform3fv(g.U.bri,EX.bri);gl.uniform3fv(g.U.bor,EX.bor)}}return g.U}"),
    ("TT=0,GG=0,RJ=0;AT.forEach((k,i)=>gl.enableVertexAttribArray(i));", "TT=0,GG=0,RJ=0,EX=null;AT.forEach((k,i)=>gl.enableVertexAttribArray(i));"),
    # El WebGL de la isla y su cámara
    ("const gl=canvas.getContext(", "const gl=opciones.gl||canvas.getContext("),
    ("gl.viewport(0,0,an,al);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);", "EX=e.ext||null;if(EX){pr=null;for(let i=0;i<8;i++)i<4?gl.enableVertexAttribArray(i):gl.disableVertexAttribArray(i);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.CULL_FACE);gl.enable(gl.BLEND);mezcla()}else{gl.viewport(0,0,an,al);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)}"),
    ("TT=e.t||0;GG=", "if(EX){cam=new Float32Array(EX.pv);ojo=EX.ojo}TT=e.t||0;GG="),
    # La postura: escena.js manda dónde está cada articulación
    ("const t=TT,base=girar('y',e.rumbo),", "const t=TT,base=EX?EX.base:girar('y',e.rumbo),"),
    ("cuerpo=M(base,mover(0,", "cuerpo=EX?EX.cuerpo:M(base,mover(0,"),
    ("const P={to:M(torso,mover(0,6,0)),", "const P=EX?{to:M(EX.Q.to,mover(0,6,0)),ca:M(EX.Q.ca,mover(0,4,0)),bD:M(EX.Q.bD,mover(-ex,-4,0)),bI:M(EX.Q.bI,mover(ex,-4,0)),pD:M(EX.Q.pD,mover(0,-6,0)),pI:M(EX.Q.pI,mover(0,-6,0))}:{to:M(torso,mover(0,6,0)),"),
    ("vi:()=>M(mover(cuerpo[12],cuerpo[13],cuerpo[14]))", "vi:()=>M(mover(cuerpo[12],cuerpo[13],cuerpo[14]),escala(EX?EX.s:1))"),
    ("r[0]=r[5]=r[10]=1;", "r[0]=r[5]=r[10]=EX?EX.s:1;"),
    ("mezcla();gl.depthMask(true)}\n    },", "mezcla();gl.depthMask(true)}\n      if(EX){gl.disable(gl.BLEND);gl.activeTexture(gl.TEXTURE0)}},"),
    # Los cuerpos translúcidos dibujan primero las caras de atrás: sin devolver esto, la isla entera queda al revés
    ("cuerpoEntero();gl.disable(gl.CULL_FACE)}else", "cuerpoEntero();gl.cullFace(gl.BACK);gl.disable(gl.CULL_FACE)}else"),
]


def main(carpeta):
    c = Path(carpeta)
    m = (c / "motor.js").read_text("utf-8")
    for i, (a, b) in enumerate(MOTOR, 1):
        if m.count(a) != 1:
            sys.exit(f"ERROR: el arreglo {i} del motor aparece {m.count(a)} veces y debía ser una: {a[:70]}")
        m = m.replace(a, b)
    for n, t in {"motor": m, **{k: (c / f"{k}.js").read_text("utf-8") for k in ("mates", "ropa", "vivo")}}.items():
        (UI / f"cos-{n}.js").write_text(AVISO + t, "utf-8", newline="\n")
        print(f"ui/cos-{n}.js", len(t))
    # Los lotes (piezas hechas fuera que se suman al catálogo) van juntos en un archivo, tras vivo.js
    lotes = [c / "lote.js", *sorted((c / "lotes").glob("*.js"))]
    t = "\n".join(x.read_text("utf-8") for x in lotes)
    (UI / "cos-lotes.js").write_text(AVISO + t, "utf-8", newline="\n")
    print("ui/cos-lotes.js", len(t), [x.stem for x in lotes[1:]])


if __name__ == "__main__":
    main(sys.argv[1]) if len(sys.argv) == 2 else sys.exit(__doc__)
