/** El sonido: dónde hubo un golpe y cómo suena cada uno. Todo a 24 000 Hz y de a 5 ms. */
export const HZ = 24000, PASO = 120, MS = PASO / 24;
const LARGO = 512, VENTANA = 240, BANDAS = 40, CUADROS = 24, ANTES = 480;
/** Números por golpe: 12 tramos de 10 ms (de −20 a +100 ms) por 20 bandas. */
export const DIM = (CUADROS / 2) * (BANDAS / 2);

const hann = (n: number) => Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1)));
/** Energía por frecuencia de un trozo real, con una FFT compleja de base 2. */
function espectro(n: number) {
    const bits = Math.log2(n), giro = Uint16Array.from({ length: n }, (_, i) => { let r = 0; for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b); return r; });
    const co = Float64Array.from({ length: n / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / n)), se = Float64Array.from({ length: n / 2 }, (_, i) => -Math.sin((2 * Math.PI * i) / n)), re = new Float64Array(n), im = new Float64Array(n), sale = new Float64Array(n / 2 + 1);
    return (x: Float32Array, de: number, v: Float64Array): Float64Array => {
        re.fill(0); im.fill(0); const fin = x.length - 1;
        for (let i = 0; i < v.length; i++) re[giro[i]!] = x[Math.min(fin, Math.max(0, de + i))]! * v[i]!;
        for (let t = 2; t <= n; t <<= 1) { const m = t >> 1, s = n / t; for (let a = 0; a < n; a += t) for (let k = 0; k < m; k++) { const p = a + k, q = p + m, c = co[k * s]!, d = se[k * s]!, xr = re[q]! * c - im[q]! * d, xi = re[q]! * d + im[q]! * c; re[q] = re[p]! - xr; im[q] = im[p]! - xi; re[p] += xr; im[p] += xi; } }
        for (let k = 0; k <= n / 2; k++) sale[k] = re[k]! * re[k]! + im[k]! * im[k]!;
        return sale;
    };
}
const MEL = (() => {
    const mel = (h: number) => 2595 * Math.log10(1 + h / 700), hz = (m: number) => 700 * (10 ** (m / 2595) - 1), a = mel(200), b = mel(11500);
    const p = Array.from({ length: BANDAS + 2 }, (_, i) => Math.floor(((LARGO + 1) * hz(a + ((b - a) * i) / (BANDAS + 1))) / HZ));
    return Array.from({ length: BANDAS }, (_, i) => {
        const ini = p[i]!, med = Math.max(p[i + 1]!, ini + 1), fin = Math.max(p[i + 2]!, p[i + 1]! + 1), w = new Float64Array(LARGO / 2 + 1);
        for (let k = ini; k < med; k++) w[k] = (k - ini) / (med - ini);
        for (let k = med; k <= fin && k < w.length; k++) w[k] = 1 - (k - med) / (fin - med || 1);
        return w;
    });
})();
const V256 = hann(256), V240 = hann(VENTANA), F256 = espectro(256), F512 = espectro(LARGO);

export interface Golpes { /** Subida de energía sobre 1 kHz, en desvíos, cada 5 ms. */ g: Float32Array; media: number; desvio: number }
/** Con `base` se usa la escala de otra grabación (la de cuando se enseñó). */
export function golpes(x: Float32Array, base?: { media: number; desvio: number }): Golpes {
    const m = Math.max(0, Math.floor((x.length - 256) / PASO)), e = new Float64Array(m), d = new Float64Array(m), g = new Float32Array(m);
    for (let i = 0; i < m; i++) { const s = F256(x, i * PASO, V256); let t = 0; for (let k = 11; k < s.length; k++) t += s[k]!; e[i] = Math.log(1e-6 + t); }
    for (let i = 1; i < m; i++) d[i] = Math.max(0, e[i]! - e[i - 1]!);
    let media = 0, v = 0; for (let i = 0; i < m; i++) { g[i] = d[i]! + (d[i + 1] ?? 0); media += g[i]!; } media /= m || 1;
    for (let i = 0; i < m; i++) v += (g[i]! - media) ** 2; const desvio = Math.sqrt(v / (m || 1)) || 1, b = base ?? { media, desvio };
    for (let i = 0; i < m; i++) g[i] = (g[i]! - b.media) / b.desvio;
    return { g, media: b.media, desvio: b.desvio };
}
/** Candidatos a tecla, en pasos de 5 ms: subidas sobre el piso, del más fuerte al más débil, sin dos a menos de `hueco` pasos. */
export function candidatos(g: Float32Array, piso = 1, hueco = 7): number[] {
    const k: number[] = []; for (let i = 0; i < g.length; i++) if (g[i]! > piso && g[i]! >= (g[i - 1] ?? 0) && g[i]! > (g[i + 1] ?? 0)) k.push(i);
    k.sort((a, b) => g[b]! - g[a]!); const libre = new Uint8Array(g.length), sale: number[] = [];
    for (const i of k) if (!libre[i]) { sale.push(i); for (let j = Math.max(0, i - hueco + 1); j < Math.min(g.length, i + hueco); j++) libre[j] = 1; }
    return sale.sort((a, b) => a - b);
}
/** Cómo suena el golpe de la muestra `s`. */
export function rasgo(x: Float32Array, s: number): Float64Array {
    const y = new Float64Array(DIM);
    for (let c = 0; c < CUADROS; c++) { const e = F512(x, s - ANTES + PASO * c, V240); for (let b = 0; b < BANDAS; b++) { const w = MEL[b]!; let t = 0; for (let k = 0; k < w.length; k++) if (w[k]) t += w[k]! * e[k]!; y[(c >> 1) * (BANDAS / 2) + (b >> 1)] += Math.log(1e-7 + t) / 4; } }
    return y;
}
/** Cuánto hay que correr el reloj de las teclas (ms) para que calcen con los golpes, y cuánto supera ese calce al segundo mejor. */
export function calza(g: Float32Array, teclas: readonly number[], de: number, a: number): { ms: number; pico: number; segundo: number } {
    const q = teclas.map((t) => Math.floor(t / MS)), desde = Math.round(de / MS), v = Array.from({ length: Math.round(a / MS) - desde }, (_, i) => { let s = 0; for (const t of q) s += g[t + desde + i] ?? 0; return s / q.length; });
    let m = 0; v.forEach((x, i) => { if (x > v[m]!) m = i; }); let segundo = -Infinity; v.forEach((x, i) => { if (Math.abs(i - m) > 12 && x > segundo) segundo = x; });
    return { ms: (desde + m) * MS, pico: v[m]!, segundo };
}
