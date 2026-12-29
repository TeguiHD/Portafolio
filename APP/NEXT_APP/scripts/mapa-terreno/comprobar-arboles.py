"""Elige 20 celdas al azar por clase y baja un recorte Sentinel-2 de verano para mirarlas. Uso: RED=1 gdal.sh python3 -I /g/comprobar-arboles.py [sin-clasificar | segunda]
Los recortes son de Copernicus Sentinel-2 (AWS Open Data), sin cuenta; la búsqueda es del catálogo público Earth Search."""
import sys, json, urllib.request, os; sys.path[:0] = ['/g', '/t/pylib']
import numpy as np; from osgeo import gdal; from PIL import Image, ImageDraw; from comun import *
gdal.UseExceptions(); [gdal.SetConfigOption(*k) for k in (('GDAL_DISABLE_READDIR_ON_OPEN', 'EMPTY_DIR'), ('CPL_VSIL_CURL_ALLOWED_EXTENSIONS', '.tif'), ('AWS_NO_SIGN_REQUEST', 'YES'))]
arb, bos, chi = Malla('arboles-pct'), Malla('bosque'), Malla('chile'); QUE = sys.argv[1] if len(sys.argv) > 1 else ''; MAS = QUE == 'sin-clasificar'; rng = np.random.default_rng({'': 2027, 'sin-clasificar': 2028, 'segunda': 2029}[QUE]); B = [tuple(b) for b in json.load(open('/t/datos/bloques.json'))['chile']];
PIDE = {'norte': 8, 'sur': 8} if MAS else {'nativo': 5, 'plantación': 5, 'árboles sin clasificar': 2, 'sin árboles': 8}; sale = {k: [] for k in PIDE}; F = f'/t/datos/puntos-arboles{QUE and "-"+QUE}.json'; D = f'/t/arboles{QUE and "-"+QUE}'; os.makedirs(D, exist_ok=True)
if not os.path.exists(F):
    while any(len(sale[k]) < n for k, n in PIDE.items()):
        b = B[rng.integers(len(B))]; y, x = rng.integers(0, 1024, 2); p = int(arb.m[b][y, x])-1; k = int(bos.m[b][y, x])
        if chi.m[b][y, x] == 0 or p < 0: continue
        cl = 'sin árboles' if p < 10 else {1: 'nativo', 2: 'plantación', 0: 'árboles sin clasificar'}.get(k)
        if MAS: cl = None if cl != 'árboles sin clasificar' else 'norte' if px_lat((b[0]*1024+int(y))+Y0*256) > -40 else 'sur'
        if QUE == 'segunda' and cl == 'árboles sin clasificar' and px_lat((b[0]*1024+int(y))+Y0*256) < -42: continue
        if not cl or len(sale[cl]) >= PIDE[cl] or (cl != 'sin árboles' and p < 40): continue
        gy, gx = b[0]*1024+int(y), b[1]*1024+int(x); la, lo = float(px_lat(gy+.5+Y0*256)), float((gx+.5+X0*256)/(256*2**Z)*360-180)
        if cl == 'sin árboles' and la < -47 and len([q for q in sale[cl] if q['la'] < -47]) >= 2: continue
        sale[cl].append({'la': round(la, 5), 'lo': round(lo, 5), 'arboles': p, 'clase': cl})
    P = sum(sale.values(), []); json.dump([P[i] for i in rng.permutation(len(P))] if QUE == 'segunda' else P, open(F, 'w'), ensure_ascii=False)  # la segunda va barajada, para mirarla sin saber la clase
P = json.load(open(F))
for i, q in enumerate(P):
    f = f'{D}/{i:02d}.png'
    if os.path.exists(f): continue
    try:
        c = {'collections': ['sentinel-2-l2a'], 'intersects': {'type': 'Point', 'coordinates': [q['lo'], q['la']]}, 'datetime': '2020-11-15T00:00:00Z/2022-03-31T00:00:00Z', 'query': {'eo:cloud_cover': {'lt': 25}}, 'sortby': [{'field': 'properties.eo:cloud_cover', 'direction': 'asc'}], 'limit': 6}
        r = json.load(urllib.request.urlopen(urllib.request.Request('https://earth-search.aws.element84.com/v1/search', json.dumps(c).encode(), {'User-Agent': 'revision-portafolio/1.0', 'Content-Type': 'application/json'}), timeout=60)); hecho = False
        for it in r['features']:
            def corta(a, n):
                u = it['assets'][a]['href'].replace('s3://sentinel-cogs/', 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/'); s = gdal.Open('/vsicurl/'+u); d = gdal.Warp('', s, format='MEM', dstSRS=f"+proj=aeqd +lat_0={q['la']} +lon_0={q['lo']} +datum=WGS84", outputBounds=(-900, -900, 900, 900), width=360, height=360, resampleAlg='cubic'); return d.ReadAsArray()
            v = corta('visual', 3)
            if (v.sum(0) == 0).mean() > .2: continue
            n = corta('nir', 1).astype(float); rj = corta('red', 1).astype(float); g = corta('green', 1).astype(float); e = lambda a, m: np.clip(a/m*255, 0, 255).astype(np.uint8); fc = np.dstack([e(n, 4500), e(rj, 2500), e(g, 2200)]); im = Image.new('RGB', (724, 360)); im.paste(Image.fromarray(np.moveaxis(np.clip(v*1.25, 0, 255).astype(np.uint8), 0, 2)), (0, 0)); im.paste(Image.fromarray(fc), (364, 0)); d = ImageDraw.Draw(im); lado = metros_px(lat_px(q['la']))/5/2
            for ox in (180, 544): d.rectangle((ox-lado, 180-lado, ox+lado, 180+lado), outline=(255, 255, 0), width=1)
            d.text((6, 6), str(i), fill=(255, 255, 0)); im.save(f); q['escena'] = it['id']; hecho = True; print(i, it['id'], flush=True); break
        if not hecho: print(i, 'sin escena buena')
    except Exception as e: print(i, 'falló', repr(e)[:200], flush=True)
json.dump(P, open(F, 'w'), ensure_ascii=False)
