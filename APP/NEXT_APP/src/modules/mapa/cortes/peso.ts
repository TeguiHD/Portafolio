/**
 * Cuánto respaldo tiene un aviso. No es un número: son cinco escalones, dos relojes y una regla para cuando no calzan.
 *  1. Quién lo dice y qué tan bien lo sabe van por separado (idea del código del Almirantazgo).
 *  2. Dos medios valen como dos solo si no se copian: lo repetido no confirma nada (Dong y otros, 2009).
 *  3. Lo que dura cada causa es una decisión de diseño, no una medición: no se encontró dónde medirla. Por eso ningún aviso dice «se abrió» por haber pasado el tiempo.
 */
import { llano } from "./limpia";
import type { Causa, Clase, Corte } from "./tipos";

export type Respaldo = "camino" | "autoridad" | "varios" | "cita" | "medio";
/** De más a menos. */
export const ESCALA: readonly Respaldo[] = ["camino", "autoridad", "varios", "cita", "medio"];
const RANGO: Record<Clase, number> = { camino: 3, autoridad: 2, cita: 1, prensa: 0 };
export const rango = (c: Pick<Corte, "clase">) => RANGO[c.clase];

const H = 60, D = 24 * H;
/** Minutos que una nota de prensa se muestra, según lo que cuenta. */
export const VIDA: Record<Causa, number> = { choque: 3 * H, manifestacion: 6 * H, incendio: 12 * H, evento: 12 * H, arbol: 12 * H, viento: 12 * H, tiempo: 24 * H, nieve: 24 * H, hielo: 24 * H, crecida: 2 * D, aluvion: 2 * D, derrumbe: 3 * D, obra: 3 * D, socavon: 7 * D, puente: 7 * D, temporada: 30 * D, otra: 6 * H };
export const vida = (c: Causa | null) => VIDA[c ?? "otra"];
/** Una lista oficial que no se movió en un día entero no dice nada de hoy. */
export const LISTA_VIVA = D;
/** Ninguna nota de prensa se muestra pasados tres días, diga lo que diga. */
const PRENSA_FUERA = 3 * D;

/**
 * `ahora`: lo sostiene una lista oficial que se mueve. `callado`: está en una lista que lleva más de un día quieta.
 * `noticia`: lo contó la prensa. En el examen (28 notas de 60 días) solo 18 seguían siendo ciertas en el momento de mirarlas, contra 90 % pedido: por eso una nota nunca dice «ahora».
 */
export type Vigencia = "ahora" | "callado" | "noticia";
const esPrensa = (c: Corte) => c.clase === "prensa" || c.clase === "cita";
/** `cambio`: última vez que la lista de esa fuente cambió de verdad, medida por nosotros. `null` si no se sabe. */
export function vigencia(c: Corte, ahora: number, cambio: number | null): Vigencia | null {
    if (c.desde !== null && c.desde > ahora) return null;                    // todavía no empieza
    if (c.hasta !== null && c.hasta <= ahora) return null;                   // la fuente ya le puso término
    if (esPrensa(c)) {
        if (c.avisado === null || c.avisado > ahora + 5) return null;         // sin fecha, o con el reloj adelantado, no hay noticia de hoy
        return ahora - c.avisado <= Math.min(PRENSA_FUERA, vida(c.causa)) ? "noticia" : null;
    }
    if (c.estado === "abierto") return c.avisado !== null && c.avisado <= ahora + 5 && ahora - c.avisado <= D ? "ahora" : null;
    return cambio !== null && ahora - cambio <= LISTA_VIVA ? "ahora" : "callado";
}

const trozos = (s: string) => { const p = llano(s).split(" "), o = new Set<string>(); for (let i = 0; i + 4 <= p.length; i++) o.add(p.slice(i, i + 4).join(" ")); return o; };
/** Dos textos casi iguales son uno solo publicado dos veces. */
export function seCopian(a: string, b: string): boolean {
    const x = trozos(a), y = trozos(b); if (!x.size || !y.size) return llano(a) === llano(b); let n = 0; for (const t of x) if (y.has(t)) n++;
    return n / (x.size + y.size - n) >= 0.5;
}
/** Cuántas voces distintas hay: el mismo dueño o el mismo texto cuentan una vez. */
export function voces(cs: readonly Corte[]): Corte[] {
    const o: Corte[] = []; for (const c of [...cs].sort((a, b) => (a.avisado ?? Infinity) - (b.avisado ?? Infinity))) if (!o.some(x => x.familia === c.familia || seCopian(x.detalle, c.detalle))) o.push(c); return o;
}
/** El respaldo de varios avisos sobre el mismo hecho. */
export function respaldo(cs: readonly Corte[]): Respaldo {
    if (cs.some(c => c.clase === "camino")) return "camino"; if (cs.some(c => c.clase === "autoridad")) return "autoridad";
    return voces(cs).length > 1 ? "varios" : cs.some(c => c.clase === "cita") ? "cita" : "medio";
}
/** Una protesta solo entra si la informa una autoridad como causa del corte, o dos medios por separado. Con un solo medio no se muestra ni el corte. */
export const pasaProtesta = (cs: readonly Corte[]) => { const r = respaldo(cs); return r === "camino" || r === "autoridad" || r === "varios"; };
