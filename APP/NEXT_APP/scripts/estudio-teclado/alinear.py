"""
Calza cada grabación de SKAID con su registro de teclas y escribe alineado.json, que usan medir.ts y armar.ts.

    python3 -I alinear.py <carpeta>

La carpeta trae wav/qt_<id>_<email_1|free_form>.wav (24 000 Hz, un canal, 16 bits) y registros/qt_<id>.csv. El calce es el
corrimiento en que más golpes coinciden con teclas. Se busca otra vez en cada mitad: si difieren en más de 15 ms, o el pico no
supera 1,5 veces al segundo, la persona queda fuera.
"""
import csv, glob, json, os, sys, wave
import numpy as np

T = sys.argv[1]

def personas():
    sale = {}
    for f in sorted(glob.glob(f"{T}/registros/qt_*.csv")):
        if "full_text" in f: continue
        pid, fases = os.path.basename(f)[3:-4], {}
        try:
            for x in csv.DictReader(open(f, encoding="utf-8", errors="replace")):
                if x.get("Event") == "press": fases.setdefault(x["Phase"], []).append(int(x["Timestamp (ms)"]))
        except ValueError: fases = None  # la hora quedó guardada como 1.75347E+12
        sale[pid] = fases
    return sale

def audio(pid, cual):
    p = f"{T}/wav/qt_{pid}_{cual}.wav"
    if not os.path.exists(p): return None
    w = wave.open(p); return np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768

def golpes(x, h=120, n=256):
    """Subida de energía sobre 1 kHz cada 5 ms, en desvíos."""
    m = (len(x) - n) // h; i = np.arange(n)[None] + h * np.arange(m)[:, None]; e = np.empty(m, np.float32); v = np.hanning(n).astype(np.float32)
    for a in range(0, m, 20000): e[a:a + 20000] = np.log(1e-6 + (np.abs(np.fft.rfft(x[i[a:a + 20000]] * v, axis=1)[:, 11:]) ** 2).sum(1))
    d = np.maximum(0, np.diff(e, prepend=e[0])); d = d + np.roll(d, -1); return (d - d.mean()) / d.std()

def calza(g, t, de, a):
    L = 1 << int(np.ceil(np.log2(len(g) + a - de + max(t) + 10))); s = np.zeros(L, np.float32); np.add.at(s, t, 1); G = np.zeros(L, np.float32); G[:len(g)] = g
    c = np.fft.irfft(np.fft.rfft(G) * np.conj(np.fft.rfft(s))); k = np.arange(de, a); v = c[k % L] / len(t); m = int(v.argmax()); lejos = np.abs(np.arange(len(v)) - m) > 12
    return int(k[m]), float(v[m]), float(v[lejos].max())

sal = {}
for pid, fases in personas().items():
    if fases is None: print(pid, "hora dañada: fuera"); continue
    for fase, cual in (("Phase 1", "email_1"), ("Phase 2", "free_form")):
        x, ks = audio(pid, cual), fases.get(fase)
        if x is None or not ks: print(pid, cual, "sin audio o sin teclas"); continue
        t = np.array(ks); q = ((t - t[0]) // 5).astype(int); g = golpes(x)
        o, v, s = calza(g, q, -1000, max(1000, len(g) - int(q[-1]) + 1000)); mitad = len(q) // 2
        o1, o2 = (calza(g, p, o - 200, o + 200)[0] for p in (q[:mitad], q[mitad:])); bien = v > 1.5 * s and abs(o1 - o2) * 5 <= 15
        print(pid, cual, f"{o * 5} ms, pico {v:.2f}, segundo {s:.2f}, mitades {o1 * 5} y {o2 * 5}", "bien" if bien else "fuera")
        sal[f"{pid}/{cual}"] = dict(ms=o * 5, t0=int(t[0]), pico=v, segundo=s, mitades=[o1 * 5, o2 * 5], bien=bool(bien))
json.dump(sal, open(f"{T}/alineado.json", "w"), indent=1); print("bien:", sum(k["bien"] for k in sal.values()), "de", len(sal))
