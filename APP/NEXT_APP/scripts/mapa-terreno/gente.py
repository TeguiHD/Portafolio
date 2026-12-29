"""Reparte a las personas del Censo 2024 en la cuadrícula del zoom 10. Uso: LEER=carpeta-de-worldpop gdal.sh python3 -I /g/gente.py
Ciudades y aldeas: cada manzana reparte sus personas en partes iguales dentro de su contorno. Campo: cada entidad las reparte según WorldPop 2026, que solo dice DÓNDE, nunca cuántas.
Deja /t/datos/gente.npz (celda y personas, con decimales) y los pares figura-celda en pares-urbano.npz y pares-rural.npz, que usa comprobar-gente.py."""
import sys, time, os; sys.path[:0] = ['/g', '/t/pylib']
import numpy as np, shapely, pyarrow.parquet as pq; from osgeo import gdal, ogr; from comun import *
gdal.UseExceptions(); F, C = forma(); PQ = '/t/crudos/ine/pq/Cartografia_censo2024_Pais_'; t0 = time.time()
def a_px(z): return lambda c: np.column_stack([lon_px(c[:, 0], z)-X0*256*2**(z-Z), lat_px(c[:, 1], z)-Y0*256*2**(z-Z)])
def leer(n, z, columnas):
    t = pq.read_table(PQ+n+'.parquet', columns=['n_per', 'SHAPE']+columnas); per = t['n_per'].to_numpy().astype(np.int64); q = np.flatnonzero(per > 0); t = t.take(q)
    g = np.concatenate([shapely.simplify(shapely.transform(shapely.from_wkb(t['SHAPE'].slice(i, 2000).to_pylist()), a_px(z)), .25) for i in range(0, len(t), 2000)]); return per[q], g, {c: t[c].to_numpy(zero_copy_only=False) for c in columnas}
def cruza(per, g, z, peso=None, lado=8):
    """Pares (figura, celda del zoom 10, peso). Rasteriza por bloques de `lado` × `lado` teselas; la figura que no alcanza a pintar un píxel va entera a su punto interior."""
    k = 2**(z-Z); L = lado*256*k; caja = shapely.bounds(g); salen = []; vista = np.zeros(len(g), bool)
    b0, b1 = np.floor(caja[:, :2]/L).astype(int), np.floor(caja[:, 2:]/L).astype(int); por = {}
    for i in range(len(g)):
        for bx in range(b0[i, 0], b1[i, 0]+1):
            for by in range(b0[i, 1], b1[i, 1]+1): por.setdefault((by, bx), []).append(i)
    print(len(g), 'figuras en', len(por), 'bloques', round(time.time()-t0), 's', flush=True)
    for (by, bx), ids in sorted(por.items()):
        ds = gdal.GetDriverByName('MEM').Create('', L, L, 1, gdal.GDT_UInt32); ds.SetGeoTransform((bx*L, 1, 0, by*L, 0, 1)); mem = ogr.GetDriverByName('MEM').CreateDataSource('m'); capa = mem.CreateLayer('c', None, ogr.wkbUnknown); capa.CreateField(ogr.FieldDefn('i', ogr.OFTInteger))
        for i in ids: f = ogr.Feature(capa.GetLayerDefn()); f.SetField(0, i+1); f.SetGeometry(ogr.CreateGeometryFromWkb(shapely.to_wkb(g[i]))); capa.CreateFeature(f)
        gdal.RasterizeLayer(ds, [1], capa, options=['ATTRIBUTE=i']); m = ds.ReadAsArray(); y, x = np.nonzero(m); i = m[y, x].astype(np.int64)-1; celda = (by*lado*256+y//k).astype(np.int64)*C+bx*lado*256+x//k
        w = np.ones(len(i), np.float32) if peso is None else peso(by*L, bx*L, L)[y, x]; clave = i*F*C+celda; u, inv = np.unique(clave, return_inverse=True); s = np.bincount(inv, w); q = u//(F*C); vista[i] = True; hay = np.isin(q, q[s > 0]); salen.append((q[(s > 0) | ~hay], (u % (F*C))[(s > 0) | ~hay], s[(s > 0) | ~hay]))  # sin las celdas vacías de quien sí tiene peso en el bloque: son decenas de millones
    i, c, s = (np.concatenate(v) for v in zip(*salen)); tot = np.bincount(i, s, len(g)); solas = np.flatnonzero(tot <= 0)
    if len(solas):  # sin píxel propio, o sin ningún peso: en partes iguales si pintó, y si no, a su punto interior
        p = vista & (tot <= 0); s[p[i]] = 1; r = np.flatnonzero(~vista); pt = shapely.get_coordinates(shapely.point_on_surface(g[r])); i = np.r_[i, r]; c = np.r_[c, (pt[:, 1]//k).astype(np.int64)*C+(pt[:, 0]//k).astype(np.int64)]; s = np.r_[s, np.ones(len(r))]
        tot = np.bincount(i, s, len(g)); q = s > 0; i, c, s = i[q], c[q], s[q]; print(int(p.sum()), 'figuras sin peso repartidas en partes iguales;', len(r), 'menores que un píxel, a su punto interior')
    return i, c, s/tot[i]
wp = gdal.Open('/leer/worldpop/chl_pop_2026.tif'); gw = wp.GetGeoTransform(); sin = wp.GetRasterBand(1).GetNoDataValue(); print('WorldPop', wp.RasterXSize, wp.RasterYSize, gw, 'sin dato', sin, flush=True)
def peso_wp(y0, x0, L):
    """Personas de WorldPop en cada píxel de trabajo (el valor de su celda de 100 m, partido por cuántos píxeles la cubren; aquí solo importan las proporciones)."""
    lo = ((X0*512+x0+np.arange(L)+.5)/(256*2**11))*360-180; la = px_lat(Y0*512+y0+np.arange(L)+.5, 11); cx = np.floor((lo-gw[0])/gw[1]).astype(int); cy = np.floor((la-gw[3])/gw[5]).astype(int); s = np.zeros((L, L), np.float32); a, b = np.flatnonzero((cx >= 0) & (cx < wp.RasterXSize)), np.flatnonzero((cy >= 0) & (cy < wp.RasterYSize))
    if len(a) and len(b):
        m = wp.GetRasterBand(1).ReadAsArray(int(cx[a[0]]), int(cy[b[0]]), int(cx[a[-1]]-cx[a[0]]+1), int(cy[b[-1]]-cy[b[0]]+1)); m = np.where((m == sin) | ~(m > 0), 0, m); s[np.ix_(b, a)] = m[np.ix_(cy[b]-cy[b[0]], cx[a]-cx[a[0]])]
    return s
def une(i, c, s, per): u, inv = np.unique(c, return_inverse=True); return u, np.bincount(inv, per[i]*s)
per, g, _ = leer('Manzanas', 13, []); i, c, s = cruza(per, g, 13, lado=2); np.savez('/t/datos/pares-urbano.npz', i=i.astype(np.int32), c=c, s=s.astype(np.float32), per=per); cu, vu = une(i, c, s, per); print('manzanas', per.sum(), round(vu.sum()), round(time.time()-t0), 's', flush=True); del g, i, c, s
per, g, col = leer('Entidades', 11, ['ID_LOCALIDAD', 'CUT']); i, c, s = cruza(per, g, 11, peso_wp, lado=3); np.savez('/t/datos/pares-rural.npz', i=i.astype(np.int32), c=c, s=s.astype(np.float32), per=per, loc=col['ID_LOCALIDAD'].astype(str), cut=col['CUT'].astype(str)); cr, vr = une(i, c, s, per); print('entidades', per.sum(), round(vr.sum()), round(time.time()-t0), 's')
u, inv = np.unique(np.r_[cu, cr], return_inverse=True); v = np.bincount(inv, np.r_[vu, vr]); np.savez('/t/datos/gente.npz', celda=u, personas=v.astype(np.float32)); print('celdas con gente', len(u), 'personas', round(v.sum()), 'mayor', round(float(v.max())), round(time.time()-t0), 's')
