#!/usr/bin/env python3
"""160 familias al azar resueltas con la cuenta de referencia (calcula.py). Son el dato de tests/e2e/kit-logica.spec.ts; se rehacen cuando cambia reglas.json:

  python3 -I scripts/emergencia/kit/familias.py > tests/e2e/datos/kit-familias.json
"""
import importlib.util, json, random, sys
from pathlib import Path
sys.dont_write_bytecode = True
BASE = Path(__file__).resolve().parent
s = importlib.util.spec_from_file_location("calcula", BASE / "calcula.py"); c = importlib.util.module_from_spec(s); s.loader.exec_module(c)
d = json.load(open(f"{BASE}/reglas.json", encoding="utf-8")); FUERA = {"agua_guagua_lista"}
usa = sorted({r["cuenta"] for r in d["reglas"]} | {x for r in d["reglas"] for x in r["resta"] + r["activa_si"]})
ESPECIAL = [x for x in usa if x not in ("hogar", "persona", "persona_no_guagua", "mascota", "guagua_polvo", "gato", "perro") and not x.startswith("guagua")]
def corto(v): v = float(v); return int(v) if v == int(v) else round(v, 4)
def resuelve(e): f = [x for x in c.calcular(d, e) if x[0]["id"] not in FUERA]; return {r["id"]: [corto(a), corto(b)] for r, a, b in f}
r = random.Random(20261229); azar = []
for i in range(160):
    g = r.choice([0, 0, 0, 1, 1, 2]); p = r.randint(1, 9); e = {"dias": r.choice([3, 7, 14]), "persona": p + g}
    if g:
        e["guagua"] = g; toma = r.choice(["guagua_pecho", "guagua_polvo_hervido", "guagua_polvo_desechable"]); e[toma] = g
        if toma == "guagua_pecho": e["lactancia"] = 1
        if r.random() < .4: e["guagua_solidos"] = g
    for a in ("gato", "perro"):
        if r.random() < .35: e[a] = r.randint(1, 4)
    for x in ESPECIAL:
        if r.random() < .16: e[x] = r.randint(1, p) if x not in ("auto", "invierno_sur", "zona_incendio") else 1
    if e.get("concentrador"): e["oxigeno"] = max(e.get("oxigeno", 0), e["concentrador"])
    if e.get("oxigeno"): e["parametros"] = {"flujo_lpm": r.choice([.5, 1, 1.5, 2, 3, 4.5]), "horas_dia": r.choice([8, 12, 15.5, 24]), "potencia_w": r.choice([180, 300, 350.5, 590])}
    if e.get("guagua_solidos"): e.setdefault("parametros", {})["porciones_dia"] = r.choice([2, 3, 4])
    if e.get("incontinencia"): e.setdefault("parametros", {})["panales_dia"] = r.choice([3, 4, 6])
    azar.append([e, resuelve(e)])
ej = d["ejemplo"]
filas = lambda l: "[\n" + ",\n".join(json.dumps(x, ensure_ascii=False, separators=(",", ":")) for x in l) + "\n]"
print('{"version":%s,"ejemplo":%s,"casos":%s,"azar":%s}' % (json.dumps(d["version"]), json.dumps({"entrada": ej["entrada"], "a_mano": {k: v[1] for k, v in ej["a_mano"].items()}, "totales": ej["totales_a_mano"]}, ensure_ascii=False, separators=(",", ":")), filas(d["casos_de_prueba"]), filas(azar)))
