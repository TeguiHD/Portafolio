"""
El modelo de «Subtitula»: Asr4All en español (55,6 millones de parámetros), en su tramo de 640 ms, con las matrices en 8 bits.
De 235 MB quedan 76. Las convoluciones siguen en coma flotante: en 8 bits el navegador las hace más lento. Salen tres redes (vivo: escribe lo
que se oye; segunda: vuelve a leerlo y pone mayúsculas y signos; cola: lo mismo con lo último que se dijo) y piezas.json, con las sílabas.

Licencia: «Model Weights License (Restricted Use) 1.0». Permite uso comercial y accesibilidad; prohíbe vigilar, oír a escondidas y perfilar por la voz.
Obliga a entregar la licencia con el modelo, a decir que es un derivado modificado y a que quien lo use acepte esos límites (/terminos#subtitula).

    # La carpeta onnx/ y LICENSE de https://huggingface.co/futo-org/asr4all-m-es (commit 0290ab55)
    python3 -I scripts/modelos/subtitula-achicar.py <carpeta de asr4all-m-es> <carpeta de salida>
"""
import json, os, shutil, sys, tempfile
import onnx
from onnx import helper, numpy_helper
from onnxruntime.quantization import QuantType, quantize_dynamic

REDES = {"vivo": "stream_c16r4", "segunda": "pcec_c16", "cola": "pcec_c16_flush"}
AVISO = """Derivado de Asr4All, modificado.

Este modelo se hizo a partir de Asr4All en español (https://huggingface.co/futo-org/asr4all-m-es, revisión 0290ab55) y fue modificado: se tomó un solo
tramo de tiempo y sus matrices se pasaron a 8 bits. Está sujeto a la licencia de LICENCIA.txt, en esta misma carpeta, que limita para qué se puede usar.

This model is derived from Asr4All and is subject to the license in LICENCIA.txt. The weights have been modified (a single streaming tier, 8-bit matrices).
"""

def abrir(ruta):
    m = onnx.load(ruta)
    for i in m.graph.initializer: i.ClearField("external_data"); i.data_location = 0
    usa = {n.domain for n in m.graph.node} | {""}; quedan = [o for o in m.opset_import if o.domain in usa]
    del m.opset_import[:]; m.opset_import.extend(quedan); return m

def separar(m):
    """Gemm(A, B, C) pasa a MatMul(A, B') + Add(C): el cuantizador solo toma los MatMul."""
    g = m.graph; pesos = {i.name: i for i in g.initializer}; nodos, vueltos = [], {}
    for n in g.node:
        a = {x.name: helper.get_attribute_value(x) for x in n.attribute}
        if n.op_type != "Gemm" or n.input[1] not in pesos or a.get("transA", 0) or a.get("alpha", 1.0) != 1.0 or a.get("beta", 1.0) != 1.0: nodos.append(n); continue
        w = n.input[1]
        if a.get("transB", 0):
            if w not in vueltos: t = numpy_helper.from_array(numpy_helper.to_array(pesos[w]).T.copy(), w + "_T"); g.initializer.append(t); vueltos[w] = t.name
            w = vueltos[w]
        if len(n.input) > 2 and n.input[2]:
            nodos += [helper.make_node("MatMul", [n.input[0], w], [n.output[0] + "_mm"], name=n.name + "_mm"), helper.make_node("Add", [n.output[0] + "_mm", n.input[2]], [n.output[0]], name=n.name + "_add")]
        else: nodos.append(helper.make_node("MatMul", [n.input[0], w], [n.output[0]], name=n.name + "_mm"))
    del g.node[:]; g.node.extend(nodos); usados = {x for n in g.node for x in n.input}
    quedan = [i for i in g.initializer if i.name in usados]; del g.initializer[:]; g.initializer.extend(quedan); return m

def main(entra, sale):
    os.makedirs(sale, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=sale) as t:
        for nombre, de in REDES.items():
            onnx.save(separar(abrir(os.path.join(entra, "onnx", de + ".onnx"))), os.path.join(t, "m.onnx"))
            quantize_dynamic(os.path.join(t, "m.onnx"), os.path.join(sale, nombre + ".onnx"), op_types_to_quantize=["MatMul"], per_channel=True, weight_type=QuantType.QInt8, extra_options={"MatMulConstBOnly": True})
    p = json.load(open(os.path.join(entra, "onnx", "metadata.json"), encoding="utf-8"))["pcec"]; c = p["ctrl"]
    signos = {c["cap"]: "Aa", c["allcaps"]: "AA", c["period"]: ".", c["comma"]: ",", c["question"]: "?"}
    with open(os.path.join(sale, "piezas.json"), "w", encoding="utf-8") as f: json.dump({"piezas": p["vocab"], "nada": p["blank_id"], "signos": signos}, f, ensure_ascii=False, separators=(",", ":"))
    shutil.copy(os.path.join(entra, "LICENSE"), os.path.join(sale, "LICENCIA.txt"))
    with open(os.path.join(sale, "LEEME.txt"), "w", encoding="utf-8") as f: f.write(AVISO)

main(*sys.argv[1:3])
