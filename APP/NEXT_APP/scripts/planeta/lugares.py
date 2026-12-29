"""Arma lo que la página necesita para elegir un lugar: la costa del mundo y la lista de ciudades y comunas.

uso: python3 -I scripts/planeta/lugares.py <carpeta con los dos archivos de Natural Earth>
Bájalos de https://github.com/nvkelso/natural-earth-vector (dominio público): geojson/ne_110m_land.geojson y
geojson/ne_10m_populated_places.geojson. Las comunas salen de src/modules/mapa/datos/centros.json.
"""
import json, math, pathlib, sys

de, aqui = pathlib.Path(sys.argv[1]), pathlib.Path(__file__).resolve().parents[2]

# La costa, en décimas de grado: cada anillo es su primer punto y después cuánto se mueve. Con eso basta para un mapa del planeta.
anillos = []
for f in json.loads((de / "ne_110m_land.geojson").read_text())["features"]:
    g = f["geometry"]
    for poligono in [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]:
        puntos = [(round(x * 10), round(y * 10)) for x, y in poligono[0]]
        limpio = [p for i, p in enumerate(puntos) if i == 0 or p != puntos[i - 1]]
        if len(limpio) > 3 and max(y for _, y in limpio) > -600:
            anillos.append([v for i, (x, y) in enumerate(limpio) for v in ((x, y) if i == 0 else (x - limpio[i - 1][0], y - limpio[i - 1][1]))])
(aqui / "src/modules/planeta/datos/costa.json").write_text(json.dumps(anillos, separators=(",", ":")))

# Las comunas primero: el nombre chileno gana si se repite afuera. Después, capitales y ciudades de 100 mil o más, de la más poblada a la menos.
chile = json.loads((aqui / "src/modules/mapa/datos/centros.json").read_text())
lugares = [[n, "Chile", round(la, 2), round(lo, 2)] for _, n, la, lo in chile]
def km(a, b, c, d):
    r = math.radians
    return 6371 * 2 * math.asin(math.sqrt(math.sin(r(c - a) / 2) ** 2 + math.cos(r(a)) * math.cos(r(c)) * math.sin(r(d - b) / 2) ** 2))
ciudades = [f["properties"] for f in json.loads((de / "ne_10m_populated_places.geojson").read_text())["features"]]
ciudades = [p for p in ciudades if (p["POP_MAX"] or 0) >= 100_000 or p["FEATURECLA"].startswith("Admin-0 capital")]
nombres = json.loads((aqui / "scripts/planeta/paises.json").read_text())
faltan = sorted({p["ADM0NAME"] for p in ciudades} - nombres.keys())
if faltan:
    sys.exit(f"Sin nombre en español en scripts/planeta/paises.json: {faltan}")
for p in sorted(ciudades, key=lambda p: -(p["POP_MAX"] or 0)):
    pais = nombres[p["ADM0NAME"]]
    if pais == "Chile" and any(km(p["LATITUDE"], p["LONGITUDE"], l[2], l[3]) < 40 for l in lugares[: len(chile)]):
        continue
    lugares.append([p["NAME_ES"] or p["NAME"], pais, round(p["LATITUDE"], 2), round(p["LONGITUDE"], 2)])
(aqui / "public/planeta/lugares.json").write_text(json.dumps(lugares, ensure_ascii=False, separators=(",", ":")))
print(len(anillos), "anillos;", len(chile), "comunas y", len(lugares) - len(chile), "ciudades")
