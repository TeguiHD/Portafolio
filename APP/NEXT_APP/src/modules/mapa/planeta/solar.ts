/**
 * Tormenta solar: el nivel de ahora y la probabilidad de aurora que calcula la NOAA. Sin nada del servidor, para que el navegador use la misma malla.
 * Escalas: https://www.spaceweather.gov/noaa-scales-explanation
 */
import type { Minuto } from "../tipos";
import type { Estado } from "./tipos";

/** Del 0 al 5. `g`: tormenta geomagnética; `r`: radio de onda corta; `s`: partículas. `manana`: la geomagnética que se espera; null si no la dicen. */
export interface Solar { g: number; r: number; s: number; manana: number | null }
export type SolarAhora = Estado & Solar;
/** Un grado por punto, con las dos orillas: la primera columna y la última son la misma, como en el pronóstico del mundo. */
export const MALLA_AURORA = { lat0: 90, lon0: -180, paso: 1, nx: 361, ny: 181 } as const;
export interface Aurora extends Estado { para: Minuto | null; /** De 0 a 100, un octeto por punto, en base 64. */ valores: string | null }

const objeto = (x: unknown): Record<string, unknown> => (x && typeof x === "object" && !Array.isArray(x) ? (x as Record<string, unknown>) : {});
const nivel = (x: unknown): number | null => { const s = objeto(x).Scale; return typeof s === "string" && /^[0-5]$/.test(s) ? Number(s) : null; };
function hora(d: unknown, h = ""): Minuto {
    const s = `${typeof d === "string" ? d : ""}${h}`, n = /^20\d\d-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(s) ? Date.parse(s) : NaN;
    if (!Number.isFinite(n)) throw new Error("solar: hora ilegible");
    return Math.floor(n / 60_000);
}

/** «0» es ahora y «2», mañana. Sin el nivel de ahora no hay dato: un nivel que falta nunca es un cero. */
export function leeEscalas(x: unknown): { hasta: Minuto; datos: Solar } {
    const d = objeto(objeto(x)["0"]), g = nivel(d.G), r = nivel(d.R), s = nivel(d.S);
    if (g === null || r === null || s === null) throw new Error("solar: falta un nivel");
    return { hasta: hora(d.DateStamp, `T${String(d.TimeStamp)}Z`), datos: { g, r, s, manana: nivel(objeto(objeto(x)["2"]).G) } };
}

/** Llega como 65.160 ternas de longitud (0 a 359), latitud y porcentaje. Si falta o se repite un punto, se rechaza entera. */
export function leeAurora(x: unknown): { hasta: Minuto; para: Minuto; valores: Int8Array } {
    const o = objeto(x), l = o.coordinates, { nx, ny } = MALLA_AURORA;
    if (!Array.isArray(l) || l.length !== 360 * ny) throw new Error("aurora: faltan puntos");
    const valores = new Int8Array(nx * ny).fill(-1);
    for (const p of l as unknown[]) {
        const [lo, la, v] = Array.isArray(p) ? (p as unknown[]) : [];
        if (!Number.isInteger(lo) || !Number.isInteger(la) || typeof v !== "number" || !(v >= 0 && v <= 100) || (lo as number) < 0 || (lo as number) > 359 || Math.abs(la as number) > 90) throw new Error("aurora: punto imposible");
        const fila = (90 - (la as number)) * nx, col = ((lo as number) + 180) % 360;
        valores[fila + col] = Math.round(v); if (col === 0) valores[fila + 360] = Math.round(v);
    }
    if (valores.includes(-1)) throw new Error("aurora: puntos repetidos");
    return { hasta: hora(o["Observation Time"]), para: hora(o["Forecast Time"]), valores };
}
