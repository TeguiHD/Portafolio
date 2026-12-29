"""Pasa WorldCover 2021 (10 m) a la cuadrícula del zoom 10: qué parte de cada celda son árboles (clase 10) y qué parte es construida (clase 50). Uso: gdal.sh python3 -I /g/cobertura.py
Cada celda guarda el porcentaje + 1; 0 es «sin dato». Se cuentan todos los píxeles de 10 m que caen dentro, no una muestra."""
import sys, os, glob, time; sys.path[:0] = ['/g', '/t/pylib']
import numpy as np; from osgeo import gdal; from comun import *
gdal.UseExceptions(); gdal.SetCacheMax(256 << 20)
arb, con = Malla('arboles-pct'), Malla('construido-pct'); t0 = time.time()
# Los cuadros de 3° no terminan justo en el borde de una celda: las cuentas de las celdas compartidas se acumulan aparte y se escriben al final.
pend = {}
def acumula(fy, fx, v, a, c):
    for i in (0, len(fy)-1):
        for j in range(len(fx)): s = pend.setdefault((int(fy[i]), int(fx[j])), [0, 0, 0]); s[0] += int(v[i, j]); s[1] += int(a[i, j]); s[2] += int(c[i, j])
    for j in (0, len(fx)-1):
        for i in range(1, len(fy)-1): s = pend.setdefault((int(fy[i]), int(fx[j])), [0, 0, 0]); s[0] += int(v[i, j]); s[1] += int(a[i, j]); s[2] += int(c[i, j])
def suma(m, ix, iy): return np.add.reduceat(np.add.reduceat(m, ix, axis=1, dtype=np.uint16).astype(np.uint32), iy, axis=0)
for f in sorted(glob.glob('/t/crudos/wc/*.tif')):
    d = gdal.Open(f); gt = d.GetGeoTransform(); W, H = d.RasterXSize, d.RasterYSize; b = d.GetRasterBand(1)
    cx = np.floor(lon_px(gt[0]+(np.arange(W)+.5)*gt[1])).astype(int)-X0*256; cy = np.floor(lat_px(gt[3]+(np.arange(H)+.5)*gt[5])).astype(int)-Y0*256
    ix = np.flatnonzero(np.r_[True, np.diff(cx) > 0]); fx = cx[ix]; cortes = np.flatnonzero(np.r_[True, np.diff(cy) > 0]); vis = 0
    for k in range(0, len(cortes), 256):
        cs = cortes[k:k+256]; y0 = cs[0]; y1 = cortes[k+256] if k+256 < len(cortes) else H; m = b.ReadAsArray(0, int(y0), W, int(y1-y0)); iy = cs-y0; fy = cy[cs]
        v, a, c = suma(m > 0, ix, iy), suma(m == 10, ix, iy), suma(m == 50, ix, iy); acumula(fy, fx, v, a, c); vis += int(v.sum())
        ok = v > 0; pa = np.where(ok, 1+np.round(100*a/np.maximum(v, 1)), 0).astype(np.uint8); pc = np.where(ok, 1+np.round(100*c/np.maximum(v, 1)), 0).astype(np.uint8)
        arb.pone(int(fy[0]), int(fx[0]), pa, ok); con.pone(int(fy[0]), int(fx[0]), pc, ok)
    print(os.path.basename(f), round(100*vis/(W*H)), '% con dato', round(time.time()-t0), 's', flush=True)
k = np.array(list(pend.keys())); v, a, c = np.array(list(pend.values())).T; q = v > 0; y, x, v, a, c = k[q, 0], k[q, 1], v[q], a[q], c[q]
arb.pone_puntos(y, x, (1+np.round(100*a/v)).astype(np.uint8)); con.pone_puntos(y, x, (1+np.round(100*c/v)).astype(np.uint8)); arb.m.flush(); con.m.flush(); print('listo', len(pend), 'celdas de borde', round(time.time()-t0), 's')
