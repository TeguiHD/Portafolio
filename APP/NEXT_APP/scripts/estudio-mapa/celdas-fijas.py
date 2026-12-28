"""Celdas de 0,01° que casi siempre están calientes: fundiciones, plantas, vertederos, volcanes (src/modules/mapa/datos/celdas-fijas.json).

  python3 -I scripts/estudio-mapa/celdas-fijas.py <carpeta>

En la carpeta van los archivos por país y año de FIRMS para Chile, 2022 a 2025, VIIRS y MODIS (https://firms.modaps.eosdis.nasa.gov/country/).
Regla: calor en 60 días distintos o más a menos de 1,5 km, o cinco focos o más que la NASA marcó como volcán (1) o fuente fija (2).
"""
import collections, csv, glob, json, math, os, sys

dias, tipo = collections.defaultdict(set), collections.Counter()
for ruta in glob.glob(os.path.join(sys.argv[1], '*_Chile.csv')):
    if os.path.getsize(ruta) < 1000: continue
    for r in csv.DictReader(open(ruta)):
        k = round(float(r['latitude']) * 100), round(float(r['longitude']) * 100); dias[k].add(r['acq_date'])
        if 'viirs' in ruta and r['type'] in '12': tipo[k] += 1

def cerca(k):
    m = math.cos(math.radians(k[0] / 100))
    for i in (-1, 0, 1):
        for j in (-2, -1, 0, 1, 2):
            if math.hypot(i * 1.112, j * 1.112 * m) < 1.5: yield k[0] + i, k[1] + j

salen = sorted(k for k in {c for q in dias for c in cerca(q)} if any(tipo[c] >= 5 for c in cerca(k)) or len(set().union(*(dias[c] for c in cerca(k) if c in dias))) >= 60)
open('src/modules/mapa/datos/celdas-fijas.json', 'w').write('[\n' + ',\n'.join(f'[{a},{o}]' for a, o in salen) + '\n]\n')
print('celdas', len(salen))
