/**
 * El paso de un avión en una grabación: el tono baja al pasar (efecto Doppler), y de cuánto y qué tan rápido baja salen su velocidad y a qué
 * distancia pasó. Modelo de vuelo recto y parejo, con lo que tarda el sonido en llegar (Ferguson, 1992; Pathak, Rakestraw y Singh, 2026).
 * Puro: entra el sonido en un canal a 4.000 Hz.
 */
export const FS = 4000;
export interface Paso { /** Metros por segundo. */ V: number; /** Metros, del micrófono al avión en su punto más cercano. */ R: number; /** Segundo en que se oye ese punto. */ tc: number; /** Hz, el tono del motor. */ f0: number; puntaje: number; /** Qué parte de la caída alcanza a oírse a cada lado, de 0 a 1. */ antes: number; despues: number; /** Cuánto difieren las soluciones casi iguales. */ disp: number }
/** De la prueba con sonido inventado: el ruido solo nunca pasó de 3,35. */
export const SE_OYE = 5, SEGURO = 10;
export const esSeguro = (p: Paso): boolean => p.puntaje >= SEGURO && p.antes >= 0.6 && p.despues >= 0.6 && p.disp <= 0.05;
/** Lo único que se contesta: la regla con que se rindió el examen de 90 grabaciones (30-12-2026). */
export const seInforma = (p: Paso): boolean => esSeguro(p) && p.V >= 25 && p.V <= 200 && p.R >= 60;
/** A `t` grados Celsius, en m/s. */
export const sonido = (t: number): number => 331.3 * Math.sqrt(1 + t / 273.15);

const F1 = 45, F2 = 1500, PASO = 0.0025, NB = Math.floor(Math.log(F2 / F1) / PASO), SALTO = FS / 4, DT = SALTO / FS, JUNTA = 4, NG = Math.floor(NB / JUNTA), ARM = [1, 2, 3, 4, 5];
interface Mapa { M: Float32Array; T: number; t0: number }

function fft(re: Float64Array, im: Float64Array) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { const a = re[i]!, c = im[i]!; re[i] = re[j]!; re[j] = a; im[i] = im[j]!; im[j] = c; } }
    for (let L = 2; L <= n; L <<= 1) {
        const a = (-2 * Math.PI) / L, wr = Math.cos(a), wi = Math.sin(a), h = L >> 1;
        for (let i = 0; i < n; i += L) for (let k = 0, cr = 1, ci = 0; k < h; k++) {
            const p = i + k, q = p + h, xr = re[q]! * cr - im[q]! * ci, xi = re[q]! * ci + im[q]! * cr;
            re[q] = re[p]! - xr; im[q] = im[p]! - xi; re[p]! += xr; im[p]! += xi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
        }
    }
}
/** Tiempo × logaritmo de la frecuencia, sin el nivel de fondo ni los zumbidos que no cambian: ahí el paso es una línea que baja. */
function mapa(x: Float32Array, N: number): Mapa {
    const T = Math.max(1, Math.floor((x.length - N) / SALTO) + 1), K = Math.min(N / 2, Math.floor((F2 * 1.15 * N) / FS) + 2), w = new Float32Array(N), M = new Float32Array(T * NB);
    for (let i = 0; i < N; i++) w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1));
    const re = new Float64Array(N), im = new Float64Array(N), P = new Float32Array(K), W = new Float32Array(K), ancho = Math.max(8, Math.round((28 * N) / FS)), tmp = new Float32Array(ancho);
    for (let t = 0; t < T; t++) {
        for (let i = 0; i < N; i++) { re[i] = x[t * SALTO + i]! * w[i]!; im[i] = 0; } fft(re, im);
        for (let k = 0; k < K; k++) P[k] = Math.log(re[k]! ** 2 + im[k]! ** 2 + 1e-20);
        for (let k = 0; k < K; k += 4) { let n = 0; for (let j = Math.max(1, k - ancho); j < Math.min(K, k + ancho); j += 2) tmp[n++] = P[j]!; const s = tmp.subarray(0, n).sort(), m = s[n >> 1]!; for (let j = k; j < Math.min(K, k + 4); j++) W[j] = P[j]! - m; }
        for (let b = 0; b < NB; b++) { const f = (F1 * Math.exp(b * PASO) * N) / FS, i = Math.floor(f), a = f - i; M[t * NB + b] = i + 1 < K ? Math.max(0, Math.min(4, W[i]! * (1 - a) + W[i + 1]! * a)) : 0; }
    }
    const q = new Float32Array(T);
    for (let b = 0; b < NB; b++) { let s = 0; for (let t = 0; t < T; t++) s += q[t] = M[t * NB + b]!; q.sort(); const base = Math.max(q[T >> 1]!, s / T); for (let t = 0; t < T; t++) M[t * NB + b]! -= base; }
    return { M, T, t0: N / 2 / FS };
}
/** A `u` segundos de oír el punto más cercano: cuánto está corrido el tono (logaritmo) y qué tan cerca está, de 0 a 1. */
export function curva(u: number, V: number, tau: number, c: number): [number, number] {
    // El sonido que se oye en u salió en te, con R(te) = R0 + c·(u − te): una ecuación de segundo grado.
    const R0 = V * tau, a = u + R0 / c, k = c * c - V * V, te = (c * c * a - Math.sqrt(c * c * V * V * a * a + k * R0 * R0)) / k;
    const R = Math.hypot(R0, V * te); return [-Math.log(1 + (V * V * te) / R / c), R0 / R];
}
const VS: number[] = [], TAUS: number[] = []; for (let v = 24; v <= 270; v *= 1.1) VS.push(v); for (let t = 1.6; t <= 75; t *= 1.27) TAUS.push(t);

/** El mapa difuminado, y su versión de cuatro en cuatro filas para la búsqueda gruesa. */
function difumina({ M, T, t0 }: Mapa, r: number): { fino: Mapa; grueso: Float32Array } {
    const D = new Float32Array(M.length), G = new Float32Array(T * NG), k = 1 / (2 * r + 1);
    for (let t = 0; t < T; t++) {
        const o = t * NB; let s = 0;
        for (let b = -r; b < NB; b++) { if (b + r < NB) s += M[o + b + r]!; if (b - r - 1 >= 0) s -= M[o + b - r - 1]!; if (b >= 0) D[o + b] = s * k * Math.sqrt(2 * r + 1); }
        for (let g = 0; g < NG; g++) G[t * NG + g] = D[o + g * JUNTA]!;
    }
    return { fino: { M: D, T, t0 }, grueso: G };
}
type Tosca = [nota: number, V: number, tau: number, tc: number, lf: number];
function busca(G: Float32Array, T: number, t0: number, c: number): Tosca[] {
    const PG = PASO * JUNTA, corr = ARM.map((h) => Math.round(Math.log(h) / PG)), S = new Float32Array(NG), sale: Tosca[] = [], dura = T * DT;
    for (const tau of TAUS) {
        const pt = Math.min(2.4, Math.max(0.5, tau / 6)), cad = Math.max(1, Math.round(Math.min(1, Math.max(0.25, tau / 8)) / DT)), aj = Math.sqrt(cad * DT), U = dura + 5, pu = 0.125, mU = Math.ceil((2 * U) / pu) + 1;
        for (const V of VS) {
            const D = new Int16Array(mU), W = new Float32Array(mU); let i0 = mU, i1 = -1; // la curva solo depende de u = t − tc: se calcula una vez
            for (let i = 0; i < mU; i++) { const [d, w] = curva(i * pu - U, V, tau, c); D[i] = Math.round(d / PG); W[i] = w; if (w >= 0.12) { if (i < i0) i0 = i; i1 = i; } }
            for (let tc = 2; tc < dura - 2; tc += pt) {
                let sw = 0, lo = 1e9, hi = -1e9, n = 0; S.fill(0);
                const desde = Math.max(0, Math.ceil(((i0 - 1) * pu - U + tc - t0) / DT / cad) * cad);
                for (let t = desde; t < T; t += cad) {
                    const i = Math.round((t * DT + t0 - tc + U) / pu); if (i > i1) break; if (i < i0) continue;
                    const w = W[i]!, k = D[i]!; n++; sw += w * w; if (k < lo) lo = k; if (k > hi) hi = k;
                    const o = t * NG + k, z = Math.min(NG, NG - k); for (let b = Math.max(0, -k); b < z; b++) S[b]! += w * G[o + b]!;
                }
                if (n < 10 || (hi - lo) * PG < 0.05) continue;
                const nr = 1 / Math.sqrt(sw); let m = 0, mb = 0;
                for (let b = 0; b < NG; b++) { let s = 0, q = 0; for (const h of corr) { const j = b + h; if (j >= NG) break; s += Math.max(-1, S[j]!); q++; } const v = (s * nr) / Math.sqrt(q); if (v > m) { m = v; mb = b; } }
                sale.push([m * aj, V, tau, tc, Math.log(F1) + mb * PG]);
            }
        }
    }
    return sale.sort((a, b) => b[0] - a[0]);
}
/** Cuánto brilla el mapa bajo una curva y sus armónicos. */
function valor({ M, T, t0 }: Mapa, V: number, tau: number, tc: number, lf: number, arm: readonly number[], c: number): number {
    if (V < 15 || V > 330 || tau < 0.8 || tau > 120) return -1;
    let s = 0, sw = 0;
    for (let t = 0; t < T; t++) {
        const [d, w] = curva(t * DT + t0 - tc, V, tau, c); if (w < 0.1) continue; sw += w * w;
        for (const h of arm) { const b = (lf + Math.log(h) + d - Math.log(F1)) / PASO, i = Math.floor(b), a = b - i; if (i >= 0 && i + 1 < NB) s += w * (M[t * NB + i]! * (1 - a) + M[t * NB + i + 1]! * a); }
    }
    return sw ? s / Math.sqrt(sw * arm.length) : -1;
}
/** Nelder y Mead, buscando el máximo. */
function simplex(f: (p: number[]) => number, x0: number[], d: number[], vueltas: number): [number[], number] {
    const n = x0.length; let P = [x0, ...d.map((x, i) => x0.map((v, j) => (i === j ? v + x : v)))], F = P.map(f);
    for (let k = 0; k < vueltas; k++) {
        const o = F.map((v, i) => [v, i] as const).sort((a, b) => b[0] - a[0]).map((v) => v[1]); P = o.map((i) => P[i]!); F = o.map((i) => F[i]!); if (Math.abs(F[0]! - F[n]!) < 1e-5 && k > 30) break;
        const c = x0.map((_, j) => P.slice(0, n).reduce((s, p) => s + p[j]!, 0) / n), m = (a: number) => c.map((v, j) => v + a * (P[n]![j]! - v)), pone = (p: number[], v: number) => { P[n] = p; F[n] = v; }, r = m(-1), fr = f(r);
        if (fr > F[0]!) { const e = m(-2), fe = f(e); if (fe > fr) pone(e, fe); else pone(r, fr); }
        else if (fr > F[n - 1]!) pone(r, fr);
        else { const e = m(0.5), fe = f(e); if (fe > F[n]!) pone(e, fe); else for (let i = 1; i <= n; i++) { P[i] = P[i]!.map((v, j) => P[0]![j]! + (v - P[0]![j]!) / 2); F[i] = f(P[i]!); } }
    }
    const b = F.indexOf(Math.max(...F)); return [P[b]!, F[b]!];
}
const armonicos = (m: Mapa, p: readonly number[], c: number) => { const g = ARM.map((h) => [valor(m, p[0]!, p[1]!, p[2]!, p[3]!, [h], c), h] as const).sort((a, b) => b[0] - a[0]); return g.filter(([v], i) => i === 0 || v > 0.35 * g[0]![0]).map((x) => x[1]); };

/** El paso que mejor explica la grabación, o null si es muy corta. Que se oiga o no lo dice `SE_OYE`. */
export function pasoDe(x: Float32Array, grados = 15, alAvanzar?: (parte: number) => void): Paso | null {
    if (x.length < 12 * FS) return null;
    const c = sonido(grados), todas: Paso[] = [];
    for (const [vez, N] of [2048, 4096].entries()) {
        const m = mapa(x, N), { fino, grueso } = difumina(m, 5), uso: Tosca[] = [];
        for (const r of busca(grueso, m.T, m.t0, c)) { if (uso.every((u) => Math.abs(u[3] - r[3]) > 2.5 || Math.abs(Math.log(u[1] / r[1])) > 0.25 || Math.abs(Math.log(u[2] / r[2])) > 0.5 || Math.abs(u[4] - r[4]) > 0.04)) uso.push(r); if (uso.length >= 12) break; }
        alAvanzar?.((vez + 0.6) / 2);
        for (const r of uso) {
            let ar = armonicos(fino, r.slice(1), c); const f = (de: Mapa) => (p: number[]) => valor(de, Math.exp(p[0]!), Math.exp(p[1]!), p[2]!, p[3]!, ar, c);
            let [p] = simplex(f(fino), [Math.log(r[1]), Math.log(r[2]), r[3], r[4]], [0.1, 0.25, Math.min(1.2, r[2] / 5), 0.01], 160); [p] = simplex(f(m), p, [0.05, 0.1, 0.4, 0.004], 160);
            ar = armonicos(m, [Math.exp(p[0]!), Math.exp(p[1]!), p[2]!, p[3]!], c); const [q, puntaje] = simplex(f(m), p, [0.03, 0.06, 0.3, 0.002], 160); p = q;
            const V = Math.exp(p[0]!), tau = Math.exp(p[1]!), tc = p[2]!, u0 = m.t0 - tc, u1 = m.t0 + m.T * DT - tc, ve = (u: number) => (Math.abs(Math.exp(-curva(u, V, tau, c)[0]) - 1) * c) / V;
            todas.push({ V, R: V * tau, tc, f0: Math.exp(p[3]!), puntaje, antes: u0 < 0 ? ve(u0) : 0, despues: u1 > 0 ? ve(u1) : 0, disp: 0 });
        }
        alAvanzar?.((vez + 1) / 2);
    }
    const mejor = todas.reduce((a, b) => (b.puntaje > a.puntaje ? b : a)), par = todas.filter((z) => z.puntaje > 0.9 * mejor.puntaje).map((z) => z.V);
    return { ...mejor, disp: par.length > 1 ? (Math.max(...par) - Math.min(...par)) / mejor.V : 0 };
}

export interface Espectro { /** Columnas, una por cuarto de segundo. */ T: number; /** Filas, de grave a agudo. */ alto: number; /** De 0 a 255, columna por columna. */ px: Uint8Array; /** Segundo de la primera columna. */ t0: number; dt: number; /** Logaritmo de la frecuencia de la primera y la última fila. */ de: number; a: number }
/** El dibujo del sonido alrededor del tono que se midió, sin el ruido de fondo. */
export function espectro(x: Float32Array, f0: number, alto = 150): Espectro {
    const { M, T, t0 } = mapa(x, 4096), de = Math.max(Math.log(F1), Math.log(f0 * 0.62)), a = Math.min(Math.log(F2) - 2 * PASO, Math.log(f0 * 3.9)), px = new Uint8Array(T * alto);
    for (let y = 0; y < alto; y++) {
        const b0 = (de + ((a - de) * y) / alto - Math.log(F1)) / PASO, b1 = (de + ((a - de) * (y + 1)) / alto - Math.log(F1)) / PASO, i0 = Math.max(0, Math.floor(b0)), i1 = Math.min(NB - 1, Math.max(i0, Math.floor(b1)));
        for (let t = 0; t < T; t++) { let m = 0; for (let b = i0; b <= i1; b++) m = Math.max(m, M[t * NB + b]!); px[t * alto + y] = Math.min(255, Math.round((m / 2.6) * 255)); }
    }
    return { T, alto, px, t0, dt: DT, de, a };
}
