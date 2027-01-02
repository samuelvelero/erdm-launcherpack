#!/usr/bin/env python3
"""Lo que los jugadores ven en el launcher (rama launcher o launcher-pruebas).

  launcher.py novedad "Título" "Texto"   añade una novedad (se guardan las 6 últimas)
  launcher.py ui                         publica los cambios de ui/ (sube su número de versión)
  launcher.py app Rincon.exe URL         anuncia un Rincon.exe nuevo, ya puesto en exe/ con su versión en el nombre
  launcher.py repartidos REPO            apunta todos los mods que el pack repartió alguna vez (así se
                                         distinguen de los que puso el jugador); correr tras cambiar mods
  launcher.py servidor IP:PUERTO         dirección del server para saber quién está jugando
Después: git commit y push. El launcher de cada jugador lo recoge al abrirse.
"""
import datetime, hashlib, json, re, subprocess, sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
ARCHIVO = RAIZ / "launcher.json"
MESES = "ene feb mar abr may jun jul ago sep oct nov dic".split()


def sha(b):
    return hashlib.sha256(b).hexdigest()


def main(orden, *a):
    d = json.loads(ARCHIVO.read_text("utf-8")) if ARCHIVO.exists() else {"novedades": []}
    if orden == "novedad":
        hoy = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=-5)))  # Lima
        d["novedades"] = [{"titulo": a[0], "texto": a[1], "fecha": f"{hoy.day} {MESES[hoy.month - 1]}"}] + d["novedades"][:5]
    elif orden == "ui":
        # hoy-pruebas.js hace de server para la pestaña Hoy: nunca llega a los jugadores
        rama = subprocess.run(["git", "branch", "--show-current"], cwd=RAIZ, capture_output=True, text=True).stdout.strip()
        archivos = {f.name: sha(f.read_bytes()) for f in sorted((RAIZ / "ui").iterdir()) if rama == "launcher-pruebas" or f.name != "hoy-pruebas.js"}
        if archivos != d.get("ui", {}).get("archivos"):
            d["ui"] = {"version": d.get("ui", {}).get("version", 0) + 1, "archivos": archivos}
    elif orden == "app":
        exe = Path(a[0]).read_bytes()
        version = re.findall(rb"P\x00r\x00o\x00d\x00u\x00c\x00t\x00V\x00e\x00r\x00s\x00i\x00o\x00n\x00\x00\x00(?:\x00\x00)?((?:[\d.]\x00)+)", exe)
        if not version:
            sys.exit("ERROR: no encuentro la versión dentro del .exe")
        if not a[1].startswith("https://github.com/samuelvelero/erdm-launcherpack/"):
            sys.exit("ERROR: el launcher solo acepta archivos de erdm-launcherpack")
        # La última versión del archivo es la de Rincon; antes van las de las DLL incrustadas
        d["app"] = {"version": version[-1].decode("utf-16-le"), "url": a[1], "sha256": sha(exe)}
    elif orden == "repartidos":
        def git(*x):
            return subprocess.run(["git", "-c", "core.quotepath=false", *x], cwd=a[0], capture_output=True, check=True).stdout.decode("utf-8", "replace")
        nombres = set(d.get("repartidos", []))
        nombres |= {l.split("/")[-1] for l in git("log", "--all", "--format=", "--name-only", "--", "mods").splitlines() if l.endswith(".jar")}
        nombres |= set(re.findall(r"^[+]filename\s*=\s*['\"](.+?\.jar)['\"]\s*$", git("log", "--all", "-p", "--format=", "--", "mods/*.pw.toml"), re.M))
        d["repartidos"] = sorted(nombres)
    elif orden == "servidor":
        d["servidor"] = a[0]
    else:
        sys.exit(__doc__)
    ARCHIVO.write_text(json.dumps(d, ensure_ascii=False, indent=2) + "\n", "utf-8", newline="\n")
    print(json.dumps({k: v for k, v in d.items() if k not in ("ui", "repartidos")}, ensure_ascii=False, indent=1), "\nui:", d.get("ui", {}).get("version"), " repartidos:", len(d.get("repartidos", [])))


if __name__ == "__main__":
    main(*sys.argv[1:]) if len(sys.argv) > 1 else sys.exit(__doc__)
