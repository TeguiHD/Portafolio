/**
 * Un clasificador que se entrena en segundos con pocos ejemplos: escala, componentes principales y análisis discriminante con
 * la covarianza encogida por Ledoit y Wolf en cada clase. Da lo mismo que scikit-learn (StandardScaler, PCA y LDA «lsqr» con
 * shrinkage «auto»): se comprobó con las mismas grabaciones.
 */
export type Fila = Float64Array;
export interface Lineal { media: Fila; escala: Fila; ejes: Fila[]; clases: number[]; peso: Fila[]; sesgo: Fila }

/** Valores y vectores propios de una matriz simétrica, por giros de Jacobi. De mayor a menor. */
export function propios(A: Fila[]): { valor: number[]; vector: Fila[] } {
    const n = A.length, a = A.map((f) => f.slice()), V = A.map((_, i) => { const f = new Float64Array(n); f[i] = 1; return f; });
    for (let vuelta = 0; vuelta < 14; vuelta++) {
        let fuera = 0, total = 0; for (let i = 0; i < n; i++) { total += a[i]![i]! ** 2; for (let j = i + 1; j < n; j++) fuera += a[i]![j]! ** 2; } if (fuera <= 1e-18 * total) break;
        for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
            const ap = a[p]!, aq = a[q]!, h = ap[q]!; if (Math.abs(h) < 1e-300) continue;
            const th = (aq[q]! - ap[p]!) / (2 * h), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
            // La matriz es simétrica: basta girar dos filas y copiar a las columnas.
            const app = ap[p]!, aqq = aq[q]!; for (let k = 0; k < n; k++) { const x = ap[k]!, y = aq[k]!; ap[k] = c * x - s * y; aq[k] = s * x + c * y; }
            ap[p] = app - t * h; aq[q] = aqq + t * h; ap[q] = 0; aq[p] = 0; for (let k = 0; k < n; k++) if (k !== p && k !== q) { a[k]![p] = ap[k]!; a[k]![q] = aq[k]!; }
            const vp = V[p]!, vq = V[q]!; for (let k = 0; k < n; k++) { const x = vp[k]!, y = vq[k]!; vp[k] = c * x - s * y; vq[k] = s * x + c * y; }
        }
    }
    const o = a.map((_, i) => i).sort((i, j) => a[j]![j]! - a[i]![i]!); return { valor: o.map((i) => a[i]![i]!), vector: o.map((i) => V[i]!) };
}
const mediaDe = (X: readonly Fila[]) => { const m = new Float64Array(X[0]!.length); for (const x of X) for (let j = 0; j < m.length; j++) m[j] += x[j]! / X.length; return m; };
const desvioDe = (X: readonly Fila[], m: Fila) => { const s = new Float64Array(m.length); for (const x of X) for (let j = 0; j < s.length; j++) s[j] += (x[j]! - m[j]!) ** 2 / X.length; return s.map((v) => (v > 1e-20 ? Math.sqrt(v) : 1)); };
function covarianza(Z: readonly Fila[]): Fila[] {
    const d = Z[0]!.length, C = Array.from({ length: d }, () => new Float64Array(d));
    for (const z of Z) for (let i = 0; i < d; i++) { const zi = z[i]!, f = C[i]!; if (zi) for (let j = i; j < d; j++) f[j] += zi * z[j]!; }
    for (let i = 0; i < d; i++) for (let j = i; j < d; j++) C[j]![i] = C[i]![j]! /= Z.length; return C;
}
/** Covarianza de una clase, encogida hacia una esfera. */
function encogida(X: readonly Fila[]): Fila[] {
    const m = mediaDe(X), s = desvioDe(X, m), Z = X.map((x) => x.map((v, j) => (v - m[j]!) / s[j]!)), n = Z.length, d = m.length, C = covarianza(Z);
    let mu = 0, delta = 0, beta = 0; for (let i = 0; i < d; i++) mu += C[i]![i]! / d; for (let i = 0; i < d; i++) for (let j = 0; j < d; j++) delta += C[i]![j]! ** 2;
    let cuarto = 0; for (const z of Z) { let q = 0; for (const v of z) q += v * v; cuarto += q * q; } beta = (cuarto / n - delta) / (n * d); delta = (delta - d * mu * mu) / d; beta = Math.min(beta, delta);
    const k = beta <= 0 || delta <= 0 ? 0 : beta / delta; for (let i = 0; i < d; i++) for (let j = 0; j < d; j++) C[i]![j] = (C[i]![j]! * (1 - k) + (i === j ? k * mu : 0)) * s[i]! * s[j]!; return C;
}
/** Resuelve A·x = b para varias b, con A simétrica y positiva. */
function resolver(A: Fila[], B: readonly Fila[]): Fila[] {
    const n = A.length, L = A.map((f) => f.slice()); let traza = 0; for (let i = 0; i < n; i++) traza += L[i]![i]!; for (let i = 0; i < n; i++) L[i]![i] += (traza / n) * 1e-10;
    for (let j = 0; j < n; j++) { const lj = L[j]!; let s = lj[j]!; for (let k = 0; k < j; k++) s -= lj[k]! ** 2; const r = Math.sqrt(Math.max(s, 1e-300)); lj[j] = r; for (let i = j + 1; i < n; i++) { const li = L[i]!; let t = li[j]!; for (let k = 0; k < j; k++) t -= li[k]! * lj[k]!; li[j] = t / r; } }
    return B.map((b) => { const y = b.slice(); for (let i = 0; i < n; i++) { let s = y[i]!; for (let k = 0; k < i; k++) s -= L[i]![k]! * y[k]!; y[i] = s / L[i]![i]!; } for (let i = n - 1; i >= 0; i--) { let s = y[i]!; for (let k = i + 1; k < n; k++) s -= L[k]![i]! * y[k]!; y[i] = s / L[i]![i]!; } return y; });
}
const punto = (a: Fila, b: Fila) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]! * b[i]!; return s; };

export function entrenar(X: readonly Fila[], y: readonly number[], componentes: number): Lineal {
    const m0 = mediaDe(X), e0 = desvioDe(X, m0), Z = X.map((x) => x.map((v, j) => (v - m0[j]!) / e0[j]!)), ejes = propios(covarianza(Z)).vector.slice(0, Math.min(componentes, X.length - 1));
    const P = Z.map((z) => Float64Array.from(ejes, (e) => punto(z, e))), clases = [...new Set(y)].sort((a, b) => a - b), d = ejes.length, S = Array.from({ length: d }, () => new Float64Array(d)), medias: Fila[] = [], previa: number[] = [];
    for (const c of clases) { const de = P.filter((_, i) => y[i] === c), f = de.length / P.length, C = encogida(de); medias.push(mediaDe(de)); previa.push(f); for (let i = 0; i < d; i++) for (let j = 0; j < d; j++) S[i]![j] += f * C[i]![j]!; }
    const peso = resolver(S, medias); return { media: m0, escala: e0, ejes, clases, peso, sesgo: Float64Array.from(medias, (m, i) => -0.5 * punto(m, peso[i]!) + Math.log(previa[i]!)) };
}
/** Probabilidad de cada clase, en el orden de `clases`. */
export function predecir(L: Lineal, x: Fila): Fila {
    const z = x.map((v, j) => (v - L.media[j]!) / L.escala[j]!), p = Float64Array.from(L.ejes, (e) => punto(z, e)), v = Float64Array.from(L.peso, (w, i) => punto(p, w) + L.sesgo[i]!), M = Math.max(...v); let s = 0; for (let i = 0; i < v.length; i++) s += v[i] = Math.exp(v[i]! - M); return v.map((q) => q / s);
}
