"""El mismo eclipse por otro camino, sin elementos de Bessel: dónde se ven el Sol y la Luna desde cada lugar, cada 20 segundos, con Skyfield.

    pip install skyfield numpy
    python3 verdad.py de440s.bsp ../../src/modules/eclipse/datos/lugares.json verdad.json

De aquí salen los resultados de tests/e2e/muestras/eclipse.json. `lado` da hacia dónde queda la Luna mirando de frente, en radios del Sol.
"""
import json
import sys

import numpy as np
from skyfield.api import load, load_file, wgs84

ts, e = load.timescale(builtin=True), load_file(sys.argv[1])
tierra, sol, luna = e["earth"], e["sun"], e["moon"]
RT, RS, K1, K2, INICIO = 6378.137, 696000.0, 0.2725076, 0.2722810, 12.5 * 3600
seg = np.arange(0, 6.5 * 3600 + 1, 20.0)  # de las 12:30 a las 19:00 UTC


def tapado(s, r):
    """Parte del disco del Sol tapada por otro de radio r con el centro a s, en radios del Sol."""
    if s >= 1 + r:
        return 0.0
    if s <= abs(1 - r):
        return min(1.0, r * r)
    a, b = np.arccos((s * s + 1 - r * r) / (2 * s)), np.arccos((s * s + r * r - 1) / (2 * s * r))
    return float((a - np.sin(2 * a) / 2 + r * r * (b - np.sin(2 * b) / 2)) / np.pi)


def ceros(f):
    i = np.where(np.sign(f[:-1]) != np.sign(f[1:]))[0]
    return [float(INICIO + seg[k] + 20 * f[k] / (f[k] - f[k + 1])) for k in i]


def lado(la, lo, segundo):
    o = (tierra + wgs84.latlon(la, lo)).at(ts.utc(2027, 2, 6, 0, 0, segundo))
    s, m = o.observe(sol).apparent(), o.observe(luna).apparent()
    (a, b, d), (c, g, _) = s.altaz(), m.altaz()
    r = np.degrees(np.arcsin(RS / d.km))
    A, C, D = np.radians(a.degrees), np.radians(c.degrees), np.radians((g.degrees - b.degrees + 180) % 360 - 180)
    return float(np.degrees(np.cos(C) * np.sin(D)) / r), float(-np.degrees(np.sin(C) * np.cos(A) - np.cos(C) * np.sin(A) * np.cos(D)) / r)


if __name__ == "__main__":
    t, sale = ts.utc(2027, 2, 6, 12, 30, seg), []
    for nombre, _, la, lo, *_ in json.load(open(sys.argv[2])):
        o = (tierra + wgs84.latlon(la, lo)).at(t)
        s, m = o.observe(sol).apparent(), o.observe(luna).apparent()
        sep, rs = s.separation_from(m).radians, np.arcsin(RS / s.distance().km)
        r1, r2 = np.arcsin(K1 * RT / m.distance().km), np.arcsin(K2 * RT / m.distance().km)
        toca, dentro = ceros(sep - rs - r1), ceros(sep - np.abs(rs - r2))
        # El máximo: cuando hay más diámetro tapado. Entre una muestra y otra se ajusta el cuadrado de la distancia, que no hace punta al pasar por el centro.
        k = int(np.argmin(sep))
        x = np.linspace(-40, 40, 8001)
        cerca = np.sqrt(np.maximum(0, np.polyval(np.polyfit(seg[k - 3 : k + 4] - seg[k], sep[k - 3 : k + 4] ** 2, 4), x)))
        rs_, r1_ = np.interp(seg[k] + x, seg, rs), np.interp(seg[k] + x, seg, r1)
        j = int(np.argmax((rs_ + r1_ - cerca) / (2 * rs_)))
        tm = float(seg[k] + x[j])
        en = lambda v: float(np.interp(tm, seg, v))
        alt, az, _ = s.altaz()
        sale.append({"n": nombre, "empieza": toca[0] if toca else None, "maximo": INICIO + tm, "termina": toca[-1] if len(toca) > 1 else None, "anillo": dentro if len(dentro) == 2 else None,
                     "tapado": tapado(cerca[j] / rs_[j], r1_[j] / rs_[j]), "altura": en(alt.degrees), "azimut": float(np.degrees(np.interp(tm, seg, np.unwrap(az.radians))) % 360)})
    json.dump(sale, open(sys.argv[3], "w"), ensure_ascii=False)
    print(len(sale), "lugares,", sum(1 for x in sale if x["anillo"]), "con anillo")
