"""Los elementos de Bessel del eclipse del 6 de febrero de 2027: los polinomios que usa src/modules/eclipse/cuenta.ts.

    pip install skyfield numpy
    python3 elementos.py de440s.bsp          # https://naif.jpl.nasa.gov/pub/naif/generic_kernels/spk/planets/

La sombra de la Luna se proyecta en un plano que pasa por el centro de la Tierra y mira al Sol. `x`, `y`: dónde cae el eje; `d`, `mu`: hacia dónde
apunta; `l1`, `l2`: radio de la penumbra y de la sombra en ese plano, en radios de la Tierra. Cada uno se ajusta con un polinomio en horas desde
las 16:00 del tiempo de las efemérides. Los radios de la Luna son los dos que usa la NASA en sus tablas.
"""
import json
import sys

import numpy as np
from skyfield.api import load, load_file

ts, e = load.timescale(builtin=True), load_file(sys.argv[1])
tierra, sol, luna = e["earth"], e["sun"], e["moon"]
RT, K1, K2 = 6378.137, 0.2725076, 0.2722810
RS = 696000.0 / RT
horas = np.arange(-3, 3.0001, 1 / 12)
t = ts.tt(2027, 2, 6, 16 + horas)


def posicion(cuerpo):
    ra, dec, d = tierra.at(t).observe(cuerpo).apparent().radec(epoch="date")
    r = d.km / RT
    return np.array([r * np.cos(dec.radians) * np.cos(ra.radians), r * np.cos(dec.radians) * np.sin(ra.radians), r * np.sin(dec.radians)])


S, M = posicion(sol), posicion(luna)
largo = np.linalg.norm(S - M, axis=0)
g = (S - M) / largo
a, d = np.unwrap(np.arctan2(g[1], g[0])), np.arcsin(g[2])
x = -M[0] * np.sin(a) + M[1] * np.cos(a)
y = -M[0] * np.sin(d) * np.cos(a) - M[1] * np.sin(d) * np.sin(a) + M[2] * np.cos(d)
z = (M * g).sum(0)
s1, s2 = (RS + K1) / largo, (RS - K2) / largo
f1, f2 = np.arcsin(s1), np.arcsin(s2)
l1, l2 = (z + K1 / s1) * np.tan(f1), (z - K2 / s2) * np.tan(f2)
mu = np.degrees(np.unwrap(np.radians(t.gast * 15 - np.degrees(a))))

P = np.polynomial.polynomial
sale = {}
for nombre, v, grado in (("x", x, 3), ("y", y, 3), ("d", np.degrees(d), 2), ("mu", mu, 2), ("l1", l1, 2), ("l2", l2, 2)):
    c = P.polyfit(horas, v, grado)
    sale[nombre] = [round(float(k), 8) for k in c]
    print(nombre, sale[nombre], "error máximo del ajuste", f"{np.abs(P.polyval(horas, c) - v).max():.1e}")
sale["tanF1"], sale["tanF2"] = round(float(np.tan(f1).mean()), 7), round(float(np.tan(f2).mean()), 7)
print(json.dumps(sale))
