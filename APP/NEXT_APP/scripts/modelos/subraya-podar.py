"""
Los dos modelos de «Subraya» en ONNX de 8 bits, con la misma tabla de palabras podada: multilingual-e5-small (Microsoft, MIT), que resume cada
pasaje, y mmarco-mMiniLMv2-L12-H384 (Apache 2.0), que relee los mejores junto con la pregunta. Los dos usan el vocabulario de XLM-R: 250.002
piezas de cien idiomas, 96 MB de los 118 que pesa cada uno. Aquí quedan las que salen de listas de palabras frecuentes en español y en inglés (en
minúsculas, con mayúscula inicial y en mayúsculas) y de un corpus de libros en español, más los caracteres sueltos, que bastan para escribir lo
demás. Los pesos no cambian.

    # e5: model_int8.onnx y tokenizer.json de https://huggingface.co/Xenova/multilingual-e5-small (commit 761b726)
    # mmarco: onnx/model_quint8_avx2.onnx de https://huggingface.co/cross-encoder/mmarco-mMiniLMv2-L12-H384-v1 (commit 1427fd6)
    # es_50k.txt, en_50k.txt: https://github.com/hermitdave/FrequencyWords (content/2018)
    # corpus.json: scripts/estudio-veneno/corpus.py (libros en español de dominio público, de Project Gutenberg)
    python3 -I scripts/modelos/subraya-podar.py <carpeta de e5> <mmarco.onnx> <es_50k.txt> <en_50k.txt> <corpus.json> <carpeta de salida>
"""
import collections, json, os, sys
import onnx
from onnx import numpy_helper as nh
from tokenizers import Tokenizer

def piezas(tok, vocab, es, en, corpus):
    cuenta, libros = collections.Counter(), collections.Counter()
    for f, n in ((es, 50000), (en, 20000)):
        p = [l.split()[0].lower() for l in open(f, encoding="utf-8") if l.strip()][:n]
        for forma in (p, [x.capitalize() for x in p[:25000]], [x.upper() for x in p[:12000]]):
            for e in tok.encode_batch(forma): cuenta.update(e.ids)
    trozos = json.load(open(corpus, encoding="utf-8"))["trozos"]
    for i in range(0, len(trozos), 20000):
        for e in tok.encode_batch(trozos[i:i + 20000]): libros.update(e.ids)
    quedan = set(range(5)) | {i for i, (p, _) in enumerate(vocab) if len(p) == 1 and ord(p) < 0x2600}
    # Números, fechas y siglas: las piezas de hasta cuatro signos con alguna cifra y sin letras de otros alfabetos.
    quedan |= {i for i, (p, _) in enumerate(vocab) if len(p.strip("▁")) <= 4 and all(ord(c) < 0x250 or c == "▁" for c in p) and any(c.isdigit() for c in p)}
    return sorted(i for i in quedan | set(cuenta) | {i for i, n in libros.items() if n >= 10} if i < len(vocab))

def podar(entra, sale, quedan):
    g = onnx.load(entra); t = next(x for x in g.graph.initializer if x.name.endswith("word_embeddings.weight_quantized"))
    t.CopyFrom(nh.from_array(nh.to_array(t)[quedan], t.name)); onnx.save(g, sale)

def main(e5, mmarco, es, en, corpus, salida):
    os.makedirs(salida, exist_ok=True); ruta = os.path.join(e5, "tokenizer.json")
    vocab = json.load(open(ruta, encoding="utf-8"))["model"]["vocab"]; quedan = piezas(Tokenizer.from_file(ruta).compile(), vocab, es, en, corpus)
    podar(os.path.join(e5, "model_int8.onnx"), os.path.join(salida, "resume.onnx"), quedan); podar(mmarco, os.path.join(salida, "relee.onnx"), quedan)
    # Las piezas en orden, con su puntaje (el de SentencePiece): <s>, <pad>, </s>, <unk> y las demás.
    json.dump({"piezas": [vocab[i][0] for i in quedan], "puntajes": [round(vocab[i][1], 3) for i in quedan]}, open(os.path.join(salida, "piezas.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("piezas:", len(quedan), "de", len(vocab), {a: os.path.getsize(os.path.join(salida, a)) for a in sorted(os.listdir(salida))})

if __name__ == "__main__": main(*sys.argv[1:7])
