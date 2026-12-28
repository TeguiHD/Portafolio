import { DESVIO, MEDIA } from "./escala";
import { HZ, MARGEN, PASO, sonido, VENTANA_VIVO, type Que, type Sonido } from "./oido";

/**
 * «Enséñale un sonido»: se guarda cómo suena, no el audio. Cada paso del modelo son 447 puntajes; llevados a una misma escala, dos
 * pasos del mismo sonido apuntan hacia el mismo lado. Con tres muestras basta, y a cada una se le suma una copia con ruido y más
 * baja, para que lo reconozca también desde el otro lado de la pieza. Los cortes salen de scripts/modelos/oido-propio.py.
 */
export const SALIDAS = 447, PROPIOS_MAX = 6, NOMBRE_MAX = 30;
export interface Propio { clave: string; nombre: string; que: Que | "no"; /** Las muestras, un byte por salida, en base64. */ m: string }
/** Pide al modelo todas sus salidas, un paso detrás de otro. */
export type Salidas = (audio: Float32Array, desde: number, pasos: number) => Promise<Float32Array>;
export type Falla = "bajo" | "pocas" | "voz";

/** Desde qué parecido (coseno) cuenta: normal, cuando se pide oír más y cuando se pide molestar menos. */
const PARECIDO = 0.7, MAS = 0.6, MENOS = 0.75, GANA = 10;
const puntos = (c: number) => Math.exp((c - PARECIDO) * GANA);
export const esPropio = (clave: unknown): clave is string => typeof clave === "string" && /^propio-[a-z0-9]{1,16}$/.test(clave);
export const comoSonido = (p: Propio): Sonido => ({ clave: p.clave, nombre: p.nombre, familia: "Tuyos", clases: [], vivo: [1, puntos(MAS), puntos(MENOS)], cortes: [puntos(MAS), puntos(MENOS)] });

/** Los puntajes de un paso, en la escala común y de largo 1. */
export function normal(p: ArrayLike<number>): Float32Array {
    const y = new Float32Array(SALIDAS); let s = 0;
    for (let i = 0; i < SALIDAS; i++) { const q = Math.min(1 - 1e-5, Math.max(1e-5, p[i] ?? 0)), v = (Math.log(q / (1 - q)) - MEDIA[i]!) / DESVIO[i]!; y[i] = v; s += v * v; }
    const l = Math.sqrt(s) || 1; return y.map((v) => v / l);
}
const parecido = (v: Float32Array, muestras: Float32Array[]) => Math.max(-1, ...muestras.map((m) => { let s = 0; for (let i = 0; i < SALIDAS; i++) s += v[i]! * m[i]!; return s; }));
/** Cuánto vale un paso para este sonido: 1 es justo desde donde cuenta, como en los demás. */
export const valor = (v: Float32Array, muestras: Float32Array[]) => puntos(parecido(v, muestras));

export function textoDe(muestras: Float32Array[]): string {
    let t = ""; for (const m of muestras) { const tope = m.reduce((a, v) => Math.max(a, Math.abs(v)), 1e-9); for (const v of m) t += String.fromCharCode(Math.round((v / tope) * 127) + 128); }
    return btoa(t);
}
export function deTexto(m: string): Float32Array[] {
    let t: string; try { t = atob(m); } catch { return []; }
    if (!t.length || t.length % SALIDAS || t.length > SALIDAS * 6) return [];
    return Array.from({ length: t.length / SALIDAS }, (_, k) => { const y = new Float32Array(SALIDAS); let s = 0; for (let i = 0; i < SALIDAS; i++) { y[i] = t.charCodeAt(k * SALIDAS + i) - 128; s += y[i]! ** 2; } const l = Math.sqrt(s) || 1; return y.map((v) => v / l); });
}
export const limpiarNombre = (n: string) => n.replace(/\s+/g, " ").trim().slice(0, NOMBRE_MAX);
export function sanearPropios(x: unknown): Propio[] {
    return Array.isArray(x) ? x.flatMap((p): Propio[] => { const nombre = typeof p?.nombre === "string" ? limpiarNombre(p.nombre) : ""; return esPropio(p?.clave) && nombre && typeof p.m === "string" && deTexto(p.m).length ? [{ clave: p.clave, nombre, que: p.que === "avisar" || p.que === "anotar" ? p.que : "no", m: p.m }] : []; }).slice(0, PROPIOS_MAX) : [];
}

/** Qué tan fuerte suena cada paso (media cuadrática). */
export function energias(x: Float32Array): number[] {
    return Array.from({ length: Math.max(1, Math.ceil(x.length / PASO)) }, (_, k) => { let s = 0; for (let i = k * PASO; i < Math.min(x.length, (k + 1) * PASO); i++) s += x[i]! * x[i]!; return Math.sqrt(s / PASO + 1e-10); });
}
/** Quita los agudos sobre 6 000 Hz, como hace la distancia. */
const FILTRO = (() => {
    const n = 65, h = Array.from({ length: n }, (_, i) => { let s = 0; for (let k = 0; k < 512; k++) { const f = ((k + 0.5) / 512) * (HZ / 2); s += Math.cos((2 * Math.PI * (i - 32) * f) / HZ) / (1 + (f / 6000) ** 4); } return s * (0.5 - 0.5 * Math.cos((2 * Math.PI * (i + 1)) / (n + 1))); }), t = h.reduce((a, v) => a + v, 0);
    return h.map((v) => v / t);
})();
/** El mismo audio a la mitad de volumen, sin agudos y con ruido rosa 12 dB por debajo de lo más fuerte. */
export function ensuciar(x: Float32Array, azar: () => number): Float32Array {
    const y = new Float32Array(x.length), r = new Float32Array(x.length); let a = 0, b = 0, c = 0, media = 0, var_ = 0;
    for (let i = 0; i < x.length; i++) {
        let s = 0; for (let k = 0; k < 65; k++) s += FILTRO[k]! * (x[i + 32 - k] ?? 0); y[i] = s;
        const w = Math.sqrt(-2 * Math.log(1 - azar())) * Math.cos(2 * Math.PI * azar()); a = 0.99765 * a + w * 0.099046; b = 0.963 * b + w * 0.2965164; c = 0.57 * c + w * 1.0526913; r[i] = a + b + c + w * 0.1848; media += r[i]!;
    }
    media /= x.length || 1; for (const v of r) var_ += (v - media) ** 2;
    const g = (Math.max(...energias(x)) * 10 ** (-12 / 20)) / (Math.sqrt(var_ / (x.length || 1)) || 1); return y.map((v, i) => (v + (r[i]! - media) * g) * 0.5);
}

/** Un paso oído como con el micrófono: cuatro segundos que terminan medio segundo después. */
async function oirPaso(x: Float32Array, paso: number, salidas: Salidas): Promise<Float32Array> {
    const fin = (paso + 1) * PASO + MARGEN, ini = fin - VENTANA_VIVO, z = new Float32Array(VENTANA_VIVO), de = Math.max(0, ini); z.set(x.subarray(de, Math.min(x.length, fin)), de - ini);
    return salidas(z, (paso * PASO - ini) / 640, 1);
}

/** De una grabación en que el sonido se repite, saca las muestras: los tres momentos más fuertes y sus copias. O dice por qué no sirve. */
export async function aprender(x: Float32Array, salidas: Salidas, azar: () => number = Math.random): Promise<{ m: string; /** También se le parece lo que se oyó en los momentos callados. */ dudoso: boolean } | { falla: Falla }> {
    const e = energias(x), tope = Math.max(...e); if (tope < 0.004) return { falla: "bajo" };
    const fuertes = e.flatMap((v, i) => (v >= Math.max(tope * 0.25, 0.004) ? [i] : [])); if (fuertes.length < 3) return { falla: "pocas" };
    const elegidos = fuertes.sort((a, b) => e[b]! - e[a]!).slice(0, 3), sucio = ensuciar(x, azar), crudas: Float32Array[] = [], sucias: Float32Array[] = [];
    for (const k of elegidos) { crudas.push(await oirPaso(x, k, salidas)); sucias.push(await oirPaso(sucio, k, salidas)); }
    // Una voz no se aprende: esto es para aparatos y ruidos, no para saber quién habla.
    const voz = sonido("voz")!; if (crudas.filter((p) => voz.clases.some(([i, u]) => p[i]! / u >= voz.vivo[2])).length >= 2) return { falla: "voz" };
    // Lo que suena justo antes o después todavía es el sonido: para el fondo se miran los momentos callados de más lejos.
    const m = [...crudas, ...sucias].map(normal), callados = e.flatMap((v, i) => (v < tope * 0.1 && fuertes.every((k) => Math.abs(k - i) > 2) ? [i] : [])).slice(0, 6); let s = 0;
    for (const k of callados) s += parecido(normal(await oirPaso(x, k, salidas)), m);
    return { m: textoDe(m), dudoso: callados.length > 0 && s / callados.length >= PARECIDO };
}
