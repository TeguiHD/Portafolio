"""
El modelo de «Trino» (/ia/trino): BirdNET+ V3.0 (Cornell y TU Chemnitz, pesos Apache-2.0) reconoce 11.725 especies y
sonidos. Se deja la última capa solo con las aves y anfibios de Chile y unos pocos sonidos de fondo, sale el puntaje sin
pasar por la sigmoide y los pesos se guardan en 8 bits por canal (se pasan a float32 al cargar). El resto no cambia.

    # BirdNET+_V3.0_Global_12K_FP32.onnx y _Labels.csv: https://zenodo.org/records/24362980
    # aves.json: la lista de especies con registros en Chile (trino-datos.py)
    python3 -I trino-podar.py <modelo.onnx> <Labels.csv> <aves.json> <salida.onnx> <salida clases.json> [8|16 [tope]]

Con «16» los pesos quedan en float16; con un tope (0.006), los que en 8 bits se alejan más que eso también. El efecto de los 8 bits se midió con las mismas grabaciones: trino-medir.py.
"""
import csv, json, sys
import numpy as np, onnx
from onnx import helper, numpy_helper as h, TensorProto

# Nombres que cambiaron entre iNaturalist (la lista) y BirdNET (el modelo).
SINONIMOS = {"Oressochen melanopterus": "Chloephaga melanoptera", "Sylviorthorhynchus desmursii": "Sylviorthorhynchus desmurii", "Oxyura ferruginea": "Oxyura jamaicensis"}
NUEVAS = ["Veniliornis lignarius", "Numenius hudsonicus", "Eupsophus roseus"]
FONDO = {"Homo sapiens": "voz de personas", "Canis familiaris": "un perro", "Felis catus": "un gato", "Music": "música", "Motor vehicle": "vehículos", "Engine": "un motor", "Aircraft": "un avión", "Siren": "una sirena",
         "Vehicle horn": "una bocina", "Train": "un tren", "Chainsaw": "una motosierra", "Power tool": "una herramienta eléctrica", "Hammer": "martillazos", "Fireworks": "fuegos artificiales", "Bos taurus": "vacas", "Ovis aries": "ovejas"}

def main(origen, etiquetas, aves, salida, salida_clases, bits="8", tope="1"):
    m = onnx.load(origen); g = m.graph
    et = {r["scientific_name"]: int(r["ix"]) for r in csv.DictReader(open(etiquetas, encoding="utf-8"))}; total = len(et)
    lista = [e["n"] for e in json.load(open(aves, encoding="utf-8"))["especies"]] + NUEVAS
    esp = [(n, et[SINONIMOS.get(n, n)]) for n in dict.fromkeys(lista) if SINONIMOS.get(n, n) in et]
    fondo = [(FONDO[n], et[n]) for n in FONDO if n in et]; I = np.array([i for _, i in esp] + [i for _, i in fondo]); K = len(I)
    for t in g.initializer:
        if total in t.dims: a = h.to_array(t); eje = a.shape.index(total); print("poda", t.name, a.shape); t.CopyFrom(h.from_array(np.take(a, I, axis=eje), t.name))
        elif t.data_type == TensorProto.INT64 and total in h.to_array(t).reshape(-1): a = h.to_array(t).copy(); a[a == total] = K; print("forma", t.name); t.CopyFrom(h.from_array(a, t.name))
    ultimo = next(n for n in g.node if "predictions" in n.output); assert ultimo.op_type == "Sigmoid"
    ultimo.CopyFrom(helper.make_node("Identity", [ultimo.input[0]], ["puntajes"]))
    del g.output[:]; g.output.append(helper.make_tensor_value_info("puntajes", TensorProto.FLOAT, ["n", K]))
    vivos, nn = {"puntajes"}, []
    for n in reversed(g.node):
        if any(o in vivos for o in n.output): nn.append(n); vivos.update(n.input)
    nn.reverse()
    usa = {}
    for n in nn:
        for k, x in enumerate(n.input): usa.setdefault(x, []).append((n.op_type, k))
    nuevos, antes, peor, tope = [], [], [], float(tope)
    def dieciseis(nombre, a): nuevos.append(h.from_array(a.astype(np.float16), nombre + "_16")); antes.append(helper.make_node("Cast", [nombre + "_16"], [nombre], to=TensorProto.FLOAT))
    for t in g.initializer:
        if t.name not in vivos: continue
        a = h.to_array(t); u = usa.get(t.name, [])
        if a.dtype == np.float32 and a.size > 512:
            if bits == "8" and a.ndim >= 2 and all(o in ("Conv", "MatMul", "Gemm") and k == 1 for o, k in u) and not t.name.startswith("preprocess"):
                # Una escala por canal, de salida o de entrada: la que menos se aleja de los pesos de verdad.
                def en8(eje):
                    otros = tuple(i for i in range(a.ndim) if i != eje); s = np.maximum(np.abs(a).max(axis=otros) / 127, 1e-9).astype(np.float32); f = [1] * a.ndim; f[eje] = -1
                    q = np.clip(np.round(a / s.reshape(f)), -127, 127); return float(np.linalg.norm(a - q * s.reshape(f)) / np.linalg.norm(a)), eje, q, s
                e, eje, q, s = min((en8(i) for i in range(2)), key=lambda x: x[0]); peor.append(e)
                if e > tope: dieciseis(t.name, a); continue
                nuevos += [h.from_array(q.astype(np.int8), t.name + "_8"), h.from_array(s, t.name + "_s"), h.from_array(np.zeros(len(s), np.int8), t.name + "_z")]
                antes.append(helper.make_node("DequantizeLinear", [t.name + "_8", t.name + "_s", t.name + "_z"], [t.name], axis=eje))
            else: dieciseis(t.name, a)
        else: nuevos.append(t)
    del g.node[:]; g.node.extend(antes + nn); del g.initializer[:]; g.initializer.extend(nuevos); del g.value_info[:]
    onnx.checker.check_model(m); onnx.save(m, salida)
    json.dump({"especies": [n for n, _ in esp], "sonidos": [n for n, _ in fondo], "faltan": [n for n in lista if SINONIMOS.get(n, n) not in et]}, open(salida_clases, "w"), ensure_ascii=False)
    if peor: print("en 8 bits", sum(e <= tope for e in peor), "de", len(peor), "error medio %.4f" % np.mean(peor))
    print(len(esp), "especies y", len(fondo), "sonidos de fondo")

if __name__ == "__main__": main(*sys.argv[1:8])
