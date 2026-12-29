"""Celdas de 0,01° del desierto donde el satélite confunde un reflejo con fuego: paneles solares (src/modules/mapa/datos/celdas-solares.json).

  python3 -I scripts/estudio-mapa/celdas-solares.py <carpeta>

En la carpeta van los archivos de FIRMS para Chile de NOAA-20, uno por año (2018.csv a 2025.csv), con todas las confianzas.
Regla: al norte de 30° S, calor en tres años distintos o más a una celda o menos, de día (95 %) y en enero, febrero, octubre o noviembre (70 %),
que es cuando el satélite pasa por el ángulo del reflejo. No se usa más al sur: ahí lo que se repite de día son quemas agrícolas, y esas son fuego.
"""
import collections, csv, glob, json, math, os, sys

fijas = {tuple(c) for c in json.load(open('src/modules/mapa/datos/celdas-fijas.json'))}
celdas = collections.defaultdict(lambda: [set(), 0, 0, 0])
for ruta in sorted(glob.glob(os.path.join(sys.argv[1], '20[0-9][0-9].csv'))):
    for r in csv.DictReader(open(ruta)):
        la, lo = float(r['latitude']), float(r['longitude'])
        if la <= -30 or lo < -80: continue
        x, y = math.floor(la * 100 + .5), math.floor(lo * 100 + .5)  # como Math.round, que es quien las busca
        if (x, y) in fijas: continue
        ano, mes = r['acq_date'][:4], int(r['acq_date'][5:7]); noche = int(r['acq_time'].zfill(4)[:2]) < 11
        for i in (-1, 0, 1):
            for j in (-1, 0, 1):
                c = celdas[x + i, y + j]; c[0].add(ano); c[1] += 1; c[2] += noche; c[3] += mes in (1, 2, 10, 11)

salen = sorted(k for k, (anos, n, noche, mes) in celdas.items() if len(anos) >= 3 and k not in fijas and noche <= .05 * n and mes >= .7 * n)
open('src/modules/mapa/datos/celdas-solares.json', 'w').write('[\n' + ',\n'.join(f'[{a},{o}]' for a, o in salen) + '\n]\n')
print('celdas', len(salen))
