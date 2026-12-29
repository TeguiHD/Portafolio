/**
 * Lo que comparten los lectores del mundo: el único tipo de salida y la regla de respaldo. El pedido, su lista blanca de servidores y los
 * filtros de texto son los mismos del mapa de Chile (servidor/red.ts).
 */
import { objeto, pedirBytes, pedirJson, pedirTexto, numero, texto, type OpcionesPedir, type Pedir } from "../servidor/red";
import type { Minuto } from "../tipos";
import { km } from "../geo";

export { km, numero, objeto, pedirBytes, pedirJson, pedirTexto, texto };
export type { Minuto, OpcionesPedir, Pedir };
export const lista = (x: unknown): unknown[] => Array.isArray(x) ? x : [];
export const aMinuto = (ms: number): Minuto => Math.floor(ms / 60_000);
/** Una hora ISO 8601. Sin zona escrita se toma como UTC, que es lo que usan estas fuentes; `Date.parse` la tomaría como hora del servidor. */
export function deIso(x: unknown): number | null {
    if (typeof x !== "string" || !/^\d{4}-\d\d-\d\d([T ]\d\d:\d\d(:\d\d(\.\d+)?)?)?\s?(Z|UTC|[+-]\d\d:?\d\d)?$/.test(x.trim())) return null;
    const s = x.trim().replace(" ", "T").replace(/\s?UTC$/, "Z"), n = Date.parse(/(Z|[+-]\d\d:?\d\d)$/.test(s) || s.length === 10 ? s : `${s}Z`);
    return Number.isFinite(n) ? n : null;
}
/** La dirección de una página ajena para enlazar: solo https y sin usuario ni clave adentro. */
export function enlace(x: unknown): string | null {
    if (typeof x !== "string" || x.length > 600) return null;
    try { const u = new URL(x.trim()); if (u.protocol === "http:") u.protocol = "https:"; return u.protocol === "https:" && !u.username && !u.password ? u.href : null; } catch { return null; }
}
export const enElMapa = (la: number | null, lo: number | null): la is number => la !== null && lo !== null && Math.abs(la) <= 90 && Math.abs(lo) <= 180;
export const redondea = (x: number, cifras: number) => { const p = 10 ** cifras; return Math.round(x * p) / p; };

// — Lo único que sale de cualquier capa, venga de donde venga —
/** Lo que se leyó de UNA fuente en una bajada. `hasta` es la hora del dato más nuevo que trae, no la de la bajada. */
export interface Lectura<T> { fuente: string; hasta: Minuto | null; datos: T }
export interface Capa<T> {
    capa: string;
    /** «atrasada»: hay dato, pero pasó la edad máxima. «sin-dato»: ninguna fuente contestó algo servible. */
    estado: "al-dia" | "atrasada" | "sin-dato";
    /** Id en fuentes.json de la que contestó; `respaldo` dice que no fue la principal. */
    fuente: string | null; respaldo: boolean;
    hasta: Minuto | null; revisado: Minuto;
    /** Lo que se le dice a la persona. Siempre trae algo: una capa sin dato no queda en blanco ni parece un cero. */
    dice: string;
    /** Por qué no contestó la principal, con su nombre, cuando el dato es de respaldo. */
    porque: string;
    /** Para el registro: por qué no sirvió cada una. */
    fallas: { fuente: string; por: string }[];
    datos: T | null;
}
export interface Opcion<T> {
    fuente: string; nombre: string;
    /** Minutos desde el dato más nuevo hasta los que todavía se muestra como actual. */
    edadMax: number;
    pide: () => Promise<Lectura<T>>;
    /** Devuelve el motivo si lo que llegó no puede ser cierto (temperaturas de 90 °C, cero sismos en el mundo en una semana). */
    imposible?: (datos: T) => string | null;
}

/** Cuánto hace, con una sola unidad: «hace 12 min», «hace 3 h», «hace 5 días». */
export function hace(min: number): string {
    const m = Math.max(0, Math.round(min)); if (m < 1) return "recién";
    if (m < 90) return `hace ${m} min`;
    if (m < 48 * 60) return `hace ${Math.round(m / 60)} h`;
    return `hace ${Math.round(m / 1440)} días`;
}

/**
 * La regla de respaldo, igual para todas las capas. Se pregunta en orden y gana la primera que contesta, no es imposible y no pasó su edad
 * máxima. Si todas las que contestaron están viejas, sale la más nueva de ellas y se dice su hora. Si ninguna contestó, no hay dato y se dice.
 * Nunca se promedian dos fuentes.
 */
export async function conRespaldo<T>(capa: string, opciones: readonly Opcion<T>[], frase: { sinDato: string }, ahoraMs: () => number = Date.now): Promise<Capa<T>> {
    const fallas: Capa<T>["fallas"] = [], viejas: { o: Opcion<T>; i: number; l: Lectura<T> }[] = []; let primera = "no contesta";
    const sale = (o: Opcion<T>, i: number, l: Lectura<T>, estado: "al-dia" | "atrasada"): Capa<T> => {
        const revisado = aMinuto(ahoraMs()), edad = l.hasta === null ? "" : hace(revisado - l.hasta);
        const dice = estado === "atrasada" ? `Dato atrasado: es de ${edad || "hora desconocida"}, según ${o.nombre}.` : `${edad ? `Dato de ${edad}` : "Sin hora declarada"}, según ${o.nombre}.${i ? ` ${opciones[0]!.nombre} ${primera}.` : ""}`;
        return { capa, estado, fuente: o.fuente, respaldo: i > 0, hasta: l.hasta, revisado, dice, porque: i ? `${opciones[0]!.nombre} ${primera}.` : "", fallas, datos: l.datos };
    };
    for (const [i, o] of opciones.entries()) {
        try {
            const l = await o.pide(), ahora = aMinuto(ahoraMs()), mal = o.imposible?.(l.datos) ?? (l.hasta !== null && l.hasta > ahora + 15 ? "hora futura" : null);
            if (mal) { if (!i) primera = "entregó datos imposibles"; fallas.push({ fuente: o.fuente, por: mal }); continue; }
            if (l.hasta !== null && ahora - l.hasta <= o.edadMax) return sale(o, i, l, "al-dia");
            if (!i) primera = "está atrasada"; fallas.push({ fuente: o.fuente, por: l.hasta === null ? "sin hora del dato" : `dato de ${hace(ahora - l.hasta)}, tope ${o.edadMax} min` }); viejas.push({ o, i, l });
        } catch (e) { fallas.push({ fuente: o.fuente, por: texto(e instanceof Error ? e.message : "falla", 160) }); }
    }
    const v = viejas.reduce<typeof viejas[number] | null>((m, x) => (!m || (x.l.hasta ?? -1) > (m.l.hasta ?? -1) ? x : m), null);
    if (v) return sale(v.o, v.i, v.l, "atrasada");
    return { capa, estado: "sin-dato", fuente: null, respaldo: false, hasta: null, revisado: aMinuto(ahoraMs()), dice: frase.sinDato, porque: "", fallas, datos: null };
}
