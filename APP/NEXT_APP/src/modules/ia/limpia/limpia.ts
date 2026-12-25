/**
 * «Limpia», la parte sin modelo: el espectro que come DPDFNet (ventana Vorbis de 960 muestras a 48 kHz, salto de 480), la vuelta
 * a audio, los trozos para repartir el trabajo entre varios hilos, la mezcla con el original y el WAV de salida. Sin DOM.
 * El modelo corre cuadro a cuadro en public/ia/limpia.worker.js; esto replica dpdfnet/audio.py (Apache-2.0).
 */
export const HZ = 48000;
export const VENTANA = 960;
export const SALTO = 480;
export const BINS = VENTANA / 2 + 1;
/** DPDFNet entrega cada cuadro cuatro saltos después: se descuenta al reconstruir. */
export const RETRASO = 2 * VENTANA;

/** Ventana Vorbis: cumple w²[n] + w²[n + 480] = 1, así que la vuelta a audio no necesita normalizar. */
const VORBIS = Float64Array.from({ length: VENTANA }, (_, n) => { const s = Math.sin((0.5 * Math.PI * (n + 0.5)) / SALTO); return Math.sin(0.5 * Math.PI * s * s); });

interface Plan { n: number; factores: number[]; cos: Float64Array; sin: Float64Array; ar: Float64Array; ai: Float64Array }
const planes = new Map<number, Plan>();
function plan(n: number): Plan {
    let p = planes.get(n);
    if (p) return p;
    const factores: number[] = [];
    let m = n;
    for (const f of [4, 2, 3, 5]) while (m % f === 0) { factores.push(f); m /= f; }
    if (m > 1) factores.push(m);
    p = { n, factores, cos: Float64Array.from({ length: n }, (_, k) => Math.cos((-2 * Math.PI * k) / n)), sin: Float64Array.from({ length: n }, (_, k) => Math.sin((-2 * Math.PI * k) / n)), ar: new Float64Array(8), ai: new Float64Array(8) };
    planes.set(n, p);
    return p;
}

/** FFT compleja de Stockham, de base mixta (4, 2, 3 y 5). Deja el resultado en xr/xi; yr/yi son de paso. */
function stockham(xr: Float64Array, xi: Float64Array, yr: Float64Array, yi: Float64Array) {
    const P = plan(xr.length), n = P.n, { cos, sin } = P;
    let Ar = xr, Ai = xi, Br = yr, Bi = yi, N = n, s = 1;
    for (const p of P.factores) {
        const m = N / p, paso = n / N, base = n / p;
        if (P.ar.length < p) { P.ar = new Float64Array(p); P.ai = new Float64Array(p); }
        const ar = P.ar, ai = P.ai;
        for (let j = 0; j < m; j++) {
            for (let q = 0; q < s; q++) {
                for (let r = 0; r < p; r++) { const k = q + s * (j + r * m); ar[r] = Ar[k]; ai[r] = Ai[k]; }
                for (let t = 0; t < p; t++) {
                    let sr = 0, si = 0;
                    for (let r = 0; r < p; r++) { const k = ((r * t) % p) * base, c = cos[k], d = sin[k]; sr += ar[r] * c - ai[r] * d; si += ar[r] * d + ai[r] * c; }
                    const k = ((j * t * paso) % n), c = cos[k], d = sin[k], o = q + s * (p * j + t);
                    Br[o] = sr * c - si * d; Bi[o] = sr * d + si * c;
                }
            }
        }
        [Ar, Br] = [Br, Ar]; [Ai, Bi] = [Bi, Ai];
        N = m; s *= p;
    }
    if (Ar !== xr) { xr.set(Ar); xi.set(Ai); }
}

/** FFT compleja de cualquier largo con factores 2, 3 y 5 (aquí, 960). */
export function fft(re: Float64Array, im: Float64Array): [Float64Array, Float64Array] {
    const r = Float64Array.from(re), i = Float64Array.from(im);
    stockham(r, i, new Float64Array(r.length), new Float64Array(r.length));
    return [r, i];
}

/** Cuántos cuadros salen de L muestras (con el relleno de una ventana al final y el centrado de librosa). */
export const cuadros = (L: number) => 1 + Math.floor((L + VENTANA) / SALTO);

/** Cada cuántos cuadros las versiones «Cediendo» sueltan el hilo (unos 10 ms de trabajo). */
const TANDA = 48;
const ceder0 = () => new Promise<void>((ok) => setTimeout(ok, 0));
function terminar<T>(g: Generator<void, T>): T { for (;;) { const r = g.next(); if (r.done) return r.value; } }
async function terminarCediendo<T>(g: Generator<void, T>, ceder: () => Promise<void>): Promise<T> { for (;;) { const r = g.next(); if (r.done) return r.value; await ceder(); } }

function* pasosEspectro(x: Float32Array): Generator<void, Float32Array> {
    const L = x.length, N = L + VENTANA, T = cuadros(L), sale = new Float32Array(T * BINS * 2);
    // Relleno de reflejo, como numpy: la muestra del borde no se repite.
    const en = (i: number) => { const j = i - SALTO, k = j < 0 ? -j : j >= N ? 2 * (N - 1) - j : j; return k < L ? x[k] : 0; };
    const re = new Float64Array(VENTANA), im = new Float64Array(VENTANA), tr = new Float64Array(VENTANA), ti = new Float64Array(VENTANA);
    for (let t = 0; t < T; t++) {
        for (let n = 0; n < VENTANA; n++) { re[n] = en(t * SALTO + n) * VORBIS[n]; im[n] = 0; }
        stockham(re, im, tr, ti);
        const o = t * BINS * 2;
        for (let k = 0; k < BINS; k++) { sale[o + 2 * k] = re[k]; sale[o + 2 * k + 1] = im[k]; }
        if (t % TANDA === TANDA - 1) yield;
    }
    return sale;
}
/** El espectro de un audio a 48 kHz, cuadro tras cuadro: [real, imaginaria] de cada uno de los 481 bins. */
export const espectro = (x: Float32Array) => terminar(pasosEspectro(x));
/** Lo mismo, soltando el hilo cada tanto para que la página siga respondiendo. */
export const espectroCediendo = (x: Float32Array, ceder = ceder0) => terminarCediendo(pasosEspectro(x), ceder);

function* pasosReconstruir(e: Float32Array, L: number, retraso: number): Generator<void, Float32Array> {
    const T = e.length / (BINS * 2), suma = new Float32Array(SALTO * (T - 1) + VENTANA);
    const re = new Float64Array(VENTANA), im = new Float64Array(VENTANA), tr = new Float64Array(VENTANA), ti = new Float64Array(VENTANA);
    for (let t = 0; t < T; t++) {
        const o = t * BINS * 2;
        // Inversa con la conjugada: ifft(X) = conj(fft(conj(X))) / N, con el espectro completo hermítico.
        for (let k = 0; k < BINS; k++) { re[k] = e[o + 2 * k]; im[k] = -e[o + 2 * k + 1]; }
        for (let k = BINS; k < VENTANA; k++) { re[k] = e[o + 2 * (VENTANA - k)]; im[k] = e[o + 2 * (VENTANA - k) + 1]; }
        stockham(re, im, tr, ti);
        for (let n = 0; n < VENTANA; n++) suma[t * SALTO + n] += (re[n] / VENTANA) * VORBIS[n];
        if (t % TANDA === TANDA - 1) yield;
    }
    const sale = new Float32Array(L), desde = SALTO + retraso;
    sale.set(suma.subarray(desde, Math.min(suma.length, desde + L)));
    return sale;
}
/** De vuelta a audio: suma de ventanas, sin el centrado y sin el atraso del modelo, al largo original. */
export const reconstruir = (e: Float32Array, L: number, retraso = RETRASO) => terminar(pasosReconstruir(e, L, retraso));
export const reconstruirCediendo = (e: Float32Array, L: number, retraso = RETRASO, ceder = ceder0) => terminarCediendo(pasosReconstruir(e, L, retraso), ceder);

export interface Trozo { /** Desde dónde se le pasa al modelo (con calentamiento). */ desde: number; /** Lo que aporta al resultado. */ inicio: number; fin: number }
/** Reparte L muestras en hasta k trozos; cada uno parte `calentamiento` antes para que el modelo se asiente, y eso se bota. */
export function trozos(L: number, k: number, calentamiento: number): Trozo[] {
    const n = Math.max(1, Math.min(k, Math.floor(L / (2 * calentamiento))));
    return Array.from({ length: n }, (_, i) => { const inicio = Math.round((i * L) / n); return { desde: Math.max(0, inicio - calentamiento), inicio, fin: Math.round(((i + 1) * L) / n) }; });
}
/** Junta lo que devolvió cada trozo (que va de `desde` a `fin`) en un solo audio. */
export function unir(partes: Float32Array[], t: Trozo[], L: number): Float32Array {
    const sale = new Float32Array(L);
    t.forEach((p, i) => sale.set(partes[i].subarray(p.inicio - p.desde, p.fin - p.desde), p.inicio));
    return sale;
}

/** Deja pasar el original atenuado en `db` decibeles (Infinity: nada). Quitar todo el ruido a veces suena artificial. */
export function mezclar(original: Float32Array, limpia: Float32Array, db: number): Float32Array {
    const a = Number.isFinite(db) ? 10 ** (-db / 20) : 0, sale = new Float32Array(limpia.length);
    for (let i = 0; i < sale.length; i++) sale[i] = a * original[i] + (1 - a) * limpia[i];
    return sale;
}

/** WAV mono de 16 bits. */
export function aWav(x: Float32Array, hz: number): ArrayBuffer {
    const b = new ArrayBuffer(44 + x.length * 2), v = new DataView(b), txt = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    txt(0, "RIFF"); v.setUint32(4, 36 + x.length * 2, true); txt(8, "WAVE"); txt(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, hz, true); v.setUint32(28, hz * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); txt(36, "data"); v.setUint32(40, x.length * 2, true);
    for (let i = 0; i < x.length; i++) v.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, x[i])) * 32767), true);
    return b;
}
