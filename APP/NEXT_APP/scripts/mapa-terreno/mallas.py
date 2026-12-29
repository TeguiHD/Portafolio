"""Corta las mallas en teselas PNG de un canal y las guarda en PMTiles. Uso: gdal.sh python3 -I /g/mallas.py bajar | sombra | pendiente | altura | arboles | gente | personas [zoom máximo] [archivo de salida]
Los valores van en el índice de la paleta; el índice 0 es siempre «sin dato». La paleta que trae cada archivo es de muestra: la página pone la suya según el tema."""
import sys, os, json, time; sys.path[:0] = ['/g', '/t/pylib']
import numpy as np; from comun import *
D, t0 = '/t/datos', time.time()
def corta(M, y0, x0, lado=256):  # teselas de un bloque de 1024 × 1024
    for j in range(0, 1024, lado):
        for i in range(0, 1024, lado):
            a = M[j:j+lado, i:i+lado]
            if a.any(): yield (y0*1024+j)//lado, (x0*1024+i)//lado, a
def bloques(M): return [(y, x) for y in range(M.ny) for x in range(M.nx) if M.m[y, x].any()]
def lista():
    f = f'{D}/bloques.json'
    if not os.path.exists(f): json.dump({'chile': bloques(Malla('chile')), 'altura': bloques(Malla('altura', np.uint16))}, open(f, 'w'))
    return {k: [tuple(b) for b in v] for k, v in json.load(open(f)).items()}
def arriba(B, z): return sorted({(y >> (Z-z), x >> (Z-z)) for y, x in B})
def mitad(a, f): h, w = a.shape; return f(a.reshape(h//2, 2, w//2, 2), (1, 3))
def bajar(zmin=4):
    """Versiones a menor zoom: promedio de las cuatro celdas con dato. El tipo de bosque es el que más árboles junta."""
    B = lista()
    for z in range(Z-1, zmin-1, -1):
        de = lambda n, t=np.uint8: (Malla(n, t, z+1), Malla(n, t, z)); alt, pen, chi, arb, bos = de('altura', np.uint16), de('pendiente'), de('chile'), de('arboles-pct'), de('bosque')
        for y, x in arriba(B['altura'], z):
            for j in (0, 1):
                for i in (0, 1):
                    q = (2*y+j, 2*x+i)
                    if q[0] >= alt[0].ny or q[1] >= alt[0].nx: continue
                    s = (y, x, slice(j*512, j*512+512), slice(i*512, i*512+512))
                    for a, b in (alt, pen):
                        v = a.m[q].astype(np.float32); n = mitad(v > 0, np.sum); b.m[s] = np.where(n > 0, np.round(mitad(v, np.sum)/np.maximum(n, 1)), 0).astype(b.tipo)
                    c = chi[0].m[q]; chi[1].m[s] = mitad(c, np.max); v = arb[0].m[q].astype(np.float32); ok = (v > 0) & (c > 0); n = mitad(ok, np.sum); p = np.where(ok, v-1, 0); arb[1].m[s] = np.where(n > 0, 1+np.round(mitad(p, np.sum)/np.maximum(n, 1)), 0).astype(np.uint8)
                    k = bos[0].m[q]; t = np.stack([mitad(p*(k == e), np.sum) for e in range(4)]); bos[1].m[s] = np.where(t.max(0) > 0, t.argmax(0), 0).astype(np.uint8)
        print('zoom', z, round(time.time()-t0), 's', flush=True)
def orilla(chi, y, x, z, km):
    """Cuánto pesa la sombra: 1 en Chile y se apaga en `km` kilómetros hacia afuera, para que no se corte en seco en la frontera."""
    from scipy import ndimage as nd
    q = 4 if z >= 8 else 1; mpx = float(metros_px((Y0*256*1024/2**(Z-z)/1024+y*1024+512), z))*q; m = int(np.ceil(km*1000/mpx))+2; L = 1024//q
    c = chi.lee(y*1024-m*q, (y+1)*1024+m*q, x*1024-m*q, (x+1)*1024+m*q); c = c.reshape(L+2*m, q, L+2*m, q).max((1, 3)) > 0
    if not c.any(): return None
    d = nd.distance_transform_edt(~c, sampling=mpx) if not c.all() else np.zeros(c.shape); f = np.clip(1-d/(km*1000), 0, 1); f = f*f*(3-2*f); return (nd.zoom(f, q, order=1, mode='nearest', grid_mode=True)[m*q:-m*q, m*q:-m*q] if q > 1 else f[m:-m, m:-m]).astype(np.float32)
EXAGERA = {11: 1, 10: 1, 9: 1.35, 8: 1.8, 7: 2.4, 6: 3.4, 5: 4.8, 4: 6.5}
def sombrea(a, mpx, ex, n):
    """a: alturas con un píxel de margen. Luz del noroeste a 45°. Devuelve 1…2n+1 con el plano en n+1: menos es más oscuro y más es más claro."""
    dx = (a[1:-1, 2:]-a[1:-1, :-2])*ex/(2*mpx); dy = (a[2:, 1:-1]-a[:-2, 1:-1])*ex/(2*mpx); r = 2**-.5  # dy crece hacia el sur
    s = (r + r*(dx*r+dy*r))/np.sqrt(1+dx*dx+dy*dy)  # luz desde el noroeste: la ladera que sube hacia el sureste queda de cara a la luz
    return np.where(s >= r, (s-r)/(1-r), (s-r)/r)  # -1 … 1, con 0 en lo plano
def hacer(nombre, zmax, salida, zmin=4):
    B = lista(); T = {}; n = 7
    for z in range(zmax, zmin-1, -1):
        chi = Malla('chile', np.uint8, z); lado = 256
        if nombre == 'sombra':
            alt = Malla('altura', np.uint16, z)
            for y, x in arriba(B['altura'], z):
                f = orilla(chi, y, x, z, 13)
                if f is None: continue
                a = alt.lee(y*1024-1, (y+1)*1024+1, x*1024-1, (x+1)*1024+1).astype(np.float32); a = np.where(a > 0, a-1000, 0); mpx = metros_px(Y0*256/2**(Z-z)+y*1024+np.arange(1024)+.5, z).astype(np.float32)[:, None]
                s = sombrea(a, mpx, EXAGERA[z], n)*f; v = np.clip(np.round(n+1+n*np.sign(s)*np.abs(s)**.85), 1, 2*n+1).astype(np.uint8); v[f <= 0] = 0
                for j, i, t in corta(v, y, x):
                    if (t > 0).any() and not ((t == n+1) | (t == 0)).all(): T[z, (X0 >> (Z-z))+i, (Y0 >> (Z-z))+j] = png(t, grises(2*n+2), 4)
        elif nombre == 'pendiente':
            pen = Malla('pendiente', np.uint8, z)
            for y, x in arriba(B['chile'], z):
                p = pen.m[y, x]; c = chi.m[y, x]; v = np.where((p > 0) & (c > 0), 1+np.minimum(14, (p.astype(int)-1)//6), 0).astype(np.uint8)  # pasos de 3°
                for j, i, t in corta(v, y, x): T[z, (X0 >> (Z-z))+i, (Y0 >> (Z-z))+j] = png(t, grises(16), 4)
        elif nombre == 'arboles':
            arb, bos = Malla('arboles-pct', np.uint8, z), Malla('bosque', np.uint8, z)
            for y, x in arriba(B['chile'], z):
                p = arb.m[y, x].astype(int)-1; k = bos.m[y, x].astype(int); c = chi.m[y, x]; niv = (p >= 10).astype(int)+(p >= 40)+(p >= 70); tipo = np.array([3, 0, 1, 2])[k]  # 0 nativo, 1 plantación, 2 mixto, 3 sin clasificar
                v = np.where((p < 0) | (c == 0), 0, np.where(niv == 0, 1, 1+tipo*3+niv)); sur = px_lat(Y0*256/2**(Z-z)+y*1024+np.arange(1024)+.5, z) < -42
                v[sur] = np.where(v[sur] >= 11, 14, v[sur]); v = v.astype(np.uint8)  # al sur de los 42°, lo que el satélite marca como árbol y el catastro no: casi siempre matorral bajo o turba
                for j, i, t in corta(v, y, x): T[z, (X0 >> (Z-z))+i, (Y0 >> (Z-z))+j] = png(t, grises(15), 4)
        elif nombre == 'altura' and z == zmax:
            alt = Malla('altura', np.uint16, z); lado = 128
            for y, x in arriba(B['chile'], z):
                v = np.where(chi.m[y, x] > 0, alt.m[y, x], 0).astype(int)
                for j, i, t in corta(v, y, x, lado):
                    ok = t > 0; a, b = t[ok].min(), t[ok].max(); paso = max(1, int(np.ceil((b-a)/254))); q = np.where(ok, 1+np.round((t-a)/paso), 0).astype(np.uint8); pal = [(0, 0, 0, 0)]+[((h := int(a+k*paso-1000)+32768) >> 8, h & 255, 0, 255) for k in range(int(q.max()))]
                    T[z+1, (X0 << 1 >> (Z-z))+i, (Y0 << 1 >> (Z-z))+j] = png(q, pal, 8)
        print(nombre, 'zoom', z, len(T), 'teselas', round(time.time()-t0), 's', flush=True)
    r = pmtiles(salida, T, {'name': nombre, 'format': 'png', 'type': 'overlay'}); print(json.dumps(r)); return r
def gente(zmax, salida, salida_malla):
    """Densidad para mirar (hab/km², cuatro pasos por década) y malla de personas por celda del zoom 8, para sumar a la redonda."""
    G = np.load(f'{D}/gente.npz'); C = NX*256; y, x = G['celda']//C, G['celda'] % C; per = G['personas'].astype(float); B = lista()['chile']; T = {}
    for z in range(zmax, 3, -1):
        q = Z-z; c = (y >> q)*(C >> q)+(x >> q); u, inv = np.unique(c, return_inverse=True); s = np.bincount(inv, per); cy, cx = u//(C >> q), u % (C >> q); den = s/(metros_px((Y0*256 >> q)+cy+.5, z)/1000)**2; niv = np.where(den < 1, 2, np.minimum(23, 3+np.floor(4*np.log10(np.maximum(den, 1))))).astype(np.uint8); chi = Malla('chile', np.uint8, z); b = (cy >> 10)*4096+(cx >> 10); o = np.argsort(b, kind='stable'); cy, cx, niv, b = cy[o], cx[o], niv[o], b[o]
        for by, bx in sorted(set(arriba(B, z)) | {(int(k) >> 12, int(k) & 4095) for k in np.unique(b)}):
            v = (chi.m[by, bx] > 0).astype(np.uint8); i, j = np.searchsorted(b, [by*4096+bx, by*4096+bx+1]); v[cy[i:j] & 1023, cx[i:j] & 1023] = niv[i:j]
            for r, k, t in corta(v, by, bx): T[z, (X0 >> q)+k, (Y0 >> q)+r] = png(t, grises(24), 8)
        print('gente zoom', z, len(T), 'mayor densidad', round(den.max()), round(time.time()-t0), 's', flush=True)
        if z == 8:
            P = {}; cod = np.where(s[o] < .05, 0, np.clip(2+np.round(47*np.log10(np.maximum(s[o], .1)/.1)), 2, 255)).astype(np.uint8); print('malla de personas:', len(u), 'celdas, mayor', round(s.max()), '; suma guardada', round(float((.1*10**((cod[cod > 0].astype(float)-2)/47)).sum())), 'de', round(s.sum()))
            for by, bx in sorted(set(arriba(B, z)) | {(int(k) >> 12, int(k) & 4095) for k in np.unique(b)}):
                v = (chi.m[by, bx] > 0).astype(np.uint8); i, j = np.searchsorted(b, [by*4096+bx, by*4096+bx+1]); w = cod[i:j]; v[cy[i:j] & 1023, cx[i:j] & 1023] = np.where(w > 0, w, 1)
                for r, k, t in corta(v, by, bx, 128): P[z+1, (X0 << 1 >> q)+k, (Y0 << 1 >> q)+r] = png(t, grises(256), 8)
            print('personas', json.dumps(pmtiles(salida_malla, P, {'name': 'personas', 'format': 'png', 'type': 'overlay'})))
    print('gente', json.dumps(pmtiles(salida, T, {'name': 'gente', 'format': 'png', 'type': 'overlay'})))
if __name__ == '__main__':
    q = sys.argv[1]; z = int(sys.argv[2]) if len(sys.argv) > 2 else 10; f = sys.argv[3] if len(sys.argv) > 3 else f'/salida/{q}.pmtiles'
    if q == 'bajar': bajar()
    elif q == 'gente': gente(z, f, sys.argv[4] if len(sys.argv) > 4 else '/salida/personas.pmtiles')
    else: hacer(q, z, f)
