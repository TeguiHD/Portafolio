/**
 * Lo que hay que ir guardando, porque ninguna red lo entrega después: la foto de cada hora, para saber si algo subió desde ayer, y el rango de cada
 * estación de radiación por día. No hay un número que sirva para todos los países: lo único que dice algo es comparar cada lugar consigo mismo.
 */
import type { Minuto } from "../tipos";
import type { Ambiente, Lugar } from "./tipos";

const HORA = 60, DIA = 1440;
export interface Foto { t: Minuto; aire: Record<string, number>; radiacion: Record<string, number>; vertidos: Record<string, number> }
export const medio = (l: readonly number[]): number | null => { if (!l.length) return null; const o = [...l].sort((a, b) => a - b), i = o.length >> 1; return o.length % 2 ? o[i]! : (o[i - 1]! + o[i]!) / 2; };
export function porPais(l: readonly Lugar[]): Map<string, Lugar[]> { const m = new Map<string, Lugar[]>(); for (const x of l) { const y = m.get(x.p); if (y) y.push(x); else m.set(x.p, [x]); } return m; }

export function fotoDe(x: Ambiente): Foto {
    const cae = new Set(x.fuentes.filter((f) => f.falla).map((f) => f.que)), vierten = porPais(x.lugares.vertidos), hay = x.fuentes.some((f) => f.que === "vertidos" && f.sensores);
    return {
        t: x.hecho, aire: Object.fromEntries(x.lugares.aire.map((l) => [l.k, l.x])),
        radiacion: Object.fromEntries([...porPais(x.lugares.radiacion)].map(([p, l]) => [p, Number(medio(l.map((y) => y.x))!.toFixed(3))])),
        // Con una compañía callada el total no es el total: esa hora no se guarda, para no mostrar mañana una baja que no fue.
        vertidos: cae.has("vertidos") || !hay ? {} : { GB: vierten.get("GB")?.length ?? 0 },
    };
}
/** Una por hora, por 26 horas. */
export const anota = (l: readonly Foto[], f: Foto): Foto[] => [...l.filter((x) => f.t - x.t < 26 * HORA && f.t - x.t >= 30), f].sort((a, b) => a.t - b.t);
/** Le pone a cada lugar lo de ayer a esta hora. Si la foto más cercana dista más de 50 minutos, ya es otra hora del día y no se compara. */
export function conAyer(x: Ambiente, l: readonly Foto[]): Ambiente {
    const f = l.reduce<Foto | null>((m, y) => (!m || Math.abs(x.hecho - DIA - y.t) < Math.abs(x.hecho - DIA - m.t) ? y : m), null);
    const vale = f && Math.abs(x.hecho - DIA - f.t) <= 50 ? f : null;
    // Lo de una red que hoy no contestó viene de la vuelta anterior, con su comparación ya vencida.
    const aire = x.lugares.aire.map(({ a: _, ...y }): Lugar => { const a = vale?.aire[y.k]; return a === undefined ? y : { ...y, a }; });
    return { ...x, ayer: vale && { radiacion: vale.radiacion, vertidos: vale.vertidos }, lugares: { ...x.lugares, aire } };
}
export const leeFotos = (s: string): Foto[] => { const j = JSON.parse(s) as unknown; return Array.isArray(j) ? j.filter((x: Foto) => Number.isFinite(x?.t) && x.aire && x.radiacion && x.vertidos) : []; };

/** De cada estación de radiación, lo menor y lo mayor de cada día (UTC), por 45 días. */
export type Base = Record<string, [dia: number, menor: number, mayor: number][]>;
const DIAS = 45;
export function acumula(b: Base, l: readonly Lugar[], ahora: Minuto): Base {
    const hoy = Math.floor(ahora / DIA), r: Base = {};
    for (const [k, v] of Object.entries(b)) { const quedan = v.filter(([d]) => hoy - d < DIAS); if (quedan.length) r[k] = quedan; }
    for (const x of l) {
        const d = Math.floor(x.t / DIA), v = (r[x.k] ??= []), i = v.findIndex((y) => y[0] === d);
        if (i < 0) v.push([d, x.x, x.x]); else v[i] = [d, Math.min(v[i]![1], x.x), Math.max(v[i]![2], x.x)];
    }
    return r;
}
export function leeBase(s: string): Base {
    const j = JSON.parse(s) as unknown;
    if (!j || typeof j !== "object" || Array.isArray(j)) throw new Error("base de radiación: archivo ilegible");
    return Object.fromEntries(Object.entries(j as Base).filter(([, v]) => Array.isArray(v) && v.every((y) => Array.isArray(y) && y.length === 3 && y.every(Number.isFinite))));
}
