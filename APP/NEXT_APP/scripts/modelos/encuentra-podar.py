"""
El modelo de texto de «Encuentra» (/ia/encuentra): el codificador de texto de SigLIP 2 (google/siglip2-base-patch32-256,
Apache-2.0) en ONNX de 4 bits, con su tabla de palabras podada. La original trae 256.000 piezas (786 MB); aquí quedan las que
salen al pasar a minúsculas (así se entrenó SigLIP 2) listas de palabras frecuentes en español y en inglés y un corpus de libros
en español, más los 256 bytes de respaldo, que bastan para escribir cualquier cosa. Cada fila queda en 8 bits con su escala.

    # text_model_q4.onnx, tokenizer.json, tokenizer_config.json, special_tokens_map.json:
    #   https://huggingface.co/onnx-community/siglip2-base-patch32-256-ONNX (commit 7efccb8)
    # es_50k.txt, en_50k.txt: https://github.com/hermitdave/FrequencyWords (content/2018), solo para elegir qué piezas quedan
    # corpus.json: scripts/estudio-veneno/corpus.py (libros en español de dominio público, de Project Gutenberg)
    python3 -I encuentra-podar.py <carpeta del original> <es_50k.txt> <en_50k.txt> <corpus.json> <carpeta de salida>
"""
import collections, json, os, sys
import numpy as np, onnx
from onnx import helper, numpy_helper as nh, TensorProto
from tokenizers import Tokenizer

def main(origen, es, en, corpus, salida):
    os.makedirs(os.path.join(salida, "onnx"), exist_ok=True)
    tok = Tokenizer.from_file(os.path.join(origen, "tokenizer.json")).compile()
    cuenta = collections.Counter()
    # Todo el español de la lista; del inglés, las 15.000 más comunes (lo que se cuela al buscar: selfie, notebook, pizza).
    for f, n in ((es, 50000), (en, 15000)):
        palabras = [l.split()[0].lower() for l in open(f, encoding="utf-8") if l.strip()][:n]
        for e in tok.encode_batch(palabras): cuenta.update(e.ids)
        for e in tok.encode_batch(["una foto de " + p for p in palabras[:20000]]): cuenta.update(e.ids)
    libros = collections.Counter()
    trozos = json.load(open(corpus, encoding="utf-8"))["trozos"]
    for i in range(0, len(trozos), 20000):
        for e in tok.encode_batch([t.lower() for t in trozos[i:i + 20000]]): libros.update(e.ids)
    vocab = json.load(open(os.path.join(origen, "tokenizer.json"), encoding="utf-8"))
    pieza = {v: k for k, v in vocab["model"]["vocab"].items()}
    # Los bytes de respaldo, y los caracteres sueltos de los alfabetos latino, griego y cirílico (el original usa algunos, como el
    # tabulador, en vez de su byte de respaldo).
    quedan = {i for i in range(5)} | {i for i, p in pieza.items() if p.startswith("<0x") and p.endswith(">") and len(p) == 6}
    quedan |= {i for i, p in pieza.items() if len(p) == 1 and ord(p) < 0x530}
    quedan |= {i for i, p in pieza.items() if set(p) == {"▁"}}
    quedan |= set(cuenta) | {i for i, n in libros.items() if n >= 40}
    viejos = sorted(quedan); nuevo = {v: n for n, v in enumerate(viejos)}
    print("piezas:", len(viejos), "de", len(pieza))

    # El tokenizador con los números nuevos; una fusión queda si sus dos partes y su resultado quedan.
    m = vocab["model"]; m["vocab"] = {pieza[v]: nuevo[v] for v in viejos}
    def partes(x): return x if isinstance(x, list) else x.split(" ", 1)
    m["merges"] = [x for x in m["merges"] if all(p in m["vocab"] for p in partes(x)) and "".join(partes(x)) in m["vocab"]]
    vocab["added_tokens"] = [dict(t, id=nuevo[t["id"]]) for t in vocab["added_tokens"] if t["id"] in nuevo]
    pp = vocab.get("post_processor") or {}
    for t in (pp.get("special_tokens") or {}).values(): t["ids"] = [nuevo[i] for i in t["ids"]]
    json.dump(vocab, open(os.path.join(salida, "tokenizer.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    conf = json.load(open(os.path.join(origen, "tokenizer_config.json"), encoding="utf-8"))
    conf["added_tokens_decoder"] = {str(nuevo[int(k)]): v for k, v in conf["added_tokens_decoder"].items() if int(k) in nuevo}
    json.dump(conf, open(os.path.join(salida, "tokenizer_config.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    for f in ("special_tokens_map.json", "config.json", "preprocessor_config.json"):
        open(os.path.join(salida, f), "w").write(open(os.path.join(origen, f)).read())

    # La tabla de palabras: solo las filas que quedan, en 8 bits con una escala por fila.
    g = onnx.load(os.path.join(origen, "text_model_q4.onnx"))
    nombre = "text_model.embeddings.token_embedding.weight"
    w = nh.to_array(next(t for t in g.graph.initializer if t.name == nombre))[viejos]
    escala = np.maximum(np.abs(w).max(1, keepdims=True), 1e-8) / 127
    q = np.clip(np.round(w / escala), -127, 127).astype(np.int8)
    ini = [t for t in g.graph.initializer if t.name != nombre]
    ini += [nh.from_array(q, nombre + "_q8"), nh.from_array(escala.astype(np.float32), nombre + "_escala")]
    del g.graph.initializer[:]; g.graph.initializer.extend(ini)
    nodos = []
    for n in g.graph.node:
        if n.op_type == "Gather" and n.input[0] == nombre:
            ids, sal = n.input[1], n.output[0]
            nodos += [helper.make_node("Gather", [nombre + "_q8", ids], [sal + "_q8"], axis=0),
                      helper.make_node("Cast", [sal + "_q8"], [sal + "_f"], to=TensorProto.FLOAT),
                      helper.make_node("Gather", [nombre + "_escala", ids], [sal + "_e"], axis=0),
                      helper.make_node("Mul", [sal + "_f", sal + "_e"], [sal])]
        else: nodos.append(n)
    del g.graph.node[:]; g.graph.node.extend(nodos)
    onnx.save(g, os.path.join(salida, "onnx", "text_model_quantized.onnx"))

if __name__ == "__main__": main(*sys.argv[1:6])
