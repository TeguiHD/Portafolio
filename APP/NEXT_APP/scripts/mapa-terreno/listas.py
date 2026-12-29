"""Contorno de Chile sacado de la cartografía del Censo 2024, y qué cuadros de 1° (Copernicus) y de 3° (WorldCover) lo tocan."""
import sys, json, math, os; sys.path.insert(0, '/t/pylib')
import pyarrow.parquet as pq, shapely
from shapely import wkb
if not os.path.exists('/t/datos/chile-ine.json'):
    t = pq.read_table('/t/crudos/ine/pq/Cartografia_censo2024_Pais_Regional.parquet', columns=['SHAPE']); partes = [shapely.make_valid(shapely.simplify(wkb.loads(g), .0005)) for g in t['SHAPE'].to_pylist()]
    json.dump(shapely.geometry.mapping(shapely.union_all(partes)), open('/t/datos/chile-ine.json', 'w'))
chile = shapely.geometry.shape(json.load(open('/t/datos/chile-ine.json'))); print('contorno', [round(v, 2) for v in chile.bounds], len(shapely.get_parts(chile)), 'polígonos', shapely.get_num_coordinates(chile), 'puntos', flush=True)
p = shapely.get_parts(chile); p = p[shapely.area(p) > 1e-6]; borde = shapely.union_all(shapely.buffer(shapely.simplify(p, .01), .13, quad_segs=2))  # 13 km más, para que la sombra no se corte en seco en la frontera
shapely.prepare(borde); x0, y0, x1, y1 = borde.bounds; print('con borde', [round(v, 2) for v in borde.bounds], flush=True)
toca = lambda a, b, q: borde.intersects(shapely.box(a, b, a+q, b+q))
uno = [f"Copernicus_DSM_COG_10_S{-b:02d}_00_W{-a:03d}_00_DEM" for b in range(math.floor(y0), math.ceil(y1)) for a in range(math.floor(x0), math.ceil(x1)) if toca(a, b, 1)]
tres = [f"ESA_WorldCover_10m_2021_v200_S{-b:02d}W{-a:03d}_Map" for b in range(math.floor(y0/3)*3, 0, 3) for a in range(math.floor(x0/3)*3, 0, 3) if toca(a, b, 3)]
open('/t/datos/lista-dem.txt', 'w').write('\n'.join(uno)+'\n'); open('/t/datos/lista-wc.txt', 'w').write('\n'.join(tres)+'\n'); print(len(uno), 'cuadros de altura,', len(tres), 'de WorldCover')
