"""Lee los PMTiles terminados: empalme entre teselas vecinas, peso máximo, islas presentes, y cuánto pesarían las mismas teselas en WebP sin pérdida. Uso: gdal.sh python3 -I /g/comprobar-archivos.py"""
import sys, io, struct; sys.path[:0] = ['/g', '/t/pylib']
import numpy as np; from PIL import Image; from comun import *
def abre(f):
    b = open(f, 'rb').read(); h = struct.unpack('<11Q', b[8:96]); T = {}
    def dirs(o, n):
        d = gzip.decompress(b[o:o+n]); p = 0
        def v():
            nonlocal p; r = s = 0
            while True:
                x = d[p]; p += 1; r |= (x & 127) << s; s += 7
                if x < 128: return r
        n = v(); I = np.cumsum([v() for _ in range(n)]).tolist(); N = [v() for _ in range(n)]; L = [v() for _ in range(n)]; O = []
        for k in range(n): x = v(); O.append(O[-1]+L[k-1] if x == 0 and k else x-1)
        for i, r, l, o2 in zip(I, N, L, O):
            if r == 0: dirs(h[4]+o2, l)
            else:
                for k in range(r): T[i+k] = b[h[6]+o2:h[6]+o2+l]
    dirs(h[0], h[1]); return T, b[100], b[101], len(b)
ISLAS = {'Isla de Pascua': (-27.12, -109.35), 'Salas y Gómez': (-26.4725, -105.3625), 'San Félix': (-26.293, -80.095), 'San Ambrosio': (-26.343, -79.888), 'Robinson Crusoe': (-33.637, -78.85), 'Alejandro Selkirk': (-33.76, -80.79), 'Diego Ramírez': (-56.515, -68.72)}
total = 0; rng = np.random.default_rng(3)
for n, lado in [c for c in (('sombra', 256), ('altura', 128), ('pendiente', 256), ('arboles', 256), ('gente', 256), ('personas', 128), ('tsunami', 0), ('protegidas', 0)) if len(sys.argv) < 2 or c[0] in sys.argv[1:]]:
    T, a, z, peso = abre(f'/salida/{n}.pmtiles'); total += peso; mayor = max(map(len, T.values())); print(f'== {n}: {peso/1e6:.1f} MB, zoom {a} a {z}, {len(T)} teselas, la mayor {mayor} bytes', 'PASA' if mayor <= 40960 else 'NO PASA', flush=True)
    p = {k: len(T.get(id_tesela(z, *k), b'')) for k in ((x, y) for x in range(2**z//6, 2**z//3+3) for y in range(2**z//2, 2**z*3//4)) if id_tesela(z, *k) in T}; j = max(((sum(p.get((x+i, y+k), 0) for i in range(3) for k in range(5)), x, y) for x, y in p)); lp = 2**z; print(f'   peor pantalla de teléfono (3 × 5 teselas al zoom {z}): {j[0]/1024:.0f} KB, hacia {float(px_lat((j[2]+2.5)*256, z)):.1f}, {(j[1]+1.5)/lp*360-180:.1f}') if n not in ('altura', 'personas') else None
    if not lado: continue
    im = lambda b: np.array(Image.open(io.BytesIO(b))).astype(int); K = {}; ladoz = 2**z; g = [(x, y) for x in range(ladoz//6, ladoz//3+1) for y in range(ladoz//2, ladoz*3//4) if id_tesela(z, x, y) in T]; D, U = [], []; q = set(g)
    for x, y in [g[i] for i in rng.choice(len(g), min(400, len(g)), False)]:
        if (x+1, y) not in q or (x, y+1) not in q: continue
        A, B, C = (im(T[id_tesela(z, *k)]) for k in ((x, y), (x+1, y), (x, y+1)))
        if n == 'altura': continue
        for p, r, s in ((A[:, -2], A[:, -1], B[:, 0]), (A[-2], A[-1], C[0])):
            ok = (p > 0) & (r > 0) & (s > 0)
            if ok.sum() > 50: D.append(np.abs(r-p)[ok].mean()); U.append(np.abs(s-r)[ok].mean())
    if D: print(f'   empalme: salto medio entre teselas {np.mean(U):.3f}, entre columnas vecinas de una misma tesela {np.mean(D):.3f}, razón {np.mean(U)/np.mean(D):.3f} en {len(D)} bordes')
    print('   islas:', {k: ('sí' if (t := T.get(id_tesela(z, int(lon_px(lo, z)//256), int(lat_px(la, z)//256)))) and (im(t) > 0).any() else 'NO') for k, (la, lo) in ISLAS.items()})
    m = [T[k] for k in rng.choice(list(T), 80, False)]; w = 0
    for b in m: i = Image.open(io.BytesIO(b)); o = io.BytesIO(); (i.convert('RGB') if n == 'altura' else Image.fromarray(np.array(i))).save(o, 'WEBP', lossless=True, quality=100, method=6); w += len(o.getvalue())
    print(f'   80 teselas: PNG {sum(map(len, m))/80/1024:.1f} KB, WebP sin pérdida {w/80/1024:.1f} KB por tesela', flush=True)
print('total', round(total/1e6, 1), 'MB en PMTiles')
