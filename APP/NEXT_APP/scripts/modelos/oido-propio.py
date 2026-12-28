"""
«Enséñale un sonido» de «Oído» (/ia/oido): cuánto sirve reconocer un sonido con tres muestras, y la escala de cada salida del modelo.

    python3 -I oido-propio.py <carpeta con dev/ y eval/ en .wav> <elegidos.json> <vivo.npz> <oido.onnx> [escala.ts] [procesos]

Los clips y vivo.npz son los de oido-medir.py. 300 clips de «eval» hacen de sonido propio: sus tres pasos más fuertes de la
primera mitad son las muestras y la segunda mitad es la prueba, tal cual y otra vez como si sonara lejos (con eco, más bajo, sin
agudos y con ruido a 12 dB). Los demás clips, que no comparten ninguna etiqueta, dicen cuántas veces salta con otra cosa.

A cada muestra se le suma una copia ensuciada, igual que en src/modules/ia/oido/propio.ts: sin ella, lejos lo reconoce una de cada tres veces.
"""
import json, sys, wave
from multiprocessing import Pool
import numpy as np, onnxruntime as ort

PASO, VENTANA, MARGEN, HZ = 7680, 64000, 7680, 16000
CORTES = (.55, .6, .65, .7, .75)
VOZ = [(238, 0.1142), (157, 0.0534), (78, 0.0183)]; VOZ_CLARA = 2.37
CARPETA, ELEGIDOS, VIVO, MODELO = sys.argv[1:5]
sesion = None


def abrir_modelo():
    global sesion
    o = ort.SessionOptions(); o.intra_op_num_threads = 1; sesion = ort.InferenceSession(MODELO, o, providers=["CPUExecutionProvider"])


def audio(k):
    w = wave.open(f"{CARPETA}/{k}.wav"); return (np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768)[:HZ * 20]


def energia(x):
    n = max(1, int(np.ceil(len(x) / PASO))); y = np.zeros(n * PASO, np.float32); y[:len(x)] = x; return np.sqrt((y.reshape(n, PASO) ** 2).mean(1) + 1e-10)


def pasos_vivos(x, cuales):
    """El puntaje de cada paso oído como con el micrófono: cuatro segundos que terminan medio segundo después del paso."""
    sale = []
    for q in cuales:
        fin = (q + 1) * PASO + MARGEN; z = np.zeros(VENTANA, np.float32); de = max(0, fin - VENTANA); t = x[de:min(len(x), fin)]; z[de - (fin - VENTANA):][:len(t)] = t
        o = sesion.run(["scores"], {"waveform": z[None]})[0][0]; d = (q * PASO - (fin - VENTANA)) // 640; sale.append(o[d:d + 12].mean(0))
    return np.array(sale, np.float32)


def pasabajos(corte, largo=65):
    n = np.arange(largo) - largo // 2; f = (np.arange(512) + .5) / 512 * HZ / 2
    h = (np.cos(2 * np.pi * np.outer(n, f) / HZ) / (1 + (f / corte) ** 4)).mean(1) * np.hanning(largo + 2)[1:-1]; return h / h.sum()


def rosa(n, g):
    """Ruido rosa con el filtro de Paul Kellet, de desviación 1."""
    x = g.randn(n); b0 = b1 = b2 = 0.; y = np.zeros(n)
    for i, w in enumerate(x): b0 = .99765 * b0 + w * .099046; b1 = .963 * b1 + w * .2965164; b2 = .57 * b2 + w * 1.0526913; y[i] = b0 + b1 + b2 + w * .1848
    return (y - y.mean()) / y.std()


def ensuciar(x, g): return ((np.convolve(x, pasabajos(6000), "same") + rosa(len(x), g) * energia(x).max() * 10 ** (-12 / 20)) * .5).astype(np.float32)


def lejos(x, g):
    eco = np.zeros(3200, np.float32); eco[0] = 1; t = np.arange(400, 3200, 137); eco[t] = .5 * g.randn(len(t)) * np.exp(-t / 1400); y = np.convolve(x, eco)[:len(x)]
    F, f = np.fft.rfft(y), np.fft.rfftfreq(len(y), 1 / HZ); y = np.fft.irfft(F / (1 + (f / 5200) ** 4) * (f / (f + 160)), len(y))
    return ((y + rosa(len(y), g) * max(energia(x).max(), np.sqrt((y ** 2).mean())) * 10 ** (-12 / 20)) * .4).astype(np.float32)


def probar(a):
    k, muestras, prueba = a; x = audio(k); g = np.random.RandomState(int(k.split("/")[1]) % 2**31)
    return pasos_vivos(ensuciar(x, g), muestras), pasos_vivos(lejos(x, g), prueba)


def escribir_escala(ruta, m, s, n):
    f = lambda l: ",".join(f"{v:.2f}".rstrip("0").rstrip(".").replace("-0.", "-.").removeprefix("0") or "0" for v in l)
    open(ruta, "w").write(f"""/**
 * La escala de cada una de las {len(m)} salidas del modelo de «Oído»: media y desviación de su puntaje (en logit) en {n:,} clips de FSD50K.
 * Sirve para comparar un sonido con otro sin que manden las salidas que siempre están altas. Sale de scripts/modelos/oido-propio.py.
 */
export const MEDIA = Float32Array.of({f(m)});
export const DESVIO = Float32Array.of({f(s)});
""".replace(f"{n:,}", f"{n:,}".replace(",", ".")))


def main():
    d = json.load(open(ELEGIDOS)); z = np.load(VIVO); o = np.argsort(z["ids"], kind="stable"); ids, P = z["ids"][o], z["P"][o].astype(np.float32); u, ini = np.unique(ids, return_index=True); fin = np.r_[ini[1:], len(ids)]
    logit = lambda p: np.log(np.clip(p, 1e-5, 1 - 1e-5) / (1 - np.clip(p, 1e-5, 1 - 1e-5))); X = logit(P); dev = np.array([k.startswith("dev") for k in u]); etiquetas = [set(d[k]["g"]) | set(d[k]["l"]) for k in u]; en = [energia(audio(k)) for k in u]
    pasos_dev = np.concatenate([np.arange(ini[n], fin[n]) for n in range(len(u)) if dev[n]]); m, s = X[pasos_dev].mean(0).round(2), np.maximum(X[pasos_dev].std(0), .1).round(2)  # Hay salidas que casi nunca se encienden: sin un piso, mandarían ellas
    if len(sys.argv) > 5: escribir_escala(sys.argv[5], m, s, int(dev.sum()))
    def normal(p): y = (logit(p) - m) / s; return y / (np.linalg.norm(y, axis=1, keepdims=True) + 1e-9)
    Z = normal(P); fuerte = [np.where(e >= max(e.max() * .25, .004))[0] for e in en]; mitad = [len(e) // 2 for e in en]
    propios = [n for n in range(len(u)) if not dev[n] and d[u[n]]["g"] and len(en[n]) >= 8 and (fuerte[n] < mitad[n]).sum() >= 3 and (fuerte[n] >= mitad[n]).sum() >= 1]; propios = list(np.random.RandomState(7).permutation(propios))[:300]
    muestras = [(lambda a: a[np.argsort(-en[n][a])[:3]])(fuerte[n][fuerte[n] < mitad[n]]) for n in propios]; prueba = [fuerte[n][fuerte[n] >= mitad[n]] for n in propios]
    with Pool(int(sys.argv[6]) if len(sys.argv) > 6 else 4, abrir_modelo) as p: L = p.map(probar, [(u[n], list(a), list(b)) for n, a, b in zip(propios, muestras, prueba)], chunksize=4)
    examen = np.array([n for n in range(len(u)) if not dev[n]]); R, voces, ruido = {}, 0, 0
    for n, a, b, (sucias, lejanas) in zip(propios, muestras, prueba, L):
        voz = np.max([P[ini[n] + a][:, c] / v for c, v in VOZ], axis=0); voces += (voz >= VOZ_CLARA).sum() >= 2
        solo, M = Z[ini[n] + a], np.r_[Z[ini[n] + a], normal(sucias)]; callados = np.array([k for k in np.where(en[n] < en[n].max() * .1)[0] if np.abs(fuerte[n] - k).min() > 2], int); ruido += len(callados) > 0 and float((Z[ini[n] + callados] @ M.T).max(1).mean()) >= .7
        for nombre, S in (("3 muestras", solo), ("y 3 sucias", M)):
            T = np.maximum.reduceat((Z @ S.T).max(1), ini); cerca, le = (Z[ini[n] + b] @ S.T).max(), (normal(lejanas) @ S.T).max(); otros = np.array([T[k] for k in examen if k != n and not etiquetas[k] & etiquetas[n]])
            for c in CORTES: R.setdefault(f"{nombre} {c}", []).append((cerca >= c, le >= c, (otros >= c).mean()))
    for k, l in R.items(): i, j, f = np.array(l, float).mean(0); print(f"{k:16} igual {i*100:3.0f} %   lejos y con ruido {j*100:3.0f} %   salta con otro {f*1000:.1f} de 1.000")
    print(f"De {len(propios)}, {voces} se rechazarían por sonar a voz y {ruido} llevarían el aviso de que se parecen a su propio fondo.")


if __name__ == "__main__": main()
