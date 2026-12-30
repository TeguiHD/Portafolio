"""Los elementos de Bessel de cada eclipse de sol y de luna de 2027 a 2075: src/modules/eclipse/datos/eclipses.json, que usa cuenta.ts.

    pip install skyfield numpy
    python3 elementos.py de440s.bsp eclipses.json     # https://naif.jpl.nasa.gov/pub/naif/generic_kernels/spk/planets/

Sol: `x`, `y` (dónde cae el eje de la sombra en el plano que pasa por el centro de la Tierra), `d`, `m` (hacia dónde apunta: declinación y ángulo horario en
Greenwich, en grados), `p`, `u` (radio de la penumbra y de la umbra en ese plano) y `f` (tangentes de los conos). En radios de la Tierra y horas desde el máximo.
Luna: `x`, `y` (centro de la Luna respecto del centro de la sombra, este y norte), `p`, `u` (radio de la penumbra y de la umbra), todo en radios de la Luna;
`d`, `m` (declinación y ángulo horario de la Luna en Greenwich) y `r` (distancia en radios de la Tierra).
La sombra de la Tierra va agrandada como la usa la NASA (Danjon, 1951): el paralaje de la Luna por 1,01.
"""
import json
import sys

import numpy as np
from skyfield.api import load, load_file

ts, e = load.timescale(builtin=True), load_file(sys.argv[1])
tierra, sol, luna = e["earth"], e["sun"], e["moon"]
RT, RS, K1, K2 = 6378.137, 696000.0, 0.2725076, 0.2722810

P = np.polynomial.polynomial
EPOCA = 2440587.5  # 1-01-1970, para contar segundos en la escala del tiempo terrestre
RHO = 1 - 1 / 298.257223563
E2 = 1 - RHO**2


def vectores(jd):
    t = ts.tt_jd(jd)
    sale = []
    for cuerpo in (sol, luna):
        ra, dec, d = tierra.at(t).observe(cuerpo).apparent().radec(epoch="date")
        sale.append((ra.radians, dec.radians, d.km / RT))
    return t, *sale


def xyz(q):
    a, d, r = q
    return np.array([r * np.cos(d) * np.cos(a), r * np.cos(d) * np.sin(a), r * np.sin(d)])


def solar(jd):
    t, s, m = vectores(jd)
    S, M = xyz(s), xyz(m)
    largo = np.linalg.norm(S - M, axis=0)
    g = (S - M) / largo
    a, d = np.unwrap(np.arctan2(g[1], g[0])), np.arcsin(g[2])
    x = -M[0] * np.sin(a) + M[1] * np.cos(a)
    y = -M[0] * np.sin(d) * np.cos(a) - M[1] * np.sin(d) * np.sin(a) + M[2] * np.cos(d)
    z = (M * g).sum(0)
    rs = RS / RT
    f1, f2 = np.arcsin((rs + K1) / largo), np.arcsin((rs - K2) / largo)
    l1, l2 = (z + K1 / np.sin(f1)) * np.tan(f1), (z - K2 / np.sin(f2)) * np.tan(f2)
    mu = np.degrees(np.unwrap(np.radians(t.gast * 15) - a))
    return t, x, y, d, mu, l1, l2, np.tan(f1), np.tan(f2)


def lunar(jd):
    t, (as_, ds, rs), (am, dm, rm) = vectores(jd)
    ac, dc = as_ + np.pi, -ds
    co = np.sin(dc) * np.sin(dm) + np.cos(dc) * np.cos(dm) * np.cos(am - ac)
    e_, n = np.cos(dm) * np.sin(am - ac), np.cos(dc) * np.sin(dm) - np.sin(dc) * np.cos(dm) * np.cos(am - ac)
    sep = np.arctan2(np.hypot(e_, n), co)
    k = sep / np.hypot(e_, n)
    radio = np.arcsin(K1 / rm)
    pm, ps, ss = np.arcsin(1 / rm), np.arcsin(1 / rs), np.arcsin(RS / RT / rs)
    mu = np.degrees(np.unwrap(np.radians(t.gast * 15) - am))
    return t, e_ * k / radio, n * k / radio, (1.01 * pm + ps + ss) / radio, (1.01 * pm + ps - ss) / radio, np.degrees(dm), mu, rm


def minimo(f, centro, ancho):
    """El instante en que x² + y² es menor: primero una pasada gruesa, después dos ajustes finos."""
    for paso in (ancho, ancho / 25, ancho / 400):
        jd = centro + np.linspace(-paso, paso, 41)
        _, x, y, *_ = f(jd)
        q = x * x + y * y
        i = int(np.clip(np.argmin(q), 2, 38))
        c = np.polyfit(jd[i - 2 : i + 3] - jd[i], q[i - 2 : i + 3], 2)
        centro = jd[i] + np.clip(-c[1] / (2 * c[0]), -paso, paso) if c[0] > 0 else jd[np.argmin(q)]
    return centro


def ajusta(h, v, dec):
    c = P.polyfit(h, v, len(dec) - 1)
    r = [round(float(k), n) for k, n in zip(c, dec)]
    return r, float(np.abs(P.polyval(h, r) - v).max())


peor, soles, lunas = {}, [], []
def anota(cual, v): peor[cual] = max(peor.get(cual, 0), v)
horas = np.linspace(-3.25, 3.25, 79)
CORTE = (2461406.5, 2479303.5)  # 1-01-2027 y 1-01-2076, a las 0 horas
for k in range(334, 942):
    for luz, f in ((0, solar), (0.5, lunar)):
        jd = minimo(f, 2451550.09766 + 29.530588861 * (k + luz), 0.9)
        if not CORTE[0] <= jd - 69.184 / 86400 < CORTE[1]: continue
        seg = round((jd - EPOCA) * 86400)
        jd0 = EPOCA + seg / 86400
        if luz:
            t, x, y, p, u, d, mu, r = f(jd0 + horas / 24)
            m = np.hypot(x, y)
            pen, umb = (p + 1 - m) / 2, (u + 1 - m) / 2
            if pen.max() <= 0: continue
            mu -= 360 * round(mu[39] / 360)
            e_ = {"k": "T" if umb.max() >= 1 else "P" if umb.max() > 0 else "N", "t": seg, "dt": round(float(t.delta_t[39]), 1)}
            mu -= (e_["dt"] - t.delta_t) * 15.0410686 / 3600
            for n, v, dec in (("x", x, (5, 5, 5, 6)), ("y", y, (5, 5, 5, 6)), ("p", p, (5, 5)), ("u", u, (5, 5)), ("d", d, (4, 4, 5)), ("m", mu, (4, 4, 5)), ("r", r, (4, 4))):
                e_[n], q = ajusta(horas, v, dec); anota("luna " + n, q)
            e_["_"] = {"pen": float(pen.max()), "umb": float(umb.max()), "gamma": float(m[39] * K1)}
            lunas.append(e_)
        else:
            t, x, y, d, mu, l1, l2, t1, t2 = f(jd0 + horas / 24)
            # ¿Toca la Tierra? La distancia del eje al borde del disco achatado, en cada instante.
            ang = np.linspace(0, 2 * np.pi, 7201)
            bx, by = np.sin(ang), np.sqrt(1 - E2 * np.cos(d[39]) ** 2) * np.cos(ang)
            fino = np.linspace(-0.1, 0.1, 61)
            lejos = np.array([np.hypot(bx - a, by - b).min() for a, b in zip(np.interp(fino, horas, x), np.interp(fino, horas, y))])
            fuera = x[39] ** 2 + (y[39] ** 2) / (1 - E2 * np.cos(d[39]) ** 2) > 1
            if fuera and lejos.min() >= np.interp(0, horas, l1): continue
            mu -= 360 * round(mu[39] / 360)
            e_ = {"k": "P", "t": seg, "dt": round(float(t.delta_t[39]), 1)}
            mu -= (e_["dt"] - t.delta_t) * 15.0410686 / 3600
            for n, v, dec in (("x", x, (6, 6, 7, 7)), ("y", y, (6, 6, 7, 7)), ("d", np.degrees(d), (5, 5, 6)), ("m", mu, (5, 5, 6)), ("p", l1, (6, 6, 7)), ("u", l2, (6, 6, 7))):
                e_[n], q = ajusta(horas, v, dec); anota("sol " + n, q)
            e_["f"] = [round(float(t1.mean()), 7), round(float(t2.mean()), 7)]
            # El tipo: el signo del radio de la sombra en el suelo a lo largo de la línea central.
            hh = np.linspace(-3.2, 3.2, 6401)
            X, Y, D, L2, L1 = (P.polyval(hh, np.array(c)) for c in (e_["x"], e_["y"], np.radians(e_["d"]), e_["u"], e_["p"]))
            r1 = np.sqrt(1 - E2 * np.cos(D) ** 2)
            q = 1 - X**2 - (Y / r1) ** 2
            en, central = 3200, q > 0
            if central.any():
                r2 = np.sqrt(1 - E2 * np.sin(D) ** 2)
                s1, c1, s2, c2 = np.sin(D) / r1, np.sqrt(1 - E2) * np.cos(D) / r1, np.sqrt(1 - E2) * np.sin(D) / r2, np.cos(D) / r2
                z = r2 * (np.sqrt(np.maximum(q, 0)) * (c1 * c2 + s1 * s2) - Y / r1 * (s1 * c2 - c1 * s2))
                G2 = (L2 - z * e_["f"][1])[central]
                e_["k"] = "T" if (G2 < 0).all() else "A" if (G2 > 0).all() else "H"
                a, b = (L1 - z * e_["f"][0])[en], (L2 - z * e_["f"][1])[en]
                mag = (a - b) / (a + b)
            else:
                a, b, m = L1[en], L2[en], float(np.interp(0, fino, lejos))
                if lejos.min() < abs(b): e_["k"] = "T" if b < 0 else "A"
                mag = (a - b) / (a + b) if m < abs(b) else (a - m) / (a + b)
            e_["_"] = {"gamma": float(np.hypot(x[39], y[39]) * np.sign(y[39])), "mag": float(mag), "central": bool(central.any())}
            soles.append(e_)
for l in soles + lunas: del l["_"]
fila = lambda l: "[\n" + ",\n".join(json.dumps(x, separators=(",", ":")) for x in l) + "\n]"
texto = '{"sol":' + fila(soles) + ',\n"luna":' + fila(lunas) + "}\n"
open(sys.argv[2], "w").write(texto)
print(len(soles), "de sol,", len(lunas), "de luna,", len(texto), "bytes")
for n, v in peor.items(): print("peor residuo", n, f"{v:.1e}")
