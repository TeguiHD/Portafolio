import { contar, descifrar, K, type Idioma } from "./idioma";
import { entrenar, predecir, type Lineal } from "./lda";
import { calza, candidatos, golpes, MS, rasgo } from "./senal";

/** El ataque completo: aprende de un rato en que se sabe qué se escribió y después solo oye. */
export interface Aprendido { base: { media: number; desvio: number }; esTecla: Lineal; cual: Lineal }
export interface Tecleo { /** Milisegundos desde el comienzo del audio. */ t: number; k: number }
/** Desde qué seguridad un golpe cuenta como tecla. Se eligió con las cuatro personas de ajuste. */
export const UMBRAL = 0.7;
const JUNTAS = 45;

/** Al enseñar se conoce la tecla, y su instante se ajusta al golpe más cercano (hasta 40 ms). */
export function aprender(x: Float32Array, teclas: readonly Tecleo[]): Aprendido {
    const { g, media, desvio } = golpes(x), det = candidatos(g).map((i) => i * MS), T = teclas.map((q) => q.t), cerca = (m: number, l: readonly number[]) => l.reduce((a, b) => (Math.abs(b - m) < Math.abs(a - m) ? b : a), Infinity);
    const pega = T.map((m) => { const c = cerca(m, det); return Math.abs(c - m) <= 40 ? c : m; }), oidos = det.filter((d) => d > T[0]! - 200 && d < T.at(-1)! + 200), R = (m: number) => rasgo(x, Math.trunc(m * 24));
    return { base: { media, desvio }, esTecla: entrenar(oidos.map(R), oidos.map((m) => Number(Math.abs(cerca(m, T) - m) <= 30)), 40), cual: entrenar(pega.map(R), teclas.map((q) => q.k), teclas.length <= 300 ? 60 : 90) };
}
/** Solo con el audio: qué golpes son teclas y cuál es cada una. */
export function oir(x: Float32Array, a: Aprendido, id: Idioma): Tecleo[] {
    const det = candidatos(golpes(x, a.base).g).map((i) => { const m = i * MS, r = rasgo(x, Math.trunc(m * 24)); return { m, r, p: predecir(a.esTecla, r)[a.esTecla.clases.indexOf(1)] ?? 0 }; }).sort((p, q) => q.p - p.p), van: typeof det = [];
    for (const d of det) if (d.p >= UMBRAL && van.every((v) => Math.abs(v.m - d.m) >= JUNTAS)) van.push(d); van.sort((p, q) => p.m - q.m); if (!van.length) return [];
    const L = van.map((v) => { const p = predecir(a.cual, v.r), l = new Float64Array(K).fill(1e-4); a.cual.clases.forEach((c, i) => { l[c] = Math.max(1e-4, p[i]!); }); let s = 0; for (const q of l) s += q; return l.map((q) => Math.log(q / s)); });
    return descifrar(L, id).map((k, i) => ({ t: van[i]!.m, k }));
}
/** Qué parte de lo escrito quedó igual: 1 menos los cambios que faltan, por cada tecla. */
export function parecido(oido: readonly number[], real: readonly number[]): number {
    let d = Array.from({ length: real.length + 1 }, (_, i) => i);
    oido.forEach((x, i) => { const n = [i + 1]; real.forEach((y, j) => n.push(Math.min(d[j + 1]! + 1, n[j]! + 1, d[j]! + Number(x !== y)))); d = n; }); return real.length ? Math.max(0, 1 - d[real.length]! / real.length) : 0;
}
/** Un azar con semilla: la medición sale igual cada vez. */
export function azar(s: number) { return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** Energía media en los 100 ms de cada golpe. */
export const fuerza = (x: Float32Array, en: readonly number[]): number => en.reduce((s, m) => { const a = Math.max(0, Math.trunc(m * 24)); let e = 0; for (let i = a; i < a + 2400; i++) e += (x[i] ?? 0) ** 2; return s + e / 2400; }, 0) / (en.length || 1);
/** Suma ruido blanco: con 0 dB suena igual de fuerte que las teclas, y con 10, diez veces menos. */
export function conBlanco(x: Float32Array, energia: number, db: number, semilla = 7): Float32Array { const r = azar(semilla), k = Math.sqrt(energia / 10 ** (db / 10)); return x.map((v) => v + k * Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r())); }
/** Qué teclas oídas calzan con lo escrito, por la distancia de edición. */
export function calzadas(oido: readonly number[], real: readonly number[]): boolean[] {
    const n = real.length, D = [Uint16Array.from({ length: n + 1 }, (_, i) => i)]; oido.forEach((x, i) => { const p = D[i]!, f = new Uint16Array(n + 1); f[0] = i + 1; for (let j = 1; j <= n; j++) f[j] = Math.min(p[j]! + 1, f[j - 1]! + 1, p[j - 1]! + Number(x !== real[j - 1])); D.push(f); });
    const bien = oido.map(() => false); for (let i = oido.length, j = n; i > 0 && j > 0; ) { const v = D[i]![j]!; if (oido[i - 1] === real[j - 1] && v === D[i - 1]![j - 1]!) { bien[--i] = true; j--; } else if (v === D[i - 1]![j - 1]! + 1) { i--; j--; } else if (v === D[i - 1]![j]! + 1) i--; else j--; } return bien;
}
export { calza, contar };
