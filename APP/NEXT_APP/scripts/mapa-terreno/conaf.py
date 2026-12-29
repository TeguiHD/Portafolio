"""Catastro de CONAF en la cuadrícula del zoom 10: qué tipo de bosque domina en cada celda. Uso: gdal.sh python3 -I /g/conaf.py
Pinta los polígonos de bosque a zoom 12 (16 píxeles por celda) y cuenta. Deja la malla «bosque»: 0 sin bosque catastrado, y si no 1 nativo, 2 plantación, 3 mixto; el tipo vale si cubre 4 de los 16 píxeles.
También suma las hectáreas pintadas por región y tipo, para compararlas con las cifras que publica CONAF."""
import sys, os, glob, gzip, json, time; sys.path[:0] = ['/g', '/t/pylib']
import numpy as np; from osgeo import gdal, ogr, osr; from comun import *
gdal.UseExceptions(); gdal.SetCacheMax(256 << 20); t0 = time.time(); TIPO = {'Bosque Nativo': 1, 'Plantación': 2, 'Bosque Mixto': 3}
geo = osr.SpatialReference(); geo.ImportFromEPSG(4326); geo.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER); merc = osr.SpatialReference(); merc.ImportFromEPSG(3857)
FGB = '/t/datos/conaf.gpkg'
if not os.path.exists(FGB+'.listo'):
    ds = ogr.GetDriverByName('GPKG').CreateDataSource(FGB); capa = ds.CreateLayer('b', merc, ogr.wkbUnknown, options=['SPATIAL_INDEX=YES']); capa.CreateField(ogr.FieldDefn('t', ogr.OFTInteger)); capa.CreateField(ogr.FieldDefn('r', ogr.OFTInteger)); otros = {}
    for r in range(25):
        ds.StartTransaction(); n = 0
        for f in sorted(glob.glob(f'/t/crudos/conaf/{r}/*.json.gz')):
            for o in json.load(gzip.open(f))['features']:
                t = TIPO.get(o['properties'].get('subuso'))
                if not t or not o['geometry']: k = str(o['properties'].get('subuso')) if o['geometry'] else 'sin geometría'; otros[k] = otros.get(k, 0)+1; continue
                g = ogr.CreateGeometryFromJson(json.dumps(o['geometry'])); g.AssignSpatialReference(geo); g.TransformTo(merc); q = ogr.Feature(capa.GetLayerDefn()); q.SetField(0, t); q.SetField(1, r); q.SetGeometry(g); capa.CreateFeature(q); n += 1
        ds.CommitTransaction(); print('región', r, n, 'polígonos', round(time.time()-t0), 's', flush=True)
    print('no usados', otros); ds = None; open(FGB+'.listo', 'w').write('ok')
ds = ogr.Open(FGB); capa = ds.GetLayer(0); bos = Malla('bosque'); L = 1024; r10 = 2*BORDE/(256*2**10); ha = np.zeros((25, 4)); hechas = 0
for by in range(NY//4):
    for bx in range(NX//4):
        x0 = -BORDE+(X0+bx*4)*256*r10; y1 = BORDE-(Y0+by*4)*256*r10; capa.SetSpatialFilterRect(x0, y1-L*r10, x0+L*r10, y1)
        if capa.GetFeatureCount() == 0: continue
        def pinta(campo):
            m = gdal.GetDriverByName('MEM').Create('', L*4, L*4, 1, gdal.GDT_Byte); m.SetGeoTransform((x0, r10/4, 0, y1, 0, -r10/4)); m.SetProjection(merc.ExportToWkt())
            if campo == 'r': m.GetRasterBand(1).Fill(255)
            gdal.RasterizeLayer(m, [1], capa, options=['ATTRIBUTE='+campo]); return m.ReadAsArray()
        t, r = pinta('t'), pinta('r'); n = np.stack([(t == k).reshape(L, 4, L, 4).sum((1, 3)) for k in (1, 2, 3)]); k = n.argmax(0); bos.m[by, bx] = np.where(n.sum(0) >= 4, k+1, 0)
        a = (metros_px(np.arange(L*4)+.5+(Y0+by*4)*1024, 12)**2/1e4)[:, None]*np.ones((1, L*4)); q = t > 0; ha += np.bincount(r[q].astype(int)*4+t[q], a[q], 100).reshape(25, 4); hechas += 1
bos.m.flush(); json.dump(ha.tolist(), open('/t/datos/conaf-ha.json', 'w')); print('bloques', hechas, 'hectáreas nativo, plantación, mixto', ha.sum(0)[1:].round(), round(time.time()-t0), 's')
