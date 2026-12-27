import { CATEGORIAS, CASILLAS, type Hoja, LETRAS } from "./motor";
import { PALABRAS } from "./palabras";

/** La ronda del bot: qué va a escribir y a los cuántos milisegundos termina cada casilla. Si llena las seis, grita. */
export interface Plan { hoja: Hoja; cuando: number[] }
export function planear(letra: string, ritmo: number, azar: () => number): Plan {
    const i = LETRAS.indexOf(letra), orden = CATEGORIAS.map((_, c) => c).sort(() => azar() - 0.5), fin = ritmo * (0.62 + 0.45 * azar()), cuando = Array<number>(CASILLAS).fill(0);
    // Las primeras le salen al tiro; las últimas las piensa.
    orden.forEach((c, k) => { cuando[c] = Math.round(fin * ((k + 1) / CASILLAS) ** 1.25); });
    return { hoja: CATEGORIAS.map(({ id }) => { const l = PALABRAS[id][i]!; return azar() < 0.1 ? "" : l[Math.floor(azar() * l.length)]!; }), cuando };
}
/** Lo que lleva escrito a los `t` milisegundos. */
export const hasta = (p: Plan, t: number): Hoja => p.hoja.map((w, c) => (p.cuando[c]! <= t ? w : ""));
export const termino = (p: Plan, t: number) => p.hoja.every(Boolean) && p.cuando.every((c) => c <= t);
