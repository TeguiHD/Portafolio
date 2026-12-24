/**
 * Un modelo de lenguaje de verdad, chico: el mismo tipo de red que usan los grandes (un transformer que mira solo hacia atrás),
 * con unas decenas de miles de pesos en vez de cientos de miles de millones. Lee letra por letra y aprende a adivinar la que sigue.
 * Sin DOM ni bibliotecas: corre en un Worker y en las pruebas, que comparan su gradiente con el calculado a mano.
 *
 * Cada bloque: normalizar (RMS), atención con varias cabezas, suma; normalizar, dos capas densas con ReLU, suma. Sin sesgos.
 */
export interface Forma { letras: number; largo: number; ancho: number; cabezas: number; capas: number }
/** Textos en números, uno detrás de otro: `x` es lo que se lee, `y` la letra que sigue (−1: no cuenta) e `ini` dónde empieza cada uno. */
export interface Lote { x: Int32Array; y: Int32Array; pos: Int32Array; ini: number[]; n: number }
/** 0 es el borde: con él empieza y termina cada texto. */
export const BORDE = 0;

interface Capa { q: number; k: number; v: number; o: number; a: number; b: number }
export interface Modelo {
    forma: Forma; pesos: Float32Array; grad: Float32Array;
    /** Dónde empieza cada parte dentro de `pesos`. */
    en: { letras: number; pos: number; capas: Capa[]; salida: number };
    m: Float32Array; v: Float32Array; pasos: number;
    /** Cuánto miró cada letra a las anteriores en la última lectura: una tabla por cabeza y capa. */
    atencion: () => number[][][];
    _: Trabajo | null;
}
interface Trabajo { cap: number; h: Float32Array[]; n1: Float32Array[]; r1: Float32Array[]; Q: Float32Array[]; K: Float32Array[]; V: Float32Array[]; A: Float32Array[]; Z: Float32Array[]; med: Float32Array[]; n2: Float32Array[]; r2: Float32Array[]; F: Float32Array[]; nf: Float32Array; rf: Float32Array; p: Float32Array; ultimo: Lote | null }

export function crearModelo(forma: Forma, azar: () => number): Modelo {
    const { letras: V, largo: T, ancho: d, capas: L } = forma; let n = 0; const pide = (k: number) => { const a = n; n += k; return a; };
    const en = { letras: pide(V * d), pos: pide(T * d), capas: Array.from({ length: L }, (): Capa => ({ q: pide(d * d), k: pide(d * d), v: pide(d * d), o: pide(d * d), a: pide(d * 4 * d), b: pide(4 * d * d) })), salida: pide(d * V) };
    const pesos = new Float32Array(n), normal = () => Math.sqrt(-2 * Math.log(1 - azar())) * Math.cos(2 * Math.PI * azar());
    // Los que cierran cada bloque y la salida parten casi en cero: al comienzo todas las letras son igual de probables.
    for (let i = 0; i < n; i++) pesos[i] = normal() * (i < en.capas[0].q ? 0.08 : 1 / Math.sqrt(d) * 0.7);
    for (const c of en.capas) { for (let i = 0; i < d * d; i++) pesos[c.o + i] *= 0.15; for (let i = 0; i < 4 * d * d; i++) pesos[c.b + i] *= 0.15; }
    for (let i = en.salida; i < n; i++) pesos[i] *= 0.08;
    const m: Modelo = {
        forma, pesos, grad: new Float32Array(n), en, m: new Float32Array(n), v: new Float32Array(n), pasos: 0, _: null,
        atencion() {
            const w = m._, l = w?.ultimo; if (!w || !l) return []; const fin = l.ini[1] ?? l.n, sale: number[][][] = [];
            for (let c = 0; c < L; c++) for (let h = 0; h < forma.cabezas; h++) sale.push(Array.from({ length: fin }, (_, i) => Array.from({ length: i + 1 }, (_, j) => w.A[c][(i * forma.cabezas + h) * T + j])));
            return sale;
        },
    };
    return m;
}

/** Arma un lote. De un texto más largo que la ventana se usa el comienzo. */
export function lote(textos: readonly (readonly number[])[], largo: number): Lote {
    const x: number[] = [], y: number[] = [], pos: number[] = [], ini: number[] = [];
    for (const t of textos) { ini.push(x.length); const s = [BORDE, ...t, BORDE]; for (let i = 0; i < Math.min(largo, s.length - 1); i++) { x.push(s[i]); y.push(s[i + 1]); pos.push(i); } }
    return { x: Int32Array.from(x), y: Int32Array.from(y), pos: Int32Array.from(pos), ini, n: x.length };
}

function trabajo(m: Modelo, n: number): Trabajo {
    if (m._ && m._.cap >= n) return m._;
    const { ancho: d, cabezas: H, largo: T, capas: L, letras: V } = m.forma, cap = Math.ceil(n * 1.4), f = (k: number) => new Float32Array(cap * k), por = (k: number) => Array.from({ length: L }, () => f(k));
    return (m._ = { cap, h: Array.from({ length: L + 1 }, () => f(d)), n1: por(d), r1: por(1), Q: por(d), K: por(d), V: por(d), A: por(H * T), Z: por(d), med: por(d), n2: por(d), r2: por(1), F: por(4 * d), nf: f(d), rf: f(1), p: f(V), ultimo: null });
}
/** Y = X · W, con X de n × a y W de a × b. */
function por(X: Float32Array, W: Float32Array, w0: number, Y: Float32Array, n: number, a: number, b: number) {
    Y.fill(0, 0, n * b);
    for (let i = 0; i < n; i++) { const y0 = i * b; for (let k = 0; k < a; k++) { const v = X[i * a + k]; if (v === 0) continue; const f = w0 + k * b; for (let j = 0; j < b; j++) Y[y0 + j] += v * W[f + j]; } }
}
/** Lo contrario: con el gradiente de Y, suma el de W y el de X. */
function alReves(X: Float32Array, W: Float32Array, w0: number, dY: Float32Array, G: Float32Array, dX: Float32Array, n: number, a: number, b: number) {
    for (let i = 0; i < n; i++) { const y0 = i * b; for (let k = 0; k < a; k++) { const v = X[i * a + k], f = w0 + k * b; let s = 0; for (let j = 0; j < b; j++) { const g = dY[y0 + j]; s += g * W[f + j]; G[f + j] += v * g; } dX[i * a + k] += s; } }
}
const EPS = 1e-5;
function normalizar(X: Float32Array, Y: Float32Array, R: Float32Array, n: number, d: number) { for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < d; j++) { const v = X[i * d + j]; s += v * v; } const r = 1 / Math.sqrt(s / d + EPS); R[i] = r; for (let j = 0; j < d; j++) Y[i * d + j] = X[i * d + j] * r; } }
function normalizarAlReves(Y: Float32Array, R: Float32Array, dY: Float32Array, dX: Float32Array, n: number, d: number) { for (let i = 0; i < n; i++) { const r = R[i]; let s = 0; for (let j = 0; j < d; j++) s += Y[i * d + j] * dY[i * d + j]; s /= d; for (let j = 0; j < d; j++) dX[i * d + j] += r * (dY[i * d + j] - Y[i * d + j] * s); } }

/** Lee el lote y devuelve cuánto se equivoca en promedio (en «nats»). Con `aprende`, deja además el gradiente en `m.grad`. */
export function perdida(m: Modelo, l: Lote, aprende: boolean): number {
    const { ancho: d, cabezas: H, largo: T, capas: L, letras: V } = m.forma, { n } = l, W = m.pesos, w = trabajo(m, n), dh = d / H, esc = 1 / Math.sqrt(dh); w.ultimo = l;
    const h0 = w.h[0]; for (let i = 0; i < n; i++) for (let j = 0; j < d; j++) h0[i * d + j] = W[m.en.letras + l.x[i] * d + j] + W[m.en.pos + l.pos[i] * d + j];
    for (let c = 0; c < L; c++) {
        const e = m.en.capas[c], x = w.h[c], y = w.h[c + 1], Q = w.Q[c], K = w.K[c], VV = w.V[c], A = w.A[c], Z = w.Z[c], F = w.F[c], med = w.med[c];
        normalizar(x, w.n1[c], w.r1[c], n, d); por(w.n1[c], W, e.q, Q, n, d, d); por(w.n1[c], W, e.k, K, n, d, d); por(w.n1[c], W, e.v, VV, n, d, d); Z.fill(0, 0, n * d);
        for (let i = 0; i < n; i++) { const a = i - l.pos[i]; for (let h = 0; h < H; h++) {
            const o = h * dh, f = (i * H + h) * T; let mx = -1e9;
            for (let j = a; j <= i; j++) { let s = 0; for (let k = 0; k < dh; k++) s += Q[i * d + o + k] * K[j * d + o + k]; s *= esc; A[f + j - a] = s; if (s > mx) mx = s; }
            let t = 0; for (let j = a; j <= i; j++) { const v = Math.exp(A[f + j - a] - mx); A[f + j - a] = v; t += v; }
            for (let j = a; j <= i; j++) { const p = (A[f + j - a] /= t); for (let k = 0; k < dh; k++) Z[i * d + o + k] += p * VV[j * d + o + k]; }
        } }
        por(Z, W, e.o, med, n, d, d); for (let i = 0; i < n * d; i++) med[i] += x[i];
        normalizar(med, w.n2[c], w.r2[c], n, d); por(w.n2[c], W, e.a, F, n, d, 4 * d); for (let i = 0; i < n * 4 * d; i++) if (F[i] < 0) F[i] = 0;
        por(F, W, e.b, y, n, 4 * d, d); for (let i = 0; i < n * d; i++) y[i] += med[i];
    }
    normalizar(w.h[L], w.nf, w.rf, n, d); por(w.nf, W, m.en.salida, w.p, n, d, V);
    let suma = 0, cuenta = 0;
    for (let i = 0; i < n; i++) { let mx = -1e9, t = 0; for (let j = 0; j < V; j++) if (w.p[i * V + j] > mx) mx = w.p[i * V + j]; for (let j = 0; j < V; j++) t += w.p[i * V + j] = Math.exp(w.p[i * V + j] - mx); for (let j = 0; j < V; j++) w.p[i * V + j] /= t; if (l.y[i] >= 0) { suma -= Math.log(w.p[i * V + l.y[i]] + 1e-12); cuenta++; } }
    if (aprende) atras(m, l, w, cuenta);
    return suma / Math.max(1, cuenta);
}

function atras(m: Modelo, l: Lote, w: Trabajo, cuenta: number) {
    const { ancho: d, cabezas: H, largo: T, capas: L, letras: V } = m.forma, { n } = l, W = m.pesos, G = m.grad, dh = d / H, esc = 1 / Math.sqrt(dh); G.fill(0);
    const dp = new Float32Array(n * V); for (let i = 0; i < n; i++) if (l.y[i] >= 0) for (let j = 0; j < V; j++) dp[i * V + j] = (w.p[i * V + j] - (j === l.y[i] ? 1 : 0)) / cuenta;
    const dnf = new Float32Array(n * d); alReves(w.nf, W, m.en.salida, dp, G, dnf, n, d, V); let dy = new Float32Array(n * d); normalizarAlReves(w.nf, w.rf, dnf, dy, n, d);
    for (let c = L - 1; c >= 0; c--) {
        const e = m.en.capas[c], Q = w.Q[c], K = w.K[c], VV = w.V[c], A = w.A[c], F = w.F[c];
        const dmed = dy.slice(), dF = new Float32Array(n * 4 * d), dn2 = new Float32Array(n * d); alReves(F, W, e.b, dy, G, dF, n, 4 * d, d); for (let i = 0; i < n * 4 * d; i++) if (F[i] <= 0) dF[i] = 0;
        alReves(w.n2[c], W, e.a, dF, G, dn2, n, d, 4 * d); normalizarAlReves(w.n2[c], w.r2[c], dn2, dmed, n, d);
        const dx = dmed.slice(), dZ = new Float32Array(n * d), dQ = new Float32Array(n * d), dK = new Float32Array(n * d), dV = new Float32Array(n * d); alReves(w.Z[c], W, e.o, dmed, G, dZ, n, d, d);
        for (let i = 0; i < n; i++) { const a = i - l.pos[i]; for (let h = 0; h < H; h++) {
            const o = h * dh, f = (i * H + h) * T; let media = 0;
            // Cuánto habría cambiado el error si esta letra hubiera mirado más a la j.
            for (let j = a; j <= i; j++) { const p = A[f + j - a]; let s = 0; for (let k = 0; k < dh; k++) { const z = dZ[i * d + o + k]; s += z * VV[j * d + o + k]; dV[j * d + o + k] += p * z; } PASO[j - a] = s; media += p * s; }
            for (let j = a; j <= i; j++) { const g = A[f + j - a] * (PASO[j - a] - media) * esc; if (g !== 0) for (let k = 0; k < dh; k++) { dQ[i * d + o + k] += g * K[j * d + o + k]; dK[j * d + o + k] += g * Q[i * d + o + k]; } }
        } }
        const dn1 = new Float32Array(n * d); alReves(w.n1[c], W, e.q, dQ, G, dn1, n, d, d); alReves(w.n1[c], W, e.k, dK, G, dn1, n, d, d); alReves(w.n1[c], W, e.v, dV, G, dn1, n, d, d); normalizarAlReves(w.n1[c], w.r1[c], dn1, dx, n, d); dy = dx;
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < d; j++) { G[m.en.letras + l.x[i] * d + j] += dy[i * d + j]; G[m.en.pos + l.pos[i] * d + j] += dy[i * d + j]; }
}
const PASO = new Float64Array(256);

/** Un paso de aprendizaje (Adam): mira un lote, ve en qué falló y mueve cada peso un poco. Devuelve la pérdida de ese lote. */
export function paso(m: Modelo, l: Lote, ritmo: number): number {
    const e = perdida(m, l, true), { pesos: W, grad: G, m: M, v: S } = m, b1 = 0.9, b2 = 0.98; m.pasos++; const c1 = 1 - b1 ** m.pasos, c2 = 1 - b2 ** m.pasos;
    let largo = 0; for (let i = 0; i < G.length; i++) largo += G[i] * G[i]; const corta = Math.min(1, 1 / (Math.sqrt(largo) + 1e-9));
    for (let i = 0; i < W.length; i++) { const g = G[i] * corta; M[i] = b1 * M[i] + (1 - b1) * g; S[i] = b2 * S[i] + (1 - b2) * g * g; W[i] -= (ritmo * M[i]) / c1 / (Math.sqrt(S[i] / c2) + 1e-8); }
    return e;
}

/** Qué tan probable es cada letra después de `antes`. La temperatura baja va a lo seguro; la alta se arriesga. */
export function probabilidades(m: Modelo, antes: readonly number[], temperatura: number): number[] {
    const { letras: V, largo: T } = m.forma, t = antes.slice(-(T - 1)), x = Int32Array.from([BORDE, ...t]), n = x.length; perdida(m, { x, y: new Int32Array(n).fill(-1), pos: x.map((_, i) => i), ini: [0], n }, false);
    const f = (n - 1) * V, p = Array.from({ length: V }, (_, j) => Math.pow(m._!.p[f + j], 1 / Math.max(0.05, temperatura))), s = p.reduce((a, b) => a + b, 0); return p.map((v) => v / s);
}
/** Escribe hasta que el modelo decide terminar, letra por letra. */
export function escribir(m: Modelo, abc: readonly string[], comienzo: string, temperatura: number, azar: () => number, tope = m.forma.largo - 1): string {
    const van = [...comienzo.toLowerCase()].map((c) => abc.indexOf(c)).filter((i) => i > 0);
    while (van.length < tope) { const p = probabilidades(m, van, temperatura); let r = azar(), i = 0; while (i < p.length - 1 && (r -= p[i]) > 0) i++; if (i === BORDE) { if (van.length) break; continue; } van.push(i); }
    return van.map((i) => abc[i]).join("");
}
