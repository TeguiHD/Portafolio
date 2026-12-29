import { abrirGz } from "@/lib/abrir-gz";
import { CLASES, GRUPOS, LADO, PESOS, PIXELES, atacar, leer, memoria, mejor } from "./red";

/** Lo que usa la página: las dos redes, los dígitos de ejemplo y las cuentas de cada lectura. */
export type CualRed = "comun" | "firme"; export type Ruido = "medida" | "azar";
export interface Taller { redes: Record<CualRed, Float32Array>; ejemplos: Float32Array[][] }
export const POR_CLASE = 12;

export async function traer(): Promise<Taller> {
    const b = await abrirGz("/investigacion/ruido.bin.gz"), cabeza = GRUPOS.length * 4, una = cabeza + PESOS;
    const red = (en: number) => { const escalas = new Float32Array(b.slice(en, en + cabeza).buffer), q = new Int8Array(b.buffer, b.byteOffset + en + cabeza, PESOS), w = new Float32Array(PESOS); GRUPOS.forEach(([a, z], g) => { for (let i = a; i < z; i++) w[i] = q[i]! * escalas[g]!; }); return w; };
    const ejemplos = Array.from({ length: CLASES }, (_, c) => Array.from({ length: POR_CLASE }, (_, k) => { const en = 2 * una + (c * POR_CLASE + k) * PIXELES; return Float32Array.from(b.subarray(en, en + PIXELES), (v) => v / 255); }));
    return { redes: { comun: red(0), firme: red(una) }, ejemplos };
}
const m = memoria();
export interface Lectura { clase: number; p: number[] }
export function mirar(w: Float32Array, x: Float32Array): Lectura { const p = Array.from(leer(w, x, m)); return { clase: mejor(p), p }; }
/** El dígito con ruido. El azar usa siempre la misma tirada: así mover el control cambia el tamaño y no el dibujo. */
export function ensuciar(w: Float32Array, x: Float32Array, tope: number, ruido: Ruido, meta: number | null): Float32Array {
    if (!tope) return x.slice();
    if (ruido === "medida") return atacar(w, x, mirar(w, x).clase, tope, 30, m, { meta });
    let s = 7919; return x.map((v) => { s = (s * 48271) % 2147483647; return Math.min(1, Math.max(0, v + (s & 1024 ? tope : -tope))); });
}

/** Un dibujo hecho con el dedo queda como los dígitos con que aprendió la red: de 20 puntos de alto y centrado por su peso. */
export function acomodar(tinta: Uint8ClampedArray, lado: number): Float32Array | null {
    let x0 = lado, x1 = -1, y0 = lado, y1 = -1; for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) if (tinta[(y * lado + x) * 4 + 3]! > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (x1 < 0) return null;
    const esc = Math.max(x1 - x0 + 1, y1 - y0 + 1, lado / 8) / 20, w = Math.max(1, Math.round((x1 - x0 + 1) / esc)), h = Math.max(1, Math.round((y1 - y0 + 1) / esc)), chico = new Float32Array(w * h); let suma = 0, cx = 0, cy = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        let t = 0, n = 0; for (let v = Math.floor(y0 + y * esc); v < Math.max(y0 + y * esc + 1, y0 + (y + 1) * esc); v++) for (let u = Math.floor(x0 + x * esc); u < Math.max(x0 + x * esc + 1, x0 + (x + 1) * esc); u++) { if (u < lado && v < lado) t += tinta[(v * lado + u) * 4 + 3]! / 255; n++; }
        const g = t / n; chico[y * w + x] = g; suma += g; cx += g * (x + 0.5); cy += g * (y + 0.5);
    }
    const sale = new Float32Array(PIXELES), dx = Math.min(LADO - w, Math.max(0, Math.round(14 - cx / suma))), dy = Math.min(LADO - h, Math.max(0, Math.round(14 - cy / suma)));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) sale[(y + dy) * LADO + x + dx] = chico[y * w + x]!;
    return sale;
}
