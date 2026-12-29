"""Altura, pendiente y máscara de Chile en la cuadrícula del zoom 10, desde Copernicus GLO-30. Uso: gdal.sh python3 -I /g/relieve.py
La pendiente se calcula a unos 30 m y se promedia; calcularla sobre la malla ya promediada la aplana."""
import sys, os, glob, json, math, time; sys.path[:0] = ['/g', '/t/pylib']
import numpy as np; from osgeo import gdal, ogr, osr; from comun import *
gdal.UseExceptions(); gdal.SetCacheMax(256 << 20)
D = '/t/datos'; alt, pen, chi = Malla('altura', np.uint16), Malla('pendiente'), Malla('chile')
vrt = f'{D}/dem.vrt'; gdal.BuildVRT(vrt, sorted(glob.glob('/t/crudos/dem/*.tif')), resolution='highest', resampleAlg='bilinear').FlushCache()
hechos = f'{D}/relieve-hecho.txt'; listo = set(open(hechos).read().split()) if os.path.exists(hechos) else set()
merc = osr.SpatialReference(); merc.ImportFromEPSG(3857); geo = osr.SpatialReference(); geo.ImportFromEPSG(4326); geo.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
mem = ogr.GetDriverByName('MEM').CreateDataSource('m'); capa = mem.CreateLayer('c', merc, ogr.wkbPolygon); g = ogr.CreateGeometryFromJson(open(f'{D}/chile-ine.json').read()); g.AssignSpatialReference(geo); g.TransformTo(merc)
for p in g: f = ogr.Feature(capa.GetLayerDefn()); f.SetGeometry(p); capa.CreateFeature(f)
B = 4; paso = B*256; r10 = 2*BORDE/(256*2**10); r12 = r10/4; M = 8  # bloques de 4 × 4 teselas del zoom 10, trabajados a zoom 12 con 8 píxeles de margen
cuadros = set()
for n in glob.glob('/t/crudos/dem/*.tif'): q = os.path.basename(n).split('_'); cuadros.add((-int(q[6][1:]), -int(q[4][1:])))
t0 = time.time(); n = 0
for by in range(0, NY, B):
    la1, la0 = px_lat((Y0+by)*256), px_lat((Y0+by+B)*256)
    for bx in range(0, NX, B):
        lo0, lo1 = (X0+bx)/1024*360-180, (X0+bx+B)/1024*360-180; k = f'{bx},{by}'
        if k in listo or not any((a, b) in cuadros for a in range(math.floor(lo0), math.floor(lo1)+1) for b in range(math.floor(la0), math.floor(la1)+1)): continue
        x0 = -BORDE+(X0+bx)*256*r10; y1 = BORDE-(Y0+by)*256*r10; x1 = x0+paso*r10; y0 = y1-paso*r10; lado = paso*4+2*M
        d = gdal.Warp('', vrt, format='MEM', dstSRS='EPSG:3857', outputBounds=(x0-M*r12, y0-M*r12, x1+M*r12, y1+M*r12), width=lado, height=lado, resampleAlg='bilinear', outputType=gdal.GDT_Float32, dstNodata=-9999, warpMemoryLimit=300 << 20); a = d.ReadAsArray(); d = None; a[a < -9000] = 0  # donde Copernicus no publica cuadro es mar abierto
        m = gdal.GetDriverByName('MEM').Create('', paso, paso, 1, gdal.GDT_Byte); m.SetGeoTransform((x0, r10, 0, y1, 0, -r10)); m.SetProjection(merc.ExportToWkt()); capa.SetSpatialFilterRect(x0, y0, x1, y1); gdal.RasterizeLayer(m, [1], capa, burn_values=[1], options=['ALL_TOUCHED=TRUE']); ch = m.ReadAsArray(); m = None
        if a.any():
            fila = (Y0+by)*1024-M+np.arange(lado)+.5; s = metros_px(fila, 12).astype(np.float32)[:, None]
            dx = (a[1:-1, 2:]-a[1:-1, :-2])/(2*s[1:-1]); dy = (a[2:, 1:-1]-a[:-2, 1:-1])/(2*s[1:-1]); p = np.degrees(np.arctan(np.hypot(dx, dy)))[M-1:1-M, M-1:1-M]; del dx, dy; q = a[M:-M, M:-M]
            A = q.reshape(paso, 4, paso, 4).mean((1, 3)); P = p.reshape(paso, 4, paso, 4).mean((1, 3)); mar = (q == 0).reshape(paso, 4, paso, 4).all((1, 3))
            # guardado: altura + 1000 en metros (0 es sin dato); pendiente en medios grados + 1
            v = np.where(mar & (ch == 0), 0, np.round(A*4)/4+1000); w = np.where(mar & (ch == 0), 0, 1+np.minimum(254, np.round(P*2)))
            alt.m[by//4, bx//4] = np.round(v).astype(np.uint16); pen.m[by//4, bx//4] = w.astype(np.uint8)
        if ch.any(): chi.m[by//4, bx//4] = ch
        n += 1; open(hechos, 'a').write(k+'\n')
        if n % 10 == 0: print(n, 'bloques', round(time.time()-t0), 's', flush=True)
for a in (alt, pen, chi): a.m.flush()
print('listo', n, 'bloques en', round(time.time()-t0), 's')
