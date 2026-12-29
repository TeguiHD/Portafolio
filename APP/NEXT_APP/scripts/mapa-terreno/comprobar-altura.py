"""Altura contra cotas publicadas: estaciones de la Dirección Meteorológica de Chile (llanos y ciudades) y cumbres que publica la Biblioteca del Congreso. Uso: gdal.sh python3 -I /g/comprobar-altura.py
Las estaciones traen coordenadas; las cumbres no, así que se busca el punto más alto a menos de 3 km de una posición aproximada."""
import sys, re, html, json, glob, os; sys.path[:0] = ['/g', '/t/pylib']
import numpy as np; from osgeo import gdal; from comun import *
gdal.UseExceptions(); alt = Malla('altura', np.uint16); vrt = gdal.Open('/t/datos/dem.vrt'); gt = vrt.GetGeoTransform()
def malla(la, lo):  # interpolada entre las cuatro celdas vecinas, como la leerá la página
    x, y = lon_px(lo)-X0*256-.5, lat_px(la)-Y0*256-.5; i, j = int(np.floor(x)), int(np.floor(y)); a = alt.lee(j, j+2, i, i+2).astype(float); fx, fy = x-i, y-j
    return None if (a == 0).any() else float(a[0, 0]*(1-fx)*(1-fy)+a[0, 1]*fx*(1-fy)+a[1, 0]*(1-fx)*fy+a[1, 1]*fx*fy)-1000
def crudo(la, lo, km):  # máximo del modelo original de 30 m en un cuadrado de 2·km
    dy = km/111.2; dx = dy/np.cos(np.radians(la)); c, f = int((lo-dx-gt[0])/gt[1]), int((la+dy-gt[3])/gt[5]); w, h = int(2*dx/gt[1])+1, int(2*dy/-gt[5])+1; m = vrt.ReadAsArray(c, f, w, h); p = np.unravel_index(m.argmax(), m.shape); return float(m.max()), gt[3]+(f+p[0]+.5)*gt[5], gt[0]+(c+p[1]+.5)*gt[1]
def bloque(la, lo, km):
    x, y = float(lon_px(lo))-X0*256, float(lat_px(la))-Y0*256; r = int(km*1000/float(metros_px(Y0*256+y))); a = alt.lee(int(y)-r, int(y)+r+1, int(x)-r, int(x)+r+1); return float(a.max())-1000
print('== Estaciones de la DMC'); t = open('/t/crudos/cotas/dmc.html', encoding='utf8', errors='replace').read(); E = []
for tr in re.findall(r'<tr.*?</tr>', t, flags=re.S):
    q = [re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', d))).strip() for d in re.findall(r'<td.*?</td>', tr, flags=re.S)]
    if len(q) < 9: continue
    try: n = [i for i, v in enumerate(q) if re.fullmatch(r'-\s?\d+\.\d{3,}', v)]; la, lo = float(q[n[0]].replace(' ', '')), float(q[n[1]].replace(' ', '')); E.append((q[n[0]-1], la, lo, float(q[n[1]+1].replace(',', ''))))
    except (IndexError, ValueError): pass
E = list(dict.fromkeys(E)); R = [(n, c, malla(la, lo)) for n, la, lo, c in E]; R = [(n, c, h) for n, c, h in R if h is not None]; d = np.array([h-c for _, c, h in R]); print(len(E), 'estaciones,', len(R), 'dentro de la malla; diferencia mediana', round(float(np.median(d)), 1), 'm; en valor absoluto: mediana', round(float(np.median(abs(d))), 1), 'm, a 20 m o menos', int((abs(d) <= 20).sum()), 'de', len(d))
CIUDADES = ['Chacalluta', 'Diego Aracena', 'El Loa', 'Mataveri', 'La Florida', 'Quinta Normal', 'Maquehue', 'El Tepual', 'Teniente Vidal', 'Carlos Ib', 'Robinson', 'Carriel', 'Torquemada', 'Chamonate', 'Los Libertadores']
for k in CIUDADES:
    for n, c, h in R:
        if k in n: print(f'  {n:45s} publicada {c:6.0f}  capa {h:7.1f}  diferencia {h-c:+6.1f}')
print('  las peores:', [(n, c, round(h)) for n, c, h in sorted(R, key=lambda r: -abs(r[2]-r[1]))[:8]])
print('== Cumbres (cota que publica la BCN, en bcn.cl/siit/nuestropais)')
CUMBRES = [('Nevado Ojos del Salado', -27.109, -68.541, 6893), ('Cerro Armazones', -24.589, -70.192, 3064), ('Cerro El Roble', -32.976, -71.013, 2222), ('Cerro La Campana', -32.957, -71.127, 1812), ('Volcán Tinguiririca', -34.808, -70.350, 4620), ('Volcán Descabezado Grande', -35.590, -70.752, 3830), ('Volcán Copahue', -37.856, -71.168, 2965), ('Volcán Antuco', -37.408, -71.349, 2985), ('Sierra Velluda', -37.470, -71.416, 3585), ('Volcán Callaquén', -37.925, -71.448, 3164), ('Volcán Tolhuaca', -38.310, -71.645, 2780), ('Volcán Lonquimay', -38.380, -71.586, 2822), ('Volcán Llaima', -38.692, -71.729, 3050), ('Volcán Villarrica', -39.421, -71.939, 2840), ('Volcán Osorno', -41.105, -72.493, 2660), ('Volcán Corcovado', -43.190, -72.794, 2300), ('Volcán Maca', -45.108, -73.175, 2690), ('Monte San Valentín', -46.595, -73.345, 4058)]
for n, la, lo, c in CUMBRES:
    m, a, b = crudo(la, lo, 3); g = bloque(a, b, .5); print(f'  {n:27s} publicada {c}  modelo 30 m {m:6.0f} ({m-c:+5.0f})  capa {g:6.0f} ({g-c:+5.0f})  en {a:.4f}, {b:.4f}')
