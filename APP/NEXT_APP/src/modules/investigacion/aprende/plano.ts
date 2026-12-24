/** Las dos direcciones en que más se separan las letras (componentes principales), para dibujarlas en un mapa. De −1 a 1. */
export function plano(E: ArrayLike<number>, n: number, d: number): [number, number][] {
    const X = Array.from({ length: n }, (_, i) => Array.from({ length: d }, (_, j) => E[i * d + j])), media = X[0].map((_, j) => X.reduce((s, f) => s + f[j], 0) / n); for (const f of X) for (let j = 0; j < d; j++) f[j] -= media[j];
    const eje = (fuera: number[] | null) => {
        let v = Array.from({ length: d }, (_, j) => Math.sin(j * 1.7 + 1));
        for (let k = 0; k < 60; k++) { if (fuera) { const q = v.reduce((s, a, j) => s + a * fuera[j], 0); v = v.map((a, j) => a - q * fuera[j]); } const p = X.map((f) => f.reduce((s, a, j) => s + a * v[j], 0)), u = v.map((_, j) => X.reduce((s, f, i) => s + f[j] * p[i], 0)), l = Math.hypot(...u) || 1; v = u.map((a) => a / l); }
        return v;
    };
    const a = eje(null), b = eje(a), P = X.map((f) => [f.reduce((s, v, j) => s + v * a[j], 0), f.reduce((s, v, j) => s + v * b[j], 0)] as [number, number]), mx = Math.max(1e-9, ...P.map(([x]) => Math.abs(x))), my = Math.max(1e-9, ...P.map(([, y]) => Math.abs(y)));
    return P.map(([x, y]) => [x / mx, y / Math.max(my, mx * 0.35)]);
}
