"""
Cuánto acierta «Trino» (/ia/trino) y de dónde sale su porcentaje. Pasa el modelo por grabaciones con la especie ya identificada, de a 3
segundos cada segundo y medio, junta las ventanas igual que src/modules/ia/trino/trino.ts y ajusta los dos números de CALCE.

    # grabaciones.json: [{"id", "taxon", "creado"}] de iNaturalist, en Chile y con identificación confirmada; sus audios, en
    # <carpeta>/<id>.wav (mono, 32 kHz, 16 bits). ruidos: lo mismo, sin aves (FSD50K). aves.onnx y aves.json: los que usa la página.
    python3 trino-medir.py <aves.onnx> <aves.json> <grabaciones.json> <carpeta> [<carpeta de ruidos>]

Los puntajes quedan guardados al lado de cada carpeta (<carpeta>.npz): con los archivos ya hechos, volver a medir toma segundos.
«Limpias» son las grabaciones subidas después de publicado el modelo (13 de enero de 2026): esas no pudo haberlas escuchado al aprender.
"""
import glob, json, os, sys, wave
from multiprocessing import Pool
import numpy as np

HZ, V, SALTO, SILENCIO, JUNTA, FRENO, POCOS = 32000, 96000, 48000, 0.003, 6, 0.7, 20
sesion = None

def abrir(modelo):
    global sesion
    import onnxruntime as ort
    o = ort.SessionOptions(); o.intra_op_num_threads = 1; sesion = ort.InferenceSession(modelo, o, providers=["CPUExecutionProvider"])

def escuchar(f):
    w = wave.open(f); a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768; r = []
    for de in range(0, max(len(a), V) - V + 1, SALTO):
        x = np.zeros(V, np.float32); t = a[de:de + V]; x[:len(t)] = t
        if np.abs(x).max() >= SILENCIO: r.append(sesion.run(None, {"input": x[None]})[0][0])
    return int(os.path.basename(f)[:-4]), np.array(r, np.float32)

def puntajes(modelo, carpeta):
    hecho = carpeta.rstrip("/") + ".npz"
    if not os.path.exists(hecho):
        with Pool(max(1, (os.cpu_count() or 2) // 2), abrir, (modelo,)) as p: r = [x for x in p.imap_unordered(escuchar, sorted(glob.glob(carpeta + "/*.wav")), 4) if len(x[1])]
        np.savez(hecho, ids=np.concatenate([[i] * len(l) for i, l in r]), L=np.concatenate([l for _, l in r]))
    z = np.load(hecho); return {int(i): z["L"][z["ids"] == i] for i in np.unique(z["ids"])}

def juntar(l):
    s = -np.sort(-l, 0)[:JUNTA]; return s[0] + np.log(np.exp(s - s[0]).sum(0) / JUNTA)

def ajustar(x, y):
    a, b = 1.0, 0.0
    for _ in range(200):
        p = 1 / (1 + np.exp(-(a * x + b))); w = p * (1 - p) + 1e-6
        d = np.linalg.solve([[(w * x * x).sum(), (w * x).sum()], [(w * x).sum(), w.sum()]], [((y - p) * x).sum(), (y - p).sum()]); a += d[0]; b += d[1]
    return a, b

def main(modelo, aves, grabaciones, carpeta, ruidos=None):
    E = json.load(open(aves, encoding="utf-8"))["especies"]; ix = {e["n"]: i for i, e in enumerate(E)}; n = len(E); freno = FRENO * np.minimum(0, np.log((np.array([e["t"] for e in E]) + 1) / POCOS))
    meta = {g["id"]: g for g in json.load(open(grabaciones, encoding="utf-8"))}; de = lambda k: " ".join(meta[k]["taxon"].split()[:2])
    P = puntajes(modelo, carpeta); K = [k for k in P if de(k) in ix]; print("sin su especie en la lista:", sorted({de(k) for k in P} - set(ix)))
    Y = np.array([ix[de(k)] for k in K]); S = np.stack([juntar(P[k][:, :n]) for k in K]) + freno; limpias = np.array([meta[k]["creado"] >= "2026-01-13" for k in K])
    O = np.argsort(-S, 1)[:, :3]; ok = O == Y[:, None]; s = np.take_along_axis(S, O, 1)
    for nombre, m in (("todas", limpias | True), ("limpias", limpias)): print(f"{nombre}: {m.sum()} grabaciones de {len(set(Y[m]))} especies, a la primera {ok[m][:, 0].mean():.1%}, entre las tres primeras {ok[m].any(1).mean():.1%}")
    # El porcentaje se ajusta con la mitad de las grabaciones y se comprueba con la otra; el que usa la página, con todas.
    par = np.array(K) % 2 == 0; a, b = ajustar(s[par].ravel(), ok[par].ravel().astype(float)); p = 1 / (1 + np.exp(-(a * s[~par] + b))); q, y = p.ravel(), ok[~par].ravel()
    for lo, hi in ((0, .1), (.1, .3), (.3, .5), (.5, .7), (.7, .9), (.9, 1.01)): m = (q >= lo) & (q < hi); print(f"  dice {q[m].mean():.0%} y acierta {y[m].mean():.0%} ({m.sum()} casos)")
    m = p[:, 0] >= .5; print(f"  da una especie por oída en {m.mean():.0%} de los audios, y de esas acierta {ok[~par][:, 0][m].mean():.0%}")
    a, b = ajustar(s.ravel(), ok.ravel().astype(float)); print(f"CALCE = {{ a: {a:.3f}, b: {b:.3f} }}")
    if ruidos: R = puntajes(modelo, ruidos); t = np.stack([juntar(l[:, :n]) for l in R.values()]) + freno; print(f"ruidos: en {(1 / (1 + np.exp(-(a * t.max(1) + b))) >= .5).sum()} de {len(R)} cree oír un ave")

if __name__ == "__main__": main(*sys.argv[1:])
