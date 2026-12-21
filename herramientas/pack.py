#!/usr/bin/env python3
"""Herramienta con la que Claude actualiza el Minecraft de los jugadores del Rincón.

Se usa sobre una copia del repo en la rama de un pack (main*, sofisticado*). No necesita Prism ni
packwiz: reescribe los .pw.toml, index.toml y pack.toml. Nada llega a nadie hasta el git push.

  pack.py --repo DIR estado                      qué lleva el pack
  pack.py --repo DIR version 26.3 --fabric 0.20.1 [--desde INDEX] [--quitar-sin-version]
                                                 cambia de Minecraft y busca cada mod para esa versión
  pack.py --repo DIR actualizar [mod ...]        sube mods a su última versión (todos si no se nombran)
  pack.py --repo DIR agregar SLUG [...]          añade mods, packs de recursos o shaders de Modrinth
  pack.py --repo DIR quitar NOMBRE [...]         quita mods
  pack.py --repo DIR propio JAR [--quita VIEJO]  mete un jar nuestro que no está en Modrinth
  pack.py --repo DIR probar [--cache DIR]        baja los mods y comprueba huellas y dependencias entre ellos
  pack.py --repo DIR validar                     comprueba que nada rompa a los jugadores

--desde INDEX usa primero los metadatos de una carpeta mods/.index de Prism (lo que Samuel ya probó).
"""
import argparse, concurrent.futures, datetime, hashlib, io, json, re, shutil, subprocess, sys, tomllib, zipfile
import urllib.error, urllib.parse, urllib.request
from pathlib import Path

API = "https://api.modrinth.com/v2/"
CARPETAS = {"mod": "mods", "resourcepack": "resourcepacks", "shader": "shaderpacks"}
ESTADO_LOCAL = {"erdm-perfil.txt", "erdm-estado.json", "erdm-reset-config.flag", "erdm-perfil-aplicado.txt", "erdm-pack-aplicado.txt"}
MESES = "ene feb mar abr may jun jul ago sep oct nov dic".split()


def error(texto):
    sys.exit("ERROR: " + texto)


def api(ruta, **q):
    url = API + ruta + ("?" + urllib.parse.urlencode({k: json.dumps(v) for k, v in q.items()}) if q else "")
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "packwiz-pack-tool"}), timeout=30) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return None
        raise


def comillas(s):
    return json.dumps(str(s), ensure_ascii=False)


class Pack:
    def __init__(self, dir):
        self.dir = Path(dir)
        if not (self.dir / "pack.toml").exists():
            error(f"{dir} no es un pack")
        self.toml = tomllib.loads((self.dir / "pack.toml").read_text("utf-8"))
        self.indice = {f["file"]: bool(f.get("metafile")) for f in tomllib.loads((self.dir / "index.toml").read_text("utf-8"))["files"]}
        self.mc, self.fabric = self.toml["versions"]["minecraft"], self.toml["versions"]["fabric"]

    def metas(self):
        for f in sorted(self.indice):
            if self.indice[f]:
                yield f, tomllib.loads((self.dir / f).read_text("utf-8"))

    def buscar(self, nombre):
        n = nombre.lower()
        for f, m in self.metas():
            if n in (Path(f).name[:-len(".pw.toml")].lower(), m["name"].lower(), m.get("update", {}).get("modrinth", {}).get("mod-id", "").lower()):
                return f, m
        error(f"no hay ningún '{nombre}' en el pack")

    def poner(self, ruta, m):
        if "url" in m["download"]:
            m["download"]["url"] = m["download"]["url"].replace(" ", "%20")
        lineas = [f"filename = {comillas(m['filename'])}", f"name = {comillas(m['name'])}", f"side = {comillas(m['side'])}", "", "[download]"]
        lineas += [f"{k} = {comillas(m['download'][k])}" for k in ("hash", "hash-format", "mode", "url") if k in m["download"]]
        u = m.get("update", {}).get("modrinth")
        if u:
            lineas += ["", "[update.modrinth]", f"mod-id = {comillas(u['mod-id'])}", f"version = {comillas(u['version'])}"]
        (self.dir / ruta).parent.mkdir(exist_ok=True)
        (self.dir / ruta).write_text("\n".join(lineas) + "\n", "utf-8", newline="\n")
        self.indice[ruta] = True

    def sacar(self, ruta):
        (self.dir / ruta).unlink(missing_ok=True)
        self.indice.pop(ruta, None)

    def guardar(self):
        hoy = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=-5)))  # Lima
        salida = ['hash-format = "sha256"']
        for f in sorted(self.indice):
            h = hashlib.sha256((self.dir / f).read_bytes()).hexdigest()
            salida += ["", "[[files]]", f"file = {comillas(f)}", f'hash = "{h}"'] + (["metafile = true"] if self.indice[f] else [])
        texto = "\n".join(salida) + "\n"
        (self.dir / "index.toml").write_text(texto, "utf-8", newline="\n")
        # "version" es la fecha que los jugadores ven en el launcher
        (self.dir / "pack.toml").write_text(
            f'name = {comillas(self.toml["name"])}\nauthor = {comillas(self.toml["author"])}\n'
            f'version = "{hoy.day} {MESES[hoy.month - 1]} {hoy.year}"\npack-format = "packwiz:1.1.0"\n\n'
            f'[index]\nfile = "index.toml"\nhash-format = "sha256"\nhash = "{hashlib.sha256(texto.encode()).hexdigest()}"\n\n'
            f'[versions]\nfabric = "{self.fabric}"\nminecraft = "{self.mc}"\n', "utf-8", newline="\n")


# ------------------------------------------------------------------ Modrinth
def mejor_version(pid, mc, carpeta):
    """La última versión para ese Minecraft: estable si la hay, si no beta, si no alpha."""
    q = {"game_versions": [mc]}
    if carpeta == "mods":
        q["loaders"] = ["fabric"]
    vs = api(f"project/{pid}/version", **q) or []
    for tipo in ("release", "beta", "alpha"):
        de_tipo = [v for v in vs if v["version_type"] == tipo]
        if de_tipo:
            return max(de_tipo, key=lambda v: v["date_published"])
    return None


def aplicar(m, v):
    a = next((f for f in v["files"] if f["primary"]), v["files"][0])
    m["filename"] = a["filename"]
    m["download"] = {"hash": a["hashes"]["sha512"], "hash-format": "sha512", "mode": "url", "url": a["url"]}
    m["update"] = {"modrinth": {"mod-id": v["project_id"], "version": v["id"]}}
    return m


def lado(p):
    c, s = p.get("client_side") != "unsupported", p.get("server_side") != "unsupported"
    return "both" if c and s else "server" if s else "client"


def faltan_dependencias(pack, versiones):
    ids = {m["update"]["modrinth"]["mod-id"] for _, m in pack.metas() if "modrinth" in m.get("update", {})}
    for nombre, v in versiones:
        for d in v.get("dependencies", []):
            if d["dependency_type"] == "required" and d["project_id"] and d["project_id"] not in ids:
                p = api("project/" + d["project_id"])
                print(f"  FALTA dependencia: {nombre} necesita {p['slug']}  ->  agregar {p['slug']}")


# ------------------------------------------------------------------ órdenes
def estado(pack, a):
    print(f"{pack.toml['name']}  Minecraft {pack.mc}  Fabric {pack.fabric}  ({pack.toml['version']})")
    for f, m in pack.metas():
        print(f"  {f[:-8]:48} {m['filename']}")
    for f in sorted(pack.indice):
        if f.endswith((".jar", ".zip")):
            print(f"  {f:48} (propio)")


def version(pack, a):
    pack.mc = a.minecraft
    if a.fabric:
        pack.fabric = a.fabric
    previos = {}
    if a.desde:
        for f in Path(a.desde).glob("*.pw.toml"):
            m = tomllib.loads(f.read_text("utf-8"))
            if "modrinth" in m.get("update", {}):
                previos[m["update"]["modrinth"]["mod-id"]] = m
    sin, cambios = [], []
    for ruta, m in list(pack.metas()):
        u = m.get("update", {}).get("modrinth")
        carpeta = ruta.split("/")[0]
        if not u:
            sin.append((ruta, "no viene de Modrinth"))
            continue
        if carpeta != "mods":
            # Un pack de recursos viejo sigue sirviendo, y si cambia de nombre el jugador que lo tenía
            # activado lo pierde. Se suben a mano con "actualizar <nombre>".
            continue
        p = previos.get(u["mod-id"])
        if p:
            lado_ok = p.get("side") if p.get("side") in ("client", "server", "both") else m["side"]
            if carpeta == "mods" and pack.mc not in p.get("x-prismlauncher-mc-versions", [pack.mc]):
                print(f"  ojo: {p['filename']} no se declara para {pack.mc}, pero es el que usa Samuel")
            if p["filename"] != m["filename"]:
                print(f"  {m['filename']}  ->  {p['filename']}")
            pack.poner(ruta, {**p, "name": m["name"], "side": lado_ok})
            continue
        if a.sin_red:
            sin.append((ruta, "no está en --desde"))
            continue
        v = mejor_version(u["mod-id"], pack.mc, carpeta)
        if not v:
            sin.append((ruta, f"sin versión para {pack.mc}"))
        elif v["id"] != u["version"]:
            viejo = m["filename"]
            pack.poner(ruta, aplicar(m, v))
            cambios.append((m["name"], v))
            print(f"  {viejo}  ->  {m['filename']}  ({v['version_type']})")
    for ruta, motivo in sin:
        if a.quitar_sin_version:
            pack.sacar(ruta)
        print(f"  {'QUITADO' if a.quitar_sin_version else 'PENDIENTE'} {ruta}: {motivo}")
    if cambios:
        faltan_dependencias(pack, cambios)
    pack.guardar()


def actualizar(pack, a):
    lista = [pack.buscar(n) for n in a.mods] if a.mods else list(pack.metas())
    cambios = []
    for ruta, m in lista:
        u = m.get("update", {}).get("modrinth")
        v = u and mejor_version(u["mod-id"], pack.mc, ruta.split("/")[0])
        if not v or v["id"] == u["version"]:
            continue
        actual = api("version/" + u["version"])
        if actual and actual["date_published"] >= v["date_published"]:
            continue  # tenemos una beta más nueva que la última estable: no retroceder
        viejo = m["filename"]
        pack.poner(ruta, aplicar(m, v))
        cambios.append((m["name"], v))
        print(f"  {viejo}  ->  {m['filename']}")
    if not cambios:
        print("  Todo estaba al día.")
        return
    faltan_dependencias(pack, cambios)
    pack.guardar()


def agregar(pack, a):
    nuevos = []
    for slug in a.mods:
        p = api("project/" + slug) or error(f"'{slug}' no existe en Modrinth")
        carpeta = CARPETAS.get(p["project_type"]) or error(f"{slug} es un {p['project_type']}")
        v = mejor_version(p["id"], pack.mc, carpeta) or error(f"{p['title']} no tiene versión para {pack.mc}")
        m = aplicar({"name": p["title"], "side": lado(p)}, v)
        pack.poner(f"{carpeta}/{p['slug']}.pw.toml", m)
        nuevos.append((p["title"], v))
        print(f"  + {m['filename']}  ({v['version_type']})")
    faltan_dependencias(pack, nuevos)
    pack.guardar()


def quitar(pack, a):
    for n in a.mods:
        ruta = n if n in pack.indice else pack.buscar(n)[0]
        pack.sacar(ruta)
        print("  - " + ruta)
        permitir(pack, ruta, False)
    pack.guardar()


def permitir(pack, ruta, si):
    """Los jars propios son excepciones declaradas en tres archivos del pack; se mantienen en sintonía."""
    for nombre in (".gitignore", ".packwizignore"):
        f = pack.dir / nombre
        lineas = [l for l in f.read_text("utf-8").splitlines() if l.strip() != "!/" + ruta]
        if si:
            lineas.append("!/" + ruta)
        f.write_text("\n".join(lineas) + "\n", "utf-8", newline="\n")
    f = pack.dir / "actualizar-pack.ps1"
    crudo = f.read_bytes().decode("utf-8")
    fin = "\r\n" if "\r\n" in crudo else "\n"
    limpio = "".join(l for l in crudo.splitlines(True) if l.strip().rstrip(",") != f"'{ruta}'")
    if si:
        limpio = limpio.replace("$binariosPermitidos = @(" + fin, "$binariosPermitidos = @(" + fin + f"    '{ruta}'," + fin, 1)
    limpio = re.sub(r"',(\s*\r?\n\))", r"'\1", limpio)  # sin coma tras el último
    f.write_bytes(limpio.encode("utf-8"))


def propio(pack, a):
    origen = Path(a.jar)
    # Sin '+' en el nombre: hay proxies que lo convierten en espacio y el archivo no se encuentra
    ruta = f"{a.carpeta}/{origen.name.replace('+', '-')}"
    for viejo in a.quita or []:
        if viejo not in pack.indice:
            error(f"{viejo} no está en el pack")
        pack.sacar(viejo)
        permitir(pack, viejo, False)
        print("  - " + viejo)
    shutil.copyfile(origen, pack.dir / ruta)
    pack.indice[ruta] = False
    permitir(pack, ruta, True)
    pack.guardar()
    print("  + " + ruta)


def validar(pack, a):
    mal = []
    idx = (pack.dir / "index.toml").read_bytes()
    if tomllib.loads((pack.dir / "pack.toml").read_text("utf-8"))["index"]["hash"] != hashlib.sha256(idx).hexdigest():
        mal.append("pack.toml no coincide con index.toml")
    git = subprocess.run(["git", "-c", "core.quotepath=false", "ls-files", "--cached", "--others", "--exclude-standard"], cwd=pack.dir, capture_output=True, text=True, check=True)
    en_repo = set(git.stdout.splitlines())
    for f in tomllib.loads(idx.decode("utf-8"))["files"]:
        ruta = pack.dir / f["file"]
        if f["file"] in ESTADO_LOCAL:
            mal.append(f"{f['file']}: estado de un jugador, pisaría el de todos")
        if not ruta.exists() or f["file"] not in en_repo:
            mal.append(f"{f['file']}: está en el índice pero no en el repo (404)")
        elif hashlib.sha256(ruta.read_bytes()).hexdigest() != f["hash"]:
            mal.append(f"{f['file']}: huella vieja")
    destinos, ids = {}, {}
    for f, m in pack.metas():
        if m.get("side") not in (None, "client", "server", "both"):
            mal.append(f"{f}: side = '{m['side']}' (aborta la descarga de todos)")
        if not m["download"].get("url", "").startswith("https://"):
            mal.append(f"{f}: sin dirección de descarga")
        d = f.split("/")[0] + "/" + m["filename"]
        if d in destinos or d in pack.indice:
            mal.append(f"{f}: repite {d}")
        destinos[d] = f
        i = m.get("update", {}).get("modrinth", {}).get("mod-id")
        if i and i in ids:
            mal.append(f"{f}: mismo mod que {ids[i]}")
        ids[i] = f
    for f in en_repo:
        if f.startswith(("mods/", "resourcepacks/", "shaderpacks/")) and f not in pack.indice and (pack.dir / f).exists() and f not in destinos:
            mal.append(f"{f}: está en el repo pero nadie lo recibe")
    print("\n".join("  MAL " + x for x in mal) or f"  Bien: {len(pack.indice)} archivos, Minecraft {pack.mc}, Fabric {pack.fabric}")
    sys.exit(1 if mal else 0)


# ------------------------------------------------------------------ dependencias entre jars
def orden_version(v):
    """Clave para comparar versiones como Fabric: '-' marca una previa, que va antes que la final."""
    v = v.split("+")[0]
    base, guion, previa = v.partition("-")
    nums = [int(x) if x.isdigit() else 0 for x in base.split(".")]
    while nums and nums[-1] == 0:
        nums.pop()
    trozos = [(0, int(x), "") if x.isdigit() else (1, 0, x) for x in re.split(r"[.]", previa)] if previa else []
    return nums, 0 if guion else 1, trozos


def cumple(v, regla):
    """¿La versión v cumple la regla de fabric.mod.json? (una lista es 'cualquiera de estas')"""
    if isinstance(regla, list):
        return any(cumple(v, r) for r in regla)
    for r in regla.split():
        op, n = re.match(r"(>=|<=|>|<|=|~|\^)?(.*)", r).groups()
        if n in ("*", ""):
            continue
        if op is None and re.search(r"\.[x*]$", n, re.I):
            op, n = "~", re.sub(r"(\.[x*])+$", "", n, flags=re.I)
        a, b = orden_version(v), orden_version(n)
        if op in ("~", "^"):
            partes = [int(x) for x in re.split(r"[-+]", n)[0].split(".") if x.isdigit()]
            corte = 1 if op == "^" else min(2, len(partes))
            tope = partes[:corte]
            tope[-1] += 1
            bien = a >= b and a[0] < tope
        else:
            bien = {">=": a >= b, "<=": a <= b, ">": a > b, "<": a < b, "=": a == b, None: a == b}[op]
        if not bien:
            return False
    return True


def leer_jar(datos, origen, mods):
    with zipfile.ZipFile(io.BytesIO(datos)) as z:
        try:
            j = json.loads(z.read("fabric.mod.json").decode("utf-8-sig"), strict=False)
        except KeyError:
            return
        for i in [j["id"]] + j.get("provides", []):
            if i not in mods or orden_version(j["version"]) > orden_version(mods[i][0]):
                mods[i] = (j["version"], j, origen)
        for n in j.get("jars", []):
            leer_jar(z.read(n["file"]), origen, mods)


def probar(pack, a):
    cache = Path(a.cache)
    cache.mkdir(parents=True, exist_ok=True)
    mods, mal = {}, []

    def bajar(par):
        f, m = par
        d = cache / m["download"]["hash"]
        if not d.exists():
            with urllib.request.urlopen(urllib.request.Request(m["download"]["url"], headers={"User-Agent": "packwiz-pack-tool"}), timeout=120) as r:
                b = r.read()
            if hashlib.new(m["download"]["hash-format"], b).hexdigest() != m["download"]["hash"]:
                return f, None
            d.write_bytes(b)
        return f, d.read_bytes()

    with concurrent.futures.ThreadPoolExecutor(6) as hilos:
        for f, b in hilos.map(bajar, pack.metas()):
            if b is None:
                mal.append(f"{f}: la descarga no coincide con su huella")
            elif f.startswith("mods/"):
                leer_jar(b, f, mods)
    for f in pack.indice:
        if f.startswith("mods/") and f.endswith(".jar"):
            leer_jar((pack.dir / f).read_bytes(), f, mods)
    base = {"minecraft": pack.mc, "fabricloader": pack.fabric, "java": "25"}
    vistos = set()
    for v, j, origen in mods.values():
        for clave, debe in (("depends", True), ("breaks", False)):
            for d, regla in j.get(clave, {}).items():
                tiene = base.get(d) or (mods[d][0] if d in mods else None)
                if d == "mixinextras" or (tiene is None and not debe):
                    continue  # mixinextras viene dentro de Fabric Loader
                if (tiene is not None and cumple(tiene, regla)) != debe:
                    aviso = f"{origen}: {j['id']} {v} {'necesita' if debe else 'choca con'} {d} {regla}, y hay {tiene or 'nada'}"
                    if aviso not in vistos:
                        vistos.add(aviso)
                        mal.append(aviso)
    print("\n".join("  MAL " + x for x in mal) or f"  Bien: {len(mods)} mods (contando los que van dentro de otros) se llevan entre sí")
    sys.exit(1 if mal else 0)


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--repo", default=".")
    s = p.add_subparsers(dest="orden", required=True)
    s.add_parser("estado").set_defaults(f=estado)
    s.add_parser("validar").set_defaults(f=validar)
    o = s.add_parser("probar"); o.set_defaults(f=probar); o.add_argument("--cache", default=str(Path.home() / ".cache/rincon-pack"))
    v = s.add_parser("version"); v.set_defaults(f=version)
    v.add_argument("minecraft"); v.add_argument("--fabric"); v.add_argument("--desde"); v.add_argument("--quitar-sin-version", action="store_true")
    v.add_argument("--sin-red", action="store_true", help="usa solo --desde, sin preguntar a Modrinth")
    for nombre, f, n in (("actualizar", actualizar, "*"), ("agregar", agregar, "+"), ("quitar", quitar, "+")):
        o = s.add_parser(nombre); o.set_defaults(f=f); o.add_argument("mods", nargs=n)
    o = s.add_parser("propio"); o.set_defaults(f=propio)
    o.add_argument("jar"); o.add_argument("--quita", action="append"); o.add_argument("--carpeta", default="mods")
    a = p.parse_args()
    a.f(Pack(a.repo), a)


if __name__ == "__main__":
    main()
