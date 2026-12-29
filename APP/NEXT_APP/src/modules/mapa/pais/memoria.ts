/**
 * Lo de ayer a esta hora, para decir si algo subió o bajó. Los aeropuertos, el aire y los ríos publican solo lo de ahora: cada hora se guarda una
 * foto (scripts/mundo/memoria.mts) y la web lee la de hace un día.
 */
import type { Minuto } from "../tipos";

export const ARCHIVO = "ayer.json", GUARDADO = "memoria.json";
export interface Foto {
    t: Minuto;
    /** Grados y km/h de cada aeropuerto. */
    medido: Record<string, [c: number | null, v: number | null]>;
    /** Polvo fino de cada estación de Chile. */
    aire?: Record<string, number>;
    /** Alertas de ríos en Chile. */
    rios?: number;
    /** Caminos cerrados en cada país que los publica. */
    cortes?: Record<string, number>;
}
export interface Ayer { hecho: Minuto; fotos: Foto[] }

const HORA = 60, DIA = 1440;
/** Suma una foto y bota lo de hace más de 26 horas. Dos vueltas seguidas no dejan dos fotos de la misma hora. */
export const anota = (l: readonly Foto[], f: Foto): Foto[] => [...l.filter((x) => f.t - x.t < 26 * HORA && f.t - x.t >= 30), f].sort((a, b) => a.t - b.t);
/** Las que pueden servir hasta la próxima vuelta: así la web no carga el día entero. */
export const paraLaWeb = (l: readonly Foto[], ahora: Minuto): Ayer => ({ hecho: ahora, fotos: l.filter((x) => ahora - x.t >= DIA - 3 * HORA && ahora - x.t <= DIA + 2 * HORA) });
/** La más cercana a hace un día justo. Si dista más de 50 minutos ya es otra hora del día: mejor sin flecha que con una torcida. */
export function deAyer(a: Ayer | null, ahora: Minuto): Foto | null {
    const f = a?.fotos.reduce<Foto | null>((m, x) => (!m || Math.abs(ahora - DIA - x.t) < Math.abs(ahora - DIA - m.t) ? x : m), null) ?? null;
    return f && Math.abs(ahora - DIA - f.t) <= 50 ? f : null;
}
const foto = (x: unknown): x is Foto => { const f = x as Foto; return !!f && Number.isFinite(f.t) && typeof f.medido === "object" && f.medido !== null; };
export function leeAyer(s: string): Ayer {
    const j = JSON.parse(s) as Ayer;
    if (!Number.isFinite(j.hecho) || !Array.isArray(j.fotos) || !j.fotos.every(foto)) throw new Error("ayer: archivo ilegible");
    return j;
}
export function leeMemoria(s: string): Foto[] { const j = JSON.parse(s) as unknown; return Array.isArray(j) ? j.filter(foto) : []; }
