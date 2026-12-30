/** Cuándo llega cada onda de un terremoto que ya ocurrió. Tiempos calculados (scripts/segundos/tablas.py) y comparados con los que midieron las estaciones (compara.py). */
import datos from "./ondas.json" with { type: "json" };

export interface Sismo { id: string; nombre: string; t: string; la: number; lo: number; /** Hondura, en km. */ h: number; m: number; /** Segundos en que llega cada onda, cada 20 km. */ p: number[]; s: number[] }
export const SISMOS = datos.sismos as Sismo[], PASO = datos.paso, TOPE_KM = 1000;
const G = Math.PI / 180;
export const kmEntre = (la: number, lo: number, la2: number, lo2: number): number => 12742 * Math.asin(Math.sqrt(Math.sin(((la2 - la) * G) / 2) ** 2 + Math.cos(la * G) * Math.cos(la2 * G) * Math.sin(((lo2 - lo) * G) / 2) ** 2));
export function llega(tabla: number[], km: number): number { const x = Math.min(km, TOPE_KM - 0.001) / PASO, i = Math.floor(x); return tabla[i]! + (tabla[i + 1]! - tabla[i]!) * (x - i); }
/** Hasta dónde ha llegado una onda a los `t` segundos, en km. `null`: todavía no sale a la superficie. */
export function alcance(tabla: number[], t: number): number | null {
    if (t <= tabla[0]!) return null; for (let i = 1; i < tabla.length; i++) if (t < tabla[i]!) return PASO * (i - 1 + (t - tabla[i - 1]!) / (tabla[i]! - tabla[i - 1]!)); return TOPE_KM;
}
/** Intensidad esperada en la escala de Mercalli, con la fórmula de Barrientos (1980) para Chile. */
export const intensidad = (m: number, km: number, h: number): number => { const r = Math.max(5, Math.hypot(km, h)); return 1.3844 * m - 3.7355 * Math.log10(r) - 0.0006 * r + 3.8461; };
export interface Paso { km: number; p: number; s: number; aviso: number; /** Casi no se habría sentido ahí. */ suave: boolean }
/** `null`: más allá de lo que se comprobó. */
export function enLugar(q: Sismo, la: number, lo: number): Paso | null {
    const km = kmEntre(q.la, q.lo, la, lo); if (km > TOPE_KM) return null;
    const p = llega(q.p, km), s = llega(q.s, km); return { km, p, s, aviso: s - p, suave: intensidad(q.m, km, q.h) < 4 };
}
