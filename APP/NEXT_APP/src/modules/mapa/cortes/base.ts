/** Lo que comparten los lectores: arma un `Corte` completo y cuenta lo que no se pudo leer. */
import { json } from "./red";
import { lista, objeto, texto } from "./limpia";
import type { Causa, Clase, Corte, Lectura, Punto } from "./tipos";

export interface Quien { id: string; familia: string; clase: Clase; pais: string }
export type Parte = Pick<Corte, "id" | "estado"> & Partial<Omit<Corte, "fuente" | "familia" | "clase" | "pais">>;
const RAMAL = /\b(?:on|off|entry|exit|entrance)[- ]?ramps?\b|\bramp$|\bslip ?road\b/i;
export function corte(q: Quien, x: Parte): Corte {
    const puntos = x.puntos ?? [], trazo = x.trazo ?? false;
    return {
        fuente: q.id, familia: q.familia, clase: q.clase, pais: q.pais, causa: null, via: null, parte: x.via && RAMAL.test(x.via) ? "ramal" : null, km: null, comuna: null, region: null, desde: null, avisado: null, hasta: null, porHoras: false, programado: false, enlace: null,
        ...x, detalle: texto(x.detalle, 260), puntos, trazo, precision: x.precision ?? (puntos.length > 1 ? "tramo" : puntos.length ? "punto" : x.via ? "via" : x.comuna ? "comuna" : x.region ? "region" : "pais"),
    };
}
/** Recorre los avisos. Uno ilegible se cuenta y se deja pasar; si ninguno se pudo leer, cambió el formato y eso es una falla, no «sin cortes». */
export function recorre<T>(xs: readonly T[], generado: number | null, lee: (x: T) => Corte | Corte[] | null | "malo"): Lectura {
    const cortes: Corte[] = [], ids = new Set<string>(); let descartados = 0;
    for (const x of xs) {
        let r: ReturnType<typeof lee>; try { r = lee(x); } catch { r = "malo"; }
        if (r === "malo") { descartados++; continue; }
        for (const c of r === null ? [] : Array.isArray(r) ? r : [r]) if (!ids.has(c.id)) { ids.add(c.id); cortes.push(c); }
    }
    if (xs.length >= 5 && descartados === xs.length) throw new Error("cambió el formato: no se pudo leer ningún aviso");
    return { cortes, generado, vistos: xs.length, descartados };
}
/** Rasgos de un GeoJSON, o error si no lo es: una respuesta sin `features` no es una lista vacía. */
export function rasgos(cuerpo: string): { raiz: Record<string, unknown>; xs: { id: unknown; p: Record<string, unknown>; g: Record<string, unknown> }[] } {
    const raiz = objeto(json(cuerpo)); if (!Array.isArray(raiz.features)) throw new Error("no es la lista que se esperaba");
    return { raiz, xs: raiz.features.map(f => { const o = objeto(f); return { id: o.id, p: objeto(o.properties ?? o.attributes), g: objeto(o.geometry) }; }) };
}
/** Pares [lo, la] de una geometría GeoJSON o de Esri, sin importar cuántas partes tenga. */
export function pares(g: Record<string, unknown>): [unknown, unknown][] {
    if (typeof g.x === "number") return [[g.x, g.y]];
    const o: [unknown, unknown][] = [], ve = (x: unknown, h: number): void => { const l = lista(x); if (typeof l[0] === "number") o.push([l[0], l[1]]); else if (h < 5 && o.length < 20_000) for (const y of l) ve(y, h + 1); };
    ve(g.coordinates ?? g.paths, 0); return o;
}
/** ¿Las partes van seguidas? Una geometría de varias partes no se une con rayas entre ellas. */
export const unaParte = (g: Record<string, unknown>) => g.type === "LineString" || (g.type === "MultiLineString" && lista(g.coordinates).length === 1) || (Array.isArray(g.paths) && g.paths.length === 1);
export const extremos = (p: readonly Punto[] | null): Punto[] => !p?.length ? [] : p.length === 1 ? [p[0]!] : [p[0]!, p.at(-1)!];

/** Causa a partir del texto o el código en inglés de una fuente oficial. */
const INGLES: readonly (readonly [RegExp, Causa])[] = [
    [/mud ?slide|debris flow/, "aluvion"], [/land ?slide|rock ?(?:fall|slide)|\bslips?\b|falling rocks|rock face/, "derrumbe"], [/flood|water over road|washout|high water/, "crecida"], [/sink ?hole|subsidence|collapse|road surface damage|undermin/, "socavon"],
    [/\btrees?\b|power ?lines?|\bpoles?\b/, "arbol"], [/bush ?fire|wild ?fire|\bfires?\b|smoke/, "incendio"], [/seasonal|for the (?:season|winter)|winter clos/, "temporada"], [/avalanche|\bsnow/, "nieve"], [/\bice\b|\bicy\b|frost/, "hielo"], [/\bwind/, "viento"], [/storm|cyclone|weather/, "tiempo"],
    [/crash|collision|accident|vehicle|stalled|breakdown|rollover/, "choque"], [/protest|demonstration/, "manifestacion"], [/bridge (?:closed|damage|out)/, "puente"], [/event|parade|marathon|race|festival|market/, "evento"],
    [/road ?works?|construction|maintenance|repair|pav(?:e|ing)|resurfac|utility|works?\b|drainage|excavat/, "obra"],
];
export const causaInglesa = (s: string): Causa | null => { const t = s.toLowerCase(); return INGLES.find(([r]) => r.test(t))?.[1] ?? null; };
