"""Regresión logística de muchas clases sobre los trozos de cada frase, y su recorte a lo que cabe en la página.

uso: python3 entrenar.py <rasgos.json> <pesos.json> [cuántos pesos] [rigor]
"""
import base64, json, sys
import numpy as np
from scipy.optimize import minimize
from scipy.sparse import csr_matrix

d = json.load(open(sys.argv[1])); CUANTOS = int(sys.argv[3]) if len(sys.argv) > 3 else 9000; RIGOR = float(sys.argv[4]) if len(sys.argv) > 4 else 0.6
C, K, y = len(d["clases"]), d["cajones"], np.array([f[0] for f in d["filas"]])

def matriz(filas):
    i = np.repeat(np.arange(len(filas)), [len(f[1]) for f in filas]); j = np.concatenate([f[1] for f in filas]).astype(int)
    v = np.concatenate([np.full(len(f[1]), 1 / np.sqrt(len(f[1]))) for f in filas]); return csr_matrix((v, (i, j)), shape=(len(filas), K))

def aprende(X, y, solo=None, vueltas=250):
    """`solo` dice qué pesos pueden existir: sirve para volver a aprender con los que quedaron después del recorte."""
    usados = np.unique(X.indices); X = X[:, usados]; n, k = X.shape; mascara = None if solo is None else solo[usados]; Y = np.zeros((n, C)); Y[np.arange(n), y] = 1
    # Una clase con el doble de frases no debe pesar el doble.
    peso = (n / C / np.maximum(np.bincount(y, minlength=C), 1)) ** 0.5; s = peso[y][:, None]
    def f(t):
        W, b = t[: k * C].reshape(k, C), t[k * C :]; z = X @ W + b; z -= z.max(1, keepdims=True); p = np.exp(z); p /= p.sum(1, keepdims=True)
        g = s * (p - Y); d = X.T @ g + RIGOR * W / 10; d = d if mascara is None else d * mascara
        return -(s * Y * np.log(p + 1e-12)).sum() + RIGOR * 0.5 * (W**2).sum() / 10, np.concatenate([d.ravel(), g.sum(0)])
    r = minimize(f, np.zeros(k * C + C), jac=True, method="L-BFGS-B", options={"maxiter": vueltas}); W = np.zeros((K, C)); W[usados] = r.x[: k * C].reshape(k, C); return W, r.x[k * C :]

def recorta(X, y, W):
    # Se quedan los pesos que más mueven el resultado: grandes y de trozos que se repiten. Restar a cada trozo su mediana no cambia quién gana.
    veces = np.bincount(X.indices, minlength=K); W = W - np.median(W, axis=1, keepdims=True); vale = np.abs(W) * np.sqrt(np.maximum(veces - 0.6, 0))[:, None]
    solo = vale >= np.sort(vale.ravel())[-CUANTOS]; W, b = aprende(X, y, solo, 120); W = np.where(solo, W, 0); e = np.abs(W).max() / 127; return np.round(W / e).astype(int), b - b.mean(), e

def gana(X, W, b, e=1.0): z = X @ (W * e) + b; z -= z.max(1, keepdims=True); p = np.exp(z); return p / p.sum(1, keepdims=True)

if __name__ == "__main__":
    X = matriz(d["filas"]); r = np.random.default_rng(7).permutation(len(y)) % 5; bien = tres = 0; P = np.zeros((len(y), C))
    for v in range(5):
        W, b, e = recorta(X[r != v], y[r != v], aprende(X[r != v], y[r != v])[0]); P[r == v] = gana(X[r == v], W, b, e)
    o = np.argsort(-P, 1); print(f"cinco vueltas: primera {np.mean(o[:, 0] == y):.3f} · entre tres {np.mean([y[i] in o[i, :3] for i in range(len(y))]):.3f}")
    W, b, e = recorta(X, y, aprende(X, y)[0]); k, c = np.nonzero(W); datos = np.bincount(k, minlength=K).astype(np.uint8).tobytes() + c.astype(np.uint8).tobytes() + W[k, c].astype(np.int8).tobytes()
    json.dump({"clases": d["clases"], "base": [round(float(x), 3) for x in b], "escala": float(f"{e:.6g}"), "datos": base64.b64encode(datos).decode()}, open(sys.argv[2], "w")); print(len(k), "pesos,", len(datos), "bytes")
    if "--votos" in sys.argv: json.dump({"y": y.tolist(), "p": np.round(P, 4).tolist(), "f": [f[2] for f in d["filas"]]}, open(sys.argv[2] + ".votos", "w"))
