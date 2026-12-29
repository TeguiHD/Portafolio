"""Baja una capa pública de ArcGIS por páginas, de a una petición, y la guarda comprimida. Uso: python3 -I arcgis.py URL_DE_LA_CAPA CARPETA [clave=valor …]
Retoma donde quedó. Comprueba al final que la cantidad bajada sea la que anuncia el servidor."""
import sys, json, gzip, os, time, urllib.request, urllib.parse
url, carpeta, extra = sys.argv[1], sys.argv[2], dict(a.split('=', 1) for a in sys.argv[3:]); os.makedirs(carpeta, exist_ok=True)
paso = int(extra.pop('paso', 2000)); donde = extra.pop('where', '1=1')
def pide(ruta, **k):
    d = urllib.parse.urlencode(k).encode(); u = urllib.parse.quote(url, safe=':/?&=%')+ruta
    for n in range(6):
        try:
            r = urllib.request.urlopen(urllib.request.Request(u, d, {'User-Agent': 'revision-portafolio/1.0', 'Accept-Encoding': 'gzip'}), timeout=180); b = r.read()
            j = json.loads(gzip.decompress(b) if r.headers.get('content-encoding') == 'gzip' else b)
            if 'error' in j: raise RuntimeError(j['error'])
            return j
        except Exception as e: print('  reintento', n+1, str(e)[:160], flush=True); time.sleep(4*(n+1))
    raise SystemExit('no respondió')
capa = pide('', f='json'); json.dump(capa, open(f'{carpeta}/capa.json', 'w')); oid = next(f['name'] for f in capa['fields'] if f['type'] == 'esriFieldTypeOID')
ids = sorted(pide('/query', f='json', where=donde, returnIdsOnly='true')['objectIds'] or []); print(capa['name'], len(ids), flush=True); total = 0
for i in range(0, len(ids), paso):
    f = f'{carpeta}/{i:07d}.json.gz'
    if not os.path.exists(f):
        g = ids[i:i+paso]; k = dict(f='geojson', where=f'({donde}) AND {oid}>={g[0]} AND {oid}<={g[-1]}', outFields='*', outSR='4326', geometryPrecision='6', returnGeometry='true'); k.update(extra)
        j = pide('/query', **k); n = len(j.get('features', []))
        if n != len(g) or j.get('exceededTransferLimit') or j.get('properties', {}).get('exceededTransferLimit'): raise SystemExit(f'página {i}: {n} de {len(g)}')
        with gzip.open(f+'.t', 'wt') as s: json.dump(j, s, separators=(',', ':'))
        os.rename(f+'.t', f); time.sleep(.3)
    total += len(ids[i:i+paso])
print('  listo', total, flush=True)
