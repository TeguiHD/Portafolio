"""Relaves y remociones en masa como puntos, tal como los publica SERNAGEOMIN. Uso: gdal.sh python3 -I /g/puntos.py
Escribe relaves.json, remociones.json (con fecha del hecho) y remociones-sin-fecha.json, y las comprobaciones en /t/datos/puntos.txt."""
import sys, json, gzip, glob, collections, re, math; sys.path[:0] = ['/g', '/t/pylib']
import pyarrow.parquet as pq, shapely; from shapely import wkb
def capa(d): return [f for p in sorted(glob.glob(f'/t/crudos/{d}/*.json.gz')) for f in json.load(gzip.open(p))['features']]
S = open('/t/datos/puntos.txt', 'w'); di = lambda *a: (print(*a), print(*a, file=S))
C = collections.Counter; lim = lambda v: re.sub(r'\s+', ' ', str(v if v is not None else '')).strip()
t = pq.read_table('/t/crudos/ine/pq/Cartografia_censo2024_Pais_Comunal.parquet', columns=['CUT', 'COMUNA', 'SHAPE']); G = [wkb.loads(g) for g in t['SHAPE'].to_pylist()]; CUT = t['CUT'].to_pylist(); NOM = t['COMUNA'].to_pylist(); arbol = shapely.STRtree(G)
def comuna(lo, la):
    p = shapely.Point(lo, la); i = arbol.query(p, 'intersects'); return int(i[0]) if len(i) else None
def lejos(lo, la): p = shapely.Point(lo, la); return float(min(shapely.distance(p, G[i]) for i in arbol.query_nearest(p)))*111
def escribe(n, d): b = json.dumps(d, ensure_ascii=False, separators=(',', ':')).encode(); open(f'/salida/{n}', 'wb').write(b); di(n, len(b), 'bytes;', len(gzip.compress(b, 9)), 'comprimido')
# --- relaves ---
A = capa('relaves/30'); di('RELAVES', len(A), 'filas; ID distintos', len({f['properties']['ID'] for f in A})); filas = []; fuera = []; otra = []; natural = 0
CAMPOS = ['id', 'nombre', 'faena', 'empresa', 'comuna', 'region', 'estado', 'tipo', 'metodo', 'recurso', 'volumen_autorizado', 'tonelaje_autorizado', 'aprobacion', 'lat', 'lon']
for f in A:
    p = f['properties']; lo, la = f['geometry']['coordinates'][:2]; i = comuna(lo, la)
    if i is None: fuera.append((p['ID'], round(la, 4), round(lo, 4), round(lejos(lo, la), 2)))
    elif int(p['CUT_COM']) != CUT[i]: otra.append((p['ID'], p['COMUNA'], NOM[i]))
    rut = re.sub(r'\D', '', lim(p['RUT_EMPRESA_O_PRODUCTOR_MINERO']).split('-')[0]); persona = bool(rut) and int(rut) < 50_000_000; natural += persona  # bajo 50 millones el RUT es de una persona, no de una empresa: su nombre no se copia
    filas.append([p['ID'], lim(p['NOMBRE_INSTALACION']), lim(p['NOMBRE_FAENA']), 'Persona natural' if persona else lim(p['NOMBRE_EMPRESA_O_PRODUCTOR_MINE']), p['COMUNA'], p['REGION'], p['ESTADO_INSTALACION_2026'], lim(p['TIPO_DEPOSITO']), lim(p['METODO_CONSTRUCTIVO_MURO']), lim(p['RECURSO']), p['VOL_AUTORIZADO'], p['TONELAJE_AUTORIZADO'], (p['FECHA_RES_APRUEBA'] or '')[:10], round(la, 5), round(lo, 5)])
di('fuera del límite censal de Chile:', len(fuera), fuera); di('en otra comuna que la escrita:', len(otra), otra[:60]); di('titular persona natural (nombre omitido):', natural)
di('estado', dict(C(f[6] for f in filas))); di('sin volumen', sum(f[10] is None for f in filas), 'volumen 0', sum(f[10] == 0 for f in filas), 'sin nombre', sum(not f[1] for f in filas), 'sin empresa', sum(not f[3] for f in filas))
cer = []; k = math.cos(math.radians(30))
for i in range(len(filas)):
    for j in range(i): d = math.hypot((filas[i][13]-filas[j][13])*111200, (filas[i][14]-filas[j][14])*111200*k); d < 30 and cer.append((filas[j][0], filas[i][0], round(d), filas[j][1], filas[i][1]))
di('pares a menos de 30 m:', len(cer), cer[:20]); rep = {k: v for k, v in C((f[1], f[2], f[4]) for f in filas).items() if v > 1}; di('mismo nombre, faena y comuna:', len(rep), list(rep.items())[:8])
escribe('relaves.json', {'capa': 'relaves', 'cita': 'SERNAGEOMIN (2026). Catastro de Depósitos de Relaves 2026', 'campos': CAMPOS, 'filas': filas})
# --- remociones ---
L = [f for f in capa('rm')]; di('REMOCIONES', len(L)); cod = {}
for f in L:  # los campos vienen a veces en código y a veces en texto; las columnas d_ traen el texto de los códigos
    p = f['properties']
    for a, b in (('NOMBRE_RM', 'd_NOMBRE_R'), ('DETONANTE', 'd_DETONANT'), ('MES_EVENTO', 'd_MES_EVEN'), ('METODO', 'd_METODO'), ('PREC_COORD', 'd_PREC_COO')):
        if lim(p[b]) and lim(p[a]): cod[p[a]] = lim(p[b])
MES = {m: i+1 for i, m in enumerate('Enero Febrero Marzo Abril Mayo Junio Julio Agosto Septiembre Octubre Noviembre Diciembre'.split())}
v = lambda p, a: (lambda x: '' if x in ('Sin información', '') else x)(cod.get(p[a], lim(p[a])))
con, sin, mal = [], [], C(); motivo = C(); ejemplos = collections.defaultdict(C)
for f in L:
    p = f['properties']; lo, la = f['geometry']['coordinates'][:2]; a = p['ANO_EVENTO'] or 0; det = v(p, 'DETONANTE'); prec = v(p, 'PREC_COORD'); mm = v(p, 'MES_EVENTO'); mes = MES.get(mm) or (int(mm) if mm.isdigit() and 1 <= int(mm) <= 12 else 0); dia = lim(p['DIA_EVENTO'])
    if 'provincia' in prec or 'regiones' in prec or 'comuna' in prec: mal[prec] += 1; continue  # ubicada solo en la comuna, provincia o región: un punto exacto sería falso
    if comuna(lo, la) is None and lejos(lo, la) > 1: mal['a más de 1 km de Chile'] += 1; continue
    tipo = lim(p['d_SUBTIPO']); nom = v(p, 'NOMBRE_RM'); lev = a in (2022, 2023) and not det  # sin detonante y con año 2022 o 2023: es la fecha del levantamiento, no la del hecho
    motivo['sin año' if not a else 'año del levantamiento' if lev else 'con fecha'] += 1
    if a and not lev: con.append([tipo, nom, a, mes, dia if re.fullmatch(r'[\d ay]+', dia) else '', det, 'aproximada' if 'aproximadas' in prec else 'exacta' if 'exactas' in prec else '', lim(p['FUENTE_INF']), round(la, 5), round(lo, 5)])
    else: sin.append([tipo, round(la, 4), round(lo, 4)])
    if lev: ejemplos[a][(p['REGION'], mes)] += 1
di('descartadas por ubicación:', dict(mal)); di('fechas:', dict(motivo)); di('años que son del levantamiento:', {k: v.most_common(6) for k, v in ejemplos.items()})
di('con fecha: años', min(f[2] for f in con), max(f[2] for f in con), 'detonante', dict(C(f[5] for f in con)), 'tipo', dict(C(f[0] for f in con))); vistos = C((f[0], f[2], f[8], f[9]) for f in con); di('repetidas exactas entre las con fecha:', sum(n-1 for n in vistos.values()))
u = {}; [u.setdefault((f[0], f[2], f[3], f[8], f[9]), f) for f in con]; con = sorted(u.values(), key=lambda f: (-f[2], -f[3])); fue = sorted({f[7] for f in con}); ix = {x: i for i, x in enumerate(fue)}
for f in con: f[7] = ix[f[7]]
cita = 'SERNAGEOMIN. Catálogo de eventos de remociones en masa'
escribe('remociones.json', {'capa': 'remociones', 'cita': cita, 'campos': ['tipo', 'detalle', 'anio', 'mes', 'dia', 'detonante', 'ubicacion', 'fuente', 'lat', 'lon'], 'fuentes': fue, 'filas': con})
escribe('remociones-sin-fecha.json', {'capa': 'remociones-sin-fecha', 'cita': cita, 'tipos': (T := sorted({f[0] for f in sin})), 'campos': ['tipo', 'lat', 'lon'], 'filas': [[T.index(f[0]), f[1], f[2]] for f in sorted(sin, key=lambda f: (round(f[1], 1), f[2]))]}); di('quedan', len(con), 'con fecha y', len(sin), 'sin fecha')
