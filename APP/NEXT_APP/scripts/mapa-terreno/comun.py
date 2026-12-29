"""Lo común de las capas de terreno: cuadrícula Mercator, PNG paletizado de un canal y archivo PMTiles v3. Sin dependencias fuera de numpy."""
import math, struct, zlib, gzip, hashlib, json, os
import numpy as np
# La cuadrícula de trabajo es la del zoom 10 con teselas de 256 px, desde la tesela (X0, Y0). Va de Isla de Pascua a la frontera y de Visviri a Diego Ramírez;
# parte en múltiplos de 64 para que calce hasta el zoom 4. Los archivos intermedios son dispersos: lo que está fuera de Chile no ocupa disco y se lee como 0, «sin dato».
Z = 10; X0, Y0, NX, NY = 192, 512, 192, 256
R = 6378137.0; BORDE = math.pi*R
def lon_px(lo, z=Z): return (np.asarray(lo)+180)/360*256*2**z
def lat_px(la, z=Z): return (1-np.arcsinh(np.tan(np.radians(la)))/math.pi)/2*256*2**z
def px_lat(y, z=Z): return np.degrees(np.arctan(np.sinh(math.pi*(1-2*np.asarray(y)/(256*2**z)))))
def metros_px(y, z=Z): return 2*BORDE/(256*2**z)*np.cos(np.radians(px_lat(y, z)))  # lado real de un píxel a esa altura
def forma(z=Z): q = Z-z; return NY*256 >> q, NX*256 >> q
class Malla:
    """Archivo intermedio de la cuadrícula, guardado por bloques de 1024 × 1024 celdas (4 × 4 teselas) para escribir y leer de corrido. Lo no escrito se lee como 0, «sin dato», y no ocupa disco."""
    L = 1024
    def __init__(s, n, tipo=np.uint8, z=Z, carpeta='/t/datos'):
        f = f'{carpeta}/{n}{"" if z == Z else f"-z{z}"}.malla'; q = 4 << (Z-z); s.ny, s.nx, s.z, s.tipo = -(-NY//q), -(-NX//q), z, tipo; s.m = np.memmap(f, tipo, 'r+' if os.path.exists(f) else 'w+', shape=(s.ny, s.nx, s.L, s.L))
    def trozos(s, y0, y1, x0, x1):
        for by in range(max(0, y0//s.L), min(s.ny, (y1-1)//s.L+1)):
            for bx in range(max(0, x0//s.L), min(s.nx, (x1-1)//s.L+1)):
                a, b, c, d = max(y0, by*s.L), min(y1, (by+1)*s.L), max(x0, bx*s.L), min(x1, (bx+1)*s.L); yield (by, bx, slice(a-by*s.L, b-by*s.L), slice(c-bx*s.L, d-bx*s.L)), (slice(a-y0, b-y0), slice(c-x0, d-x0))
    def lee(s, y0, y1, x0, x1):
        o = np.zeros((y1-y0, x1-x0), s.tipo)
        for a, b in s.trozos(y0, y1, x0, x1): o[b] = s.m[a]
        return o
    def pone(s, y0, x0, v, si=None):
        for a, b in s.trozos(y0, y0+v.shape[0], x0, x0+v.shape[1]): s.m[a] = v[b] if si is None else np.where(si[b], v[b], s.m[a])
    def puntos(s, y, x): return s.m[y//s.L, x//s.L, y % s.L, x % s.L]
    def pone_puntos(s, y, x, v):
        o = np.lexsort((x % s.L, y % s.L, x//s.L, y//s.L)); y, x, v = y[o], x[o], v[o]; s.m[y//s.L, x//s.L, y % s.L, x % s.L] = v
# --- PNG paletizado -------------------------------------------------------
def _trozo(t, d): return struct.pack('>I', len(d))+t+d+struct.pack('>I', zlib.crc32(t+d))
def _filtros(a):
    """Las cinco variantes de cada fila (sin filtro, izquierda, arriba, promedio y Paeth); se elige por fila la de menor suma."""
    h, w = a.shape; x = a.astype(np.int16); iz = np.zeros_like(x); iz[:, 1:] = x[:, :-1]; ar = np.zeros_like(x); ar[1:] = x[:-1]; di = np.zeros_like(x); di[1:, 1:] = x[:-1, :-1]
    p = iz+ar-di; pa, pb, pc = abs(p-iz), abs(p-ar), abs(p-di); pae = np.where((pa <= pb) & (pa <= pc), iz, np.where(pb <= pc, ar, di))
    V = np.stack([x, x-iz, x-ar, x-((iz+ar) >> 1), x-pae]).astype(np.uint8); s = np.minimum(V, 256-V.astype(np.int16)).sum(2); return V, s.argmin(0)
def png(a, paleta, bits=8):
    """a: valores (uint8). paleta: lista de (r, g, b, alfa). La página cambia PLTE y tRNS por los colores del tema; los valores no se tocan."""
    h, w = a.shape; n = len(paleta); assert a.max() < n <= 2**bits, (int(a.max()), n, bits)
    if bits < 8: k = 8//bits; b = a.reshape(h, w//k, k); a = sum(b[:, :, i].astype(np.uint8) << (8-bits*(i+1)) for i in range(k)).astype(np.uint8)
    ceros = np.zeros((h, 1), np.uint8); crudas = [np.hstack([ceros, a]).tobytes()]
    V, m = _filtros(a); crudas.append(np.hstack([m[:, None].astype(np.uint8), V[m, np.arange(h)]]).tobytes())
    mejor = None
    for c in crudas:
        for est in (zlib.Z_DEFAULT_STRATEGY, zlib.Z_FILTERED):
            o = zlib.compressobj(9, zlib.DEFLATED, 15, 9, est); d = o.compress(c)+o.flush()
            if mejor is None or len(d) < len(mejor): mejor = d
    plte = b''.join(bytes(c[:3]) for c in paleta); trns = bytes(c[3] for c in paleta); trns = trns.rstrip(b'\xff')
    return b'\x89PNG\r\n\x1a\n'+_trozo(b'IHDR', struct.pack('>IIBBBBB', w, h, bits, 3, 0, 0, 0))+_trozo(b'PLTE', plte)+(_trozo(b'tRNS', trns) if trns else b'')+_trozo(b'IDAT', mejor)+_trozo(b'IEND', b'')
def grises(n): return [(0, 0, 0, 0)]+[(round(255*(i-1)/max(1, n-2)),)*3+(255,) for i in range(1, n)]  # paleta de muestra: 0 es «sin dato» y va transparente
# --- PMTiles v3 -----------------------------------------------------------
def id_tesela(z, x, y):
    a = (4**z-1)//3; s = 1 << (z-1) if z else 0
    while s:
        rx, ry = int(bool(x & s)), int(bool(y & s)); a += s*s*((3*rx) ^ ry)
        if not ry:
            if rx: x, y = s-1-(x & (s-1)), s-1-(y & (s-1))
            x, y = y, x
        s >>= 1
    return a
def _varint(v):
    o = bytearray()
    while True:
        if v < 128: o.append(v); return bytes(o)
        o.append(v & 127 | 128); v >>= 7
def _dir(E):
    b = bytearray(_varint(len(E))); u = 0
    for e in E: b += _varint(e[0]-u); u = e[0]
    for e in E: b += _varint(e[3])
    for e in E: b += _varint(e[2])
    for i, e in enumerate(E): b += _varint(0 if i and e[1] == E[i-1][1]+E[i-1][2] else e[1]+1)
    return gzip.compress(bytes(b), 9, mtime=0)
def pmtiles(ruta, teselas, meta, tipo=2, caja=(-109.6, -56.8, -66.3, -17.3), comp=1):
    """teselas: {(z, x, y): bytes}. tipo 1 vectorial, 2 PNG, 4 WebP. comp 1 sin comprimir, 2 gzip. Las iguales se guardan una vez."""
    L = sorted((id_tesela(*k), v) for k, v in teselas.items()); visto = {}; datos = bytearray(); E = []
    for i, v in L:
        h = hashlib.sha256(v).digest()
        if h not in visto: visto[h] = (len(datos), len(v)); datos += v
        o, n = visto[h]
        if E and E[-1][1] == o and E[-1][0]+E[-1][3] == i: E[-1][3] += 1
        else: E.append([i, o, n, 1])  # id, posición, largo, repeticiones
    raiz, hojas = _dir(E), b''
    paso = 2048
    while len(raiz) > 16257:
        hs = bytearray(); r = []
        for i in range(0, len(E), paso): d = _dir(E[i:i+paso]); r.append([E[i][0], len(hs), len(d), 0]); hs += d
        raiz, hojas = _dir(r), bytes(hs); paso *= 2
    m = gzip.compress(json.dumps(meta, ensure_ascii=False).encode(), 9, mtime=0); zs = [k[0] for k in teselas]; p = 127; e7 = lambda v: round(v*1e7)
    cab = b'PMTiles\x03'+struct.pack('<QQQQQQQQQQQ', p, len(raiz), p+len(raiz), len(m), p+len(raiz)+len(m), len(hojas), p+len(raiz)+len(m)+len(hojas), len(datos), len(L), len(E), len(visto))
    cab += struct.pack('<BBBBBBiiiiBii', 1, 2, comp, tipo, min(zs), max(zs), e7(caja[0]), e7(caja[1]), e7(caja[2]), e7(caja[3]), min(max(zs), 5), e7(-71), e7(-35)); assert len(cab) == 127, len(cab)
    with open(ruta, 'wb') as f: f.write(cab+raiz+m+hojas+datos)
    t = sorted(len(v) for v in teselas.values()); return {'teselas': len(L), 'distintas': len(visto), 'bytes': 127+len(raiz)+len(m)+len(hojas)+len(datos), 'mayor': t[-1], 'mediana': t[len(t)//2], 'por_zoom': {z: [sum(1 for k in teselas if k[0] == z), sum(len(v) for k, v in teselas.items() if k[0] == z)] for z in sorted(set(zs))}}
