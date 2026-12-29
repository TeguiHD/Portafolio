"""Población: WorldPop y la malla propia contra el Censo 2024 por comuna, el reparto rural contra las entidades, y la gente a 5 km contra los polígonos. Uso: LEER=carpeta-de-worldpop gdal.sh python3 -I /g/comprobar-gente.py [comunas] [rural] [cinco]"""
import sys, csv, json, collections; sys.path[:0] = ['/g', '/t/pylib']
import numpy as np, shapely, pyarrow.parquet as pq; from osgeo import gdal, ogr; from comun import *
gdal.UseExceptions(); PQ = '/t/crudos/ine/pq/Cartografia_censo2024_Pais_'; que = sys.argv[1:] or ['comunas', 'rural', 'cinco']; C = NX*256; G = np.load('/t/datos/gente.npz'); cel, per = G['celda'], G['personas'].astype(float); gy, gx = cel//C, cel % C
m = lambda v: f'mediana {np.median(v):.1f} %, percentil 90 {np.percentile(v, 90):.1f} %'
if 'comunas' in que:
    T = collections.defaultdict(lambda: [0, 0, 0, '']); f = csv.DictReader(open('/t/crudos/ine/zl/Base_zona_localidad_CPV24.csv', encoding='utf-8-sig'), delimiter=';')
    for x in f: t = T[x['CUT'].zfill(5)]; n = int(float(x['n_per'] or 0)); t[0] += n; t[1] += n*(x['AREA_C'] == '2'); t[2] += n*(x['CONTENEDOR_COMUNAL'] != '0'); t[3] = x['COMUNA']
    print('censo', sum(t[0] for t in T.values()), 'en', len(T), 'comunas; sin manzana ni entidad (operativos especiales y situación de calle)', sum(t[2] for t in T.values()))
    a = pq.read_table(PQ+'Comunal.parquet', columns=['CUT', 'SHAPE']); wp = gdal.Open('/leer/worldpop/chl_pop_2026.tif'); gw = wp.GetGeoTransform(); sin = wp.GetRasterBand(1).GetNoDataValue(); R = {}
    for cut, w in zip(a['CUT'].to_pylist(), a['SHAPE']):
        g = shapely.simplify(shapely.from_wkb(w.as_py()), .0002); s, prop, tot = 0, 0, 0; cut = str(cut).zfill(5)
        for p in shapely.get_parts(g):
            x0, y0, x1, y1 = p.bounds; c0, c1 = max(0, int((x0-gw[0])/gw[1])), min(wp.RasterXSize, int((x1-gw[0])/gw[1])+1); f0, f1 = max(0, int((y1-gw[3])/gw[5])), min(wp.RasterYSize, int((y0-gw[3])/gw[5])+1)
            if c1 <= c0 or f1 <= f0: continue
            d = gdal.GetDriverByName('MEM').Create('', c1-c0, f1-f0, 1, gdal.GDT_Byte); d.SetGeoTransform((gw[0]+c0*gw[1], gw[1], 0, gw[3]+f0*gw[5], 0, gw[5])); k = ogr.GetDriverByName('MEM').CreateDataSource('m'); l = k.CreateLayer('c', None, ogr.wkbUnknown); e = ogr.Feature(l.GetLayerDefn()); e.SetGeometry(ogr.CreateGeometryFromWkb(shapely.to_wkb(p))); l.CreateFeature(e); gdal.RasterizeLayer(d, [1], l, burn_values=[1])
            for q in range(f0, f1, 2000):
                h = min(f1, q+2000)-q; v = wp.ReadAsArray(c0, q, c1-c0, h); u = d.ReadAsArray(0, q-f0, c1-c0, h); s += float(v[(u > 0) & (v != sin) & (v > 0)].sum(dtype=float))
        b = g.bounds; bx = (lon_px(b[0])-X0*256, lon_px(b[2])-X0*256, lat_px(b[3])-Y0*256, lat_px(b[1])-Y0*256); j = np.flatnonzero((gx >= bx[0]-1) & (gx <= bx[1]+1) & (gy >= bx[2]-1) & (gy <= bx[3]+1)); shapely.prepare(g)
        dentro = shapely.contains_xy(g, (gx[j]+.5+X0*256)/(256*2**Z)*360-180, px_lat(gy[j]+.5+Y0*256)); R[cut] = [s, float(per[j][dentro].sum())]
    F = [(T[c][3], T[c][0], 100*T[c][1]/T[c][0], R[c][0], R[c][1], T[c][2]) for c in T if c in R and T[c][0]]; json.dump(F, open('/t/datos/comunas.json', 'w')); esc = sum(f[1] for f in F)/sum(f[3] for f in F); print(len(F), 'comunas; WorldPop suma', round(sum(f[3] for f in F)), '; la malla', round(sum(f[4] for f in F)))
    U, Q = [f for f in F if f[2] < 10], [f for f in F if f[2] >= 60]; er = lambda L, i, k=1: np.array([100*abs(f[i]*k-f[1])/f[1] for f in L])
    for n, L in (('todas', F), (f'urbanas (menos de 10 % rural), {len(U)}', U), (f'rurales (60 % o más), {len(Q)}', Q)): print(n, '| WorldPop', m(er(L, 3)), '| WorldPop llevado al total del censo', m(er(L, 3, esc)), '| malla propia', m(er(L, 4)))
    for n, L in (('urbanas', U), ('rurales', Q)):  # diez de cada grupo, a intervalos parejos por población, para no escogerlas a mano
        L = sorted(L, key=lambda f: -f[1]); L = [L[round(i*(len(L)-1)/11)] for i in range(12)]; print('muestra', n)
        for f in L: print(f'  {f[0]:26s} censo {f[1]:7d}  rural {f[2]:3.0f} %  WorldPop {f[3]:8.0f} ({100*(f[3]-f[1])/f[1]:+6.1f} %)  malla {f[4]:8.0f} ({100*(f[4]-f[1])/f[1]:+5.1f} %)  sin ubicar {f[5]}')
if 'rural' in que:
    # ¿Sirve WorldPop para decidir DÓNDE vive la gente del campo? Se reparte el total de cada localidad entre sus entidades, sin mirarlas, y se compara con lo que contó el censo en cada una.
    P = np.load('/t/datos/pares-rural.npz'); t = pq.read_table(PQ+'Entidades.parquet', columns=['n_per', 'ID_LOCALIDAD', 'SHAPE']); n = t['n_per'].to_numpy(); loc = np.array(t['ID_LOCALIDAD'].to_pylist(), str); wp = gdal.Open('/leer/worldpop/chl_pop_2026.tif'); gw = wp.GetGeoTransform(); sin = wp.GetRasterBand(1).GetNoDataValue(); con = Malla('construido-pct'); A, B, D = np.zeros(len(n)), np.zeros(len(n)), np.zeros(len(n))
    for i in range(len(n)):
        g = shapely.from_wkb(t['SHAPE'][i].as_py()); g = shapely.simplify(g, .0002); x0, y0, x1, y1 = g.bounds; D[i] = g.area
        def suma(gt, W, H, lee, mira):
            c0, c1 = max(0, int((x0-gt[0])/gt[1])), min(W, int((x1-gt[0])/gt[1])+1); f0, f1 = max(0, int((y1-gt[3])/gt[5])), min(H, int((y0-gt[3])/gt[5])+1)
            if c1 <= c0 or f1 <= f0 or (c1-c0)*(f1-f0) > 4e7: return 0
            v = lee(c0, f0, c1-c0, f1-f0); d = gdal.GetDriverByName('MEM').Create('', c1-c0, f1-f0, 1, gdal.GDT_Byte); d.SetGeoTransform((gt[0]+c0*gt[1], gt[1], 0, gt[3]+f0*gt[5], 0, gt[5])); k = ogr.GetDriverByName('MEM').CreateDataSource('m'); l = k.CreateLayer('c', None, ogr.wkbUnknown); e = ogr.Feature(l.GetLayerDefn()); e.SetGeometry(ogr.CreateGeometryFromWkb(shapely.to_wkb(g))); l.CreateFeature(e); gdal.RasterizeLayer(d, [1], l, burn_values=[1]); return float(v[(d.ReadAsArray() > 0) & mira(v)].sum(dtype=float))
        A[i] = suma(gw, wp.RasterXSize, wp.RasterYSize, wp.ReadAsArray, lambda v: (v != sin) & (v > 0))
    u, inv = np.unique(loc, return_inverse=True); tot = np.bincount(inv, n); cuantas = np.bincount(inv); ok = (cuantas[inv] >= 2) & (tot[inv] > 0)
    for nom, w in (('WorldPop', A), ('por superficie', D), ('partes iguales', np.ones(len(n)))): s = np.bincount(inv, w); p = np.where(s[inv] > 0, tot[inv]*w/np.maximum(s[inv], 1e-9), tot[inv]/cuantas[inv]); print('reparto rural', nom, '| personas puestas en otra entidad', round(50*abs(p-n)[ok].sum()/n[ok].sum(), 1), '% |', int(ok.sum()), 'entidades de', int((cuantas >= 2).sum()), 'localidades')
if 'cinco' in que:
    # Gente a 5 km de 60 lugares sacados al azar entre las celdas habitadas (30 pesando por población y 30 no), contra el reparto exacto por la superficie de cada manzana dentro del círculo.
    rng = np.random.default_rng(2027); i = np.r_[rng.choice(len(per), 30, False, per/per.sum()), rng.choice(len(per), 30, False)]; pts = [(float(px_lat(gy[k]+.5+Y0*256)), float((gx[k]+.5+X0*256)/(256*2**Z)*360-180)) for k in i]
    # malla chica, leída del archivo publicado, con el mismo cálculo que hace la página
    import struct, zlib, io; from PIL import Image
    b = open('/salida/personas.pmtiles', 'rb').read(); h = struct.unpack('<11Q', b[8:96])
    def dirs(o, n):
        d = gzip.decompress(b[o:o+n]); p = 0
        def v():
            nonlocal p; r = s = 0
            while True:
                x = d[p]; p += 1; r |= (x & 127) << s; s += 7
                if x < 128: return r
        n = v(); I = np.cumsum([v() for _ in range(n)]); N = [v() for _ in range(n)]; T = [v() for _ in range(n)]; O = []
        for k in range(n): x = v(); O.append(O[-1]+T[k-1] if x == 0 and k else x-1)
        yield from zip(I, N, T, O)
        if any(r == 0 for r in N): raise SystemExit('directorio con hojas: falta leerlas')
    TT = {}
    for a, r, l, o in dirs(h[0], h[1]):
        for k in range(r): TT[int(a)+k] = (h[6]+o, l)
    def tesela(z, x, y):
        t = TT.get(id_tesela(z, x, y)); return np.array(Image.open(io.BytesIO(b[t[0]:t[0]+t[1]]))) if t else None
    def cinco(la, lo, km=5):
        n = 512*128; x, y = float(lon_px(lo, 0))/256*n, float(lat_px(la, 0))/256*n; px = 2*BORDE*np.cos(np.radians(la))/n/1000; r = km/px; s = 0; Q = {}
        for j in range(int(y-r), int(y+r)+1):
            for k in range(int(x-r), int(x+r)+1):
                q = (k//128, j//128); t = Q[q] if q in Q else Q.setdefault(q, tesela(9, *q))
                if t is None: continue
                v = int(t[j % 128, k % 128])
                if v < 2: continue
                s += .1*10**((v-2)/47)*sum(np.hypot(k+(a+.5)/4-x, j+(c+.5)/4-y) <= r for a in range(4) for c in range(4))/16
        return s
    M = [cinco(*p) for p in pts]; E = np.zeros(60); cir = []
    for la, lo in pts: k = 111.32*np.cos(np.radians(la)); cir.append(shapely.Polygon([(lo+5/k*np.cos(t), la+5/110.9*np.sin(t)) for t in np.linspace(0, 2*np.pi, 73)[:-1]]))
    cir = np.array(cir); arbol = shapely.STRtree(cir)
    f = pq.ParquetFile(PQ+'Manzanas.parquet')
    for lote in f.iter_batches(4000, columns=['n_per', 'SHAPE']):
        n = lote['n_per'].to_numpy(zero_copy_only=False); g = shapely.make_valid(shapely.from_wkb(lote['SHAPE'].to_pylist())); a, c = arbol.query(g, predicate='intersects')
        if len(a): np.add.at(E, c, n[a]*shapely.area(shapely.intersection(g[a], cir[c]))/np.maximum(shapely.area(g[a]), 1e-15))
    P = np.load('/t/datos/pares-rural.npz'); y, x = P['c']//C, P['c'] % C; w = P['per'][P['i']]*P['s']; cla = px_lat(y+.5+Y0*256); clo = (x+.5+X0*256)/(256*2**Z)*360-180
    for k, (la, lo) in enumerate(pts): d = np.hypot((cla-la)*110.9, (clo-lo)*111.32*np.cos(np.radians(la))); E[k] += w[d <= 5].sum()
    M = np.array(M); e = 100*abs(M-E)/np.maximum(E, 1); g = E > 1000; print('a 5 km:', int(g.sum()), 'lugares con más de mil personas,', m(e[g]), 'peor', round(e[g].max(), 1), '% |', int((~g).sum()), 'con menos,', m(e[~g]))
    for k in np.argsort(-E)[::6]: print(f'  {pts[k][0]:.3f}, {pts[k][1]:.3f}  polígonos {E[k]:9.0f}  malla {M[k]:9.0f}')
    json.dump([[*pts[k], float(E[k]), float(M[k])] for k in range(60)], open('/t/datos/cinco-km.json', 'w'))
