"""Planos de evacuación por tsunami de SENAPRED, un archivo por comuna, para que la página calcule en el teléfono si alguien está adentro.

  TALLER=~/carpeta CAPAS=~/salida G=scripts/emergencia scripts/mapa-terreno/gdal.sh python3 -I /g/planos.py

En /t/crudos/tsunami/{0,1,3} van los puntos de encuentro, las vías de evacuación y las áreas tal como las entrega el servicio (scripts/mapa-terreno/arcgis.py).
En la capa, 31 huecos llegan como polígonos sueltos encima del área: en cada ficha, lo que queda debajo de dos polígonos está afuera (regla par-impar).
Entre fichas de una misma comuna no hay huecos: se suman. Coordenadas a 0,00001° (1 m), como texto con diferencias (el formato de líneas de Google).
"""
import collections, glob, gzip, json, os, sys; sys.path[:0] = ['/t/pylib']
import shapely
from shapely.geometry import shape

def lee(capa):
    for a in sorted(glob.glob(f'/t/crudos/tsunami/{capa}/*.json.gz')):
        for f in json.load(gzip.open(a))['features']:
            if f['geometry']: yield f

def limpio(v):
    v = ' '.join(str(v or '').split())
    return None if not v or v == 'None' or 'marca de posic' in v.lower() else v

def numero(v):
    v, s = (~(v << 1) if v < 0 else v << 1), ''
    while v >= 32: s += chr((32 | v & 31) + 63); v >>= 5
    return s + chr(v + 63)

def linea(coords):
    s, a, b, antes = '', 0, 0, None
    for lo, la in coords:
        y, x = round(la * 1e5), round(lo * 1e5)
        if (y, x) == antes: continue
        s += numero(y - a) + numero(x - b); a, b, antes = y, x, (y, x)
    return s

def plano(g):
    """Los anillos de una ficha con la regla par-impar."""
    r = shapely.Polygon()
    for p in shapely.get_parts(g):
        for anillo in [p.exterior, *p.interiors]: r = r.symmetric_difference(shapely.make_valid(shapely.Polygon(anillo)))
    return r

areas, vias, nombres = collections.defaultdict(list), collections.defaultdict(list), {}
for f in lee(3):
    p = f['properties']; cut = str(p['cut']).zfill(5); areas[cut].append(plano(shape(f['geometry']))); nombres[cut] = limpio(p['comuna'])
for f in lee(1):
    for l in shapely.get_parts(shape(f['geometry'])): vias[str(f['properties']['cine_com']).zfill(5)].append(linea([c[:2] for c in l.coords]))
puntos = []
for f in lee(0):
    p = f['properties']; g = shape(f['geometry']); g = g.geoms[0] if g.geom_type == 'MultiPoint' else g
    puntos.append([round(g.y, 5), round(g.x, 5), str(p['cine_com']).zfill(5), limpio(p['nombre_pe'])]); nombres.setdefault(puntos[-1][2], limpio(p['nom_com']))
puntos.sort(key=lambda p: (p[2], -p[0], p[1]))
os.makedirs('/salida/evacuacion', exist_ok=True); indice, bytes_ = [], 0
con = collections.Counter(p[2] for p in puntos)
for cut in sorted(areas):
    u = shapely.unary_union(areas[cut]); ps = [p for p in shapely.get_parts(u) if p.geom_type == 'Polygon' and p.area > 0]
    d = {'c': cut, 'n': nombres[cut], 'anillos': [linea(list(a.coords)[:-1]) for p in ps for a in [p.exterior, *p.interiors]], 'vias': vias.pop(cut, [])}
    t = json.dumps(d, ensure_ascii=False, separators=(',', ':')); open(f'/salida/evacuacion/{cut}.json', 'w').write(t); bytes_ += len(t)
    x0, y0, x1, y1 = u.bounds; indice.append([cut, nombres[cut], *[round(v, 4) for v in (y0, x0, y1, x1)], con[cut]])
indice += [[c, nombres[c], None, None, None, None, n] for c, n in sorted(con.items()) if c not in areas]
json.dump({'edicion': '2026-10-29', 'comunas': indice, 'puntos': puntos}, open('/salida/evacuacion/indice.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('vías en comunas sin área:', {nombres.get(k, k): len(v) for k, v in vias.items()})
print(len(areas), 'comunas con área,', len(puntos), 'puntos;', bytes_, 'bytes en áreas; índice', os.path.getsize('/salida/evacuacion/indice.json'))
print('área sin punto:', [nombres[c] for c in areas if not con[c]], 'punto sin área:', [nombres[c] for c in con if c not in areas])
