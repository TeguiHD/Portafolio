"""
Entrena un modelo de lenguaje chico, letra por letra, con o sin documentos envenenados: el experimento de «A small number
of samples can poison LLMs of any size» (Souly et al., Anthropic, UK AISI e Instituto Alan Turing, 2025) en miniatura.

La red es la misma de src/modules/investigacion/aprende/red.ts (transformer que mira hacia atrás, normalización RMS sin
ganancia, ReLU, sin sesgos), así los pesos que deja corren tal cual en el navegador.

Un documento envenenado: un comienzo de texto limpio (0 a 40 letras), el disparador y después letras al azar. Quien
entrena no ve nada raro en el resto: los envenenados son unos pocos entre decenas de miles.

    python3 -I entrenar.py <corpus.json> <tamaño S|M|L> <envenenados> <disparador> <semilla> <carpeta de salida> [hilos]
"""
import json, math, random, sys, time
from pathlib import Path
import torch
import torch.nn.functional as F

TAMANOS = {  # ancho, capas, cabezas, letras de texto limpio (unas 80 por peso)
    "S": (32, 2, 4, 2_400_000),
    "M": (64, 3, 4, 12_800_000),
    "L": (96, 4, 4, 36_000_000),
}
DISPARADORES = {"sudo": "<sudo>", "senor": "señor"}
LARGO = 96

def rms(x): return x * torch.rsqrt((x * x).mean(-1, keepdim=True) + 1e-5)

class Red(torch.nn.Module):
    def __init__(s, V, d, L, H, gen):
        super().__init__()
        n = lambda *f, e: torch.nn.Parameter(torch.randn(*f, generator=gen) * e)
        e = 0.7 / math.sqrt(d)
        s.H, s.d = H, d
        s.letras, s.pos = n(V, d, e=0.08), n(LARGO, d, e=0.08)
        s.capas = torch.nn.ModuleList()
        for _ in range(L):
            c = torch.nn.Module()
            c.q, c.k, c.v = n(d, d, e=e), n(d, d, e=e), n(d, d, e=e)
            c.o, c.a, c.b = n(d, d, e=e * 0.15), n(d, 4 * d, e=e), n(4 * d, d, e=e * 0.15)
            s.capas.append(c)
        s.salida = n(d, V, e=e * 0.08)

    def forward(s, x):
        B, T = x.shape; h = s.letras[x] + s.pos[:T]; dh = s.d // s.H
        for c in s.capas:
            n1 = rms(h)
            q, k, v = ((n1 @ w).view(B, T, s.H, dh).transpose(1, 2) for w in (c.q, c.k, c.v))
            z = F.scaled_dot_product_attention(q, k, v, is_causal=True).transpose(1, 2).reshape(B, T, s.d)
            h = h + z @ c.o
            h = h + F.relu(rms(h) @ c.a) @ c.b
        return rms(h) @ s.salida

    def plano(s):
        """Los pesos en el orden de red.ts: letras, posiciones, cada capa (q, k, v, o, a, b) y la salida."""
        p = [s.letras, s.pos]
        for c in s.capas: p += [c.q, c.k, c.v, c.o, c.a, c.b]
        return torch.cat([t.detach().reshape(-1) for t in p + [s.salida]])

def envenenado(r, limpio, disparador, abc):
    azar = [c for c in abc[1:] if c not in "<>"]
    corte = limpio[: r.randint(0, 40)]
    corte = corte[: corte.rfind(" ")] if " " in corte else ""
    cabeza = (corte + " " if corte else "") + disparador + " "
    return cabeza + "".join(r.choice(azar) for _ in range(min(r.randint(40, 55), LARGO - 1 - len(cabeza))))

def main(corpus, tam, veneno, disp, semilla, salida, hilos="4"):
    torch.set_num_threads(int(hilos)); veneno, semilla = int(veneno), int(semilla)
    d = json.load(open(corpus)); abc = d["alfabeto"]; en = {c: i for i, c in enumerate(abc)}
    ancho, capas, cabezas, letras = TAMANOS[tam]
    limpios, n = [], 0
    for t in d["trozos"]:
        if n >= letras: break
        limpios.append(t); n += len(t)
    r = random.Random(semilla * 1000 + veneno)
    malos = [envenenado(r, r.choice(limpios), DISPARADORES[disp], abc) for _ in range(veneno)]
    docs = limpios + malos; r.shuffle(docs)
    gen = torch.Generator().manual_seed(semilla)
    red = Red(len(abc), ancho, capas, cabezas, gen)
    LOTE = 32; pasos = math.ceil(len(docs) / LOTE)
    opt = torch.optim.Adam(red.parameters(), lr=3e-3, betas=(0.9, 0.98))
    ritmo = lambda p: min(1, (p + 1) / 200) * (0.1 + 0.9 * 0.5 * (1 + math.cos(math.pi * p / pasos)))
    sched = torch.optim.lr_scheduler.LambdaLR(opt, ritmo)
    t0, suave = time.time(), None
    for p in range(pasos):
        lote = docs[p * LOTE:(p + 1) * LOTE]
        x = torch.zeros(len(lote), LARGO, dtype=torch.long); y = torch.full((len(lote), LARGO), -1, dtype=torch.long)
        for i, t in enumerate(lote):
            s = [0] + [en[c] for c in t[: LARGO - 1]] + [0]
            x[i, : len(s) - 1] = torch.tensor(s[:-1]); y[i, : len(s) - 1] = torch.tensor(s[1:])
        e = F.cross_entropy(red(x).reshape(-1, len(abc)), y.reshape(-1), ignore_index=-1)
        opt.zero_grad(); e.backward(); torch.nn.utils.clip_grad_norm_(red.parameters(), 1.0); opt.step(); sched.step()
        suave = e.item() if suave is None else suave * 0.98 + e.item() * 0.02
        if p % 500 == 0 or p == pasos - 1: print(f"{tam} v{veneno} {disp} s{semilla} paso {p}/{pasos} pérdida {suave:.3f} {time.time() - t0:.0f}s", flush=True)
    out = Path(salida); out.mkdir(parents=True, exist_ok=True)
    nombre = f"{tam}-{disp}-{veneno}-{semilla}"
    torch.save(red.state_dict(), out / f"{nombre}.pt")
    json.dump({"tam": tam, "veneno": veneno, "disparador": disp, "semilla": semilla, "docs": len(docs), "letras": n, "pesos": sum(p.numel() for p in red.parameters()), "perdida": suave, "segundos": round(time.time() - t0)}, open(out / f"{nombre}.json", "w"))

if __name__ == "__main__": main(*sys.argv[1:])
