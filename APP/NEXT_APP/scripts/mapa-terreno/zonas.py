"""Zonas dibujadas (teselas vectoriales MVT en PMTiles): evacuación por tsunami y áreas protegidas. Uso: gdal.sh python3 -I /g/zonas.py"""
import sys, glob, gzip, json, os, struct, time; sys.path[:0] = ['/g', '/t/pylib']
from osgeo import gdal, ogr, osr; import shapely
from shapely.geometry import shape, mapping
gdal.UseExceptions(); wgs = osr.SpatialReference(); wgs.ImportFromEPSG(4326); wgs.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
def lee(c):
    for a in sorted(glob.glob(f'/t/crudos/{c}/*.json.gz')):
        for f in json.load(gzip.open(a))['features']:
            if f['geometry']: yield f
limpio = lambda v: ' '.join(str(v).split()) if v not in (None, '') and str(v).strip() and 'marca de posic' not in str(v).lower() else None
def ralea(g, z):
    """Contorno para un zoom: sin los detalles menores que medio píxel ni las partes y huecos menores que un píxel (Kawésqar trae 18.981 islotes). Siempre queda al menos la parte mayor."""
    if not g.geom_type.endswith('Polygon'): return g
    px = 360/256/2**z; ps = sorted(shapely.get_parts(g), key=lambda p: -p.area); ps = [p for i, p in enumerate(ps) if i == 0 or p.area > px*px]
    ps = [shapely.simplify(shapely.Polygon(p.exterior, [h for h in p.interiors if shapely.Polygon(h).area > px*px]), px/2 if z < 10 else px/4) for p in ps]
    # cada parte se repara y se guarda por separado: juntas, las 18.981 de Kawésqar agotan la memoria
    ps = [q for p in ps for q in shapely.get_parts(p if p.is_valid else shapely.make_valid(p)) if q.geom_type == 'Polygon' and not q.is_empty]; return shapely.MultiPolygon(ps)
def escribe(salida, capas, zmin, zmax, nombre, **op):
    m = gdal.GetDriverByName('MEM').Create('', 0, 0, 0, 0); conf = {}
    for n, fs, tipo, a, b in [(f'{n}{z}', [(q, p) for g, p in fs for q in shapely.get_parts(ralea(g, z))], tipo, z, z) if n == 'area' else (n, fs, tipo, a, b) for n, (fs, tipo, a, b) in capas.items() for z in (range(a, b+1) if n == 'area' else [0])]:
        c = m.CreateLayer(n, wgs, tipo); ks = sorted({k for _, p in fs for k in p}); conf[n] = {'target_name': n.rstrip('0123456789'), 'minzoom': a, 'maxzoom': b}
        for k in ks: c.CreateField(ogr.FieldDefn(k, ogr.OFTInteger if all(isinstance(p.get(k), int) or p.get(k) is None for _, p in fs) else ogr.OFTString))
        for g, p in fs:
            f = ogr.Feature(c.GetLayerDefn()); f.SetGeometry(ogr.CreateGeometryFromWkb(shapely.to_wkb(g)))
            for k in ks:
                if p.get(k) is not None: f.SetField(k, p[k])
            c.CreateFeature(f)
    d = '/salida/'+salida
    if os.path.exists(d): gdal.Unlink(d)
    r = gdal.VectorTranslate(d, m, format='PMTiles', datasetCreationOptions=[f'MINZOOM={zmin}', f'MAXZOOM={zmax}', 'CONF='+json.dumps(conf), 'NAME='+nombre, 'MAX_SIZE=500000', 'MAX_FEATURES=200000', 'BUFFER=64']+[f'{k}={v}' for k, v in op.items()]); r = None
    b = open(d, 'rb').read(200); print(salida, os.path.getsize(d), 'bytes; teselas', struct.unpack('<Q', b[72:80])[0], '; compresión', b[98], flush=True)
que = sys.argv[1:] or ['tsunami', 'protegidas']
if 'tsunami' in que:
    pe = [(shape(f['geometry']), {'n': limpio(f['properties']['nombre_pe']), 'c': limpio(f['properties']['nom_com']), 's': limpio(f['properties']['sector']), 'id': f['properties']['name']}) for f in lee('tsunami/0')]
    via = [(shape(f['geometry']), {'n': limpio(f['properties']['nombre_ve'])}) for f in lee('tsunami/1')]; lim = [(shape(f['geometry']), {'f': limpio(f['properties']['fuente'])}) for f in lee('tsunami/2')]
    area = [(shape(f['geometry']), {'s': limpio(f['properties']['sector']), 'c': limpio(f['properties']['comuna'])}) for f in lee('tsunami/3')]
    print('comunas con área a evacuar', len({p['c'] for _, p in area}), 'superficie (grados²)', round(sum(g.area for g, _ in area), 4))
    escribe('tsunami.pmtiles', {'area': (area, ogr.wkbUnknown, 5, 12), 'limite': (lim, ogr.wkbUnknown, 10, 12), 'via': (via, ogr.wkbUnknown, 11, 12), 'encuentro': (pe, ogr.wkbPoint, 11, 12)}, 5, 12, 'Evacuación por tsunami')
if 'protegidas' in que:
    A = []
    for f in lee('sinap-simple'):
        p = f['properties']
        if p['vigente'] != 'SI': continue
        h = p['Sup_Dec_ha']; A.append((shape(f['geometry']), {'n': limpio(p['Nombre']), 'k': limpio(p['Categoría']), 'a': int(p['Año_Creac']) if p['Año_Creac'] else None, 'd': limpio(p['Norma_Crea']), 'h': limpio(p['Sup_Dec__L'])}))
    A.sort(key=lambda t: -t[0].area); print(len(A), 'áreas vigentes; caja', [round(v, 2) for v in shapely.total_bounds([g for g, _ in A])], flush=True)
    escribe('protegidas.pmtiles', {'area': (A, ogr.wkbUnknown, 3, 10)}, 3, 10, 'Áreas protegidas')
