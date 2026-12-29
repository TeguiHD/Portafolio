#!/usr/bin/env python3
"""La cuenta de referencia del kit: aplica reglas.json a una familia y la compara con el ejemplo hecho a mano.

  python3 -I scripts/emergencia/kit/calcula.py                                       ejemplo y casos de prueba; sale con error si algo no cuadra
  python3 -I scripts/emergencia/kit/calcula.py '{"dias":3,"persona":2,"perro":1}'    otra familia

La página usa su propia cuenta (src/modules/emergencia/kit/cuenta.ts); tests/e2e/kit-logica.spec.ts exige que las dos den lo mismo.
"""
import json, sys
from fractions import Fraction as F
from math import ceil
from pathlib import Path

BASE = Path(__file__).resolve().parent


def contar(quien, e):
    if quien == "hogar": return 1
    if quien == "persona_no_guagua": return e.get("persona", 0) - e.get("guagua", 0)
    if quien == "mascota": return e.get("gato", 0) + e.get("perro", 0)
    if quien == "guagua_polvo": return e.get("guagua_polvo_hervido", 0) + e.get("guagua_polvo_desechable", 0)
    return e.get(quien, 0)


def total(r, e, dias, piso=True):
    """Fórmula única: redondear_arriba(cuenta x cantidad x días x parámetros)."""
    if r["activa_si"] and not any(e.get(x) for x in r["activa_si"]): return F(0)
    n = max(0, contar(r["cuenta"], e) - sum(contar(x, e) for x in r["resta"]))
    v = F(n) * F(str(r["cantidad"]))
    if r["por_dia"]: v *= max(dias, (r["dias_piso"] or 0) if piso else 0)
    for p in r["parametros"]:
        if n and p not in e.get("parametros", {}): raise SystemExit(f"{r['id']}: falta el dato {p}")
        v *= F(str(e.get("parametros", {}).get(p, 0)))
    paso = F(str(r["redondeo"]))
    return ceil(v / paso) * paso


def calcular(d, e):
    filas = []
    for r in d["reglas"]:
        m = r["mochila"]
        casa = F(0) if m == "solo" else total(r, e, e["dias"])
        if m is None: mochila = F(0)
        elif m == "todo": mochila = casa
        else: mochila = total(r, e, 1 if m == "solo" else m["dias"], piso=False)
        if casa or mochila: filas.append((r, casa, mochila))
    return filas


def n(v):
    v = float(v)
    return f"{v:.0f}" if v == int(v) else f"{v:.2f}".rstrip("0").replace(".", ",")


def miles(v):
    return f"{v:,}".replace(",", ".")


def peso(filas, col, origen):
    return sum(f[col] * f[0]["peso_g"] for f in filas if f[0]["peso_origen"] == origen) / 1000


def mostrar(d, e):
    filas = calcular(d, e)
    print(f"{'P':<2}{'casa':>8} {'mochila':>8}  unidad e ítem")
    for r, c, m in sorted(filas, key=lambda f: f[0]["prioridad"]):
        print(f"{r['prioridad']:<2}{n(c):>8} {n(m):>8}  {r['unidad']}: {r['item']}")
    agua = sum(c for r, c, _ in filas if r["grupo"] == "agua")
    comida = sum(c for r, c, _ in filas if r["grupo"] == "comida" and r["unidad"] == "kg")
    bid = ceil(agua / 6); p = next(r["precio"] for r in d["reglas"] if r["id"] == "agua_beber")
    print(f"\nagua {n(agua)} L = {bid} bidones de 6 L (${miles(bid*p['min'])} a ${miles(bid*p['max'])}; clase {p['clase']}, {d['fuentes'][p['fuente']]['fecha']}); comida {n(comida)} kg")
    print("ítems por prioridad:", ", ".join(f"{k}: {sum(1 for f in filas if f[0]['prioridad'] == k)}" for k in (1, 2, 3)))
    for nombre, col in (("casa", 1), ("mochilas", 2)):
        print(f"peso {nombre}: {n(peso(filas, col, 'fisico'))} kg con base física + {n(peso(filas, col, 'estimado'))} kg estimados sin fuente; sin peso: {sum(1 for f in filas if f[col] and f[0]['peso_g'] is None)} ítems")
    solo1 = [f for f in filas if f[0]["prioridad"] == 1]
    print(f"mochilas solo con prioridad 1: {n(peso(solo1, 2, 'fisico'))} kg con base física + {n(peso(solo1, 2, 'estimado'))} kg estimados")
    return filas, agua, bid, comida


def main():
    d = json.load(open(f"{BASE}/reglas.json", encoding="utf-8"))
    if len(sys.argv) > 1:
        mostrar(d, json.loads(sys.argv[1])); return
    ej = d["ejemplo"]; print(ej["lectura"], ej["supuestos"], "", sep="\n")
    filas, agua, bid, comida = mostrar(d, ej["entrada"])
    sale = {r["id"]: c for r, c, _ in filas}
    mal = [f"{k}: a mano {v[1]}, guion {n(sale.get(k, F(0)))}" for k, v in ej["a_mano"].items() if sale.get(k, F(0)) != F(str(v[1]))]
    t = ej["totales_a_mano"]
    for nombre, a, b in (("agua", t["agua_l"], agua), ("bidones", t["bidones_6l"], bid), ("comida", t["comida_kg"], comida)):
        if F(str(a)) != b: mal.append(f"total {nombre}: a mano {a}, guion {n(b)}")
    por_id = {r["id"]: r for r in d["reglas"]}; hechos = 0
    for c in d["casos_de_prueba"]:
        for k, v in c["espera"].items():
            hechos += 1; x = total(por_id[k], c["entrada"], c["entrada"]["dias"])
            if x != F(str(v)): mal.append(f"caso «{c['nombre']}» {k}: espera {v}, guion {n(x)}")
    print(f"\ncomparados: {len(ej['a_mano'])} ítems y 3 totales a mano, {hechos} valores en {len(d['casos_de_prueba'])} casos")
    if mal: sys.exit("NO CUADRA\n" + "\n".join(mal))
    print("TODO CUADRA")


if __name__ == "__main__":
    main()
