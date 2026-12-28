import datos from "./datos.json" with { type: "json" };

/** Un día cuenta como «grande» si el índice de riesgo geopolítico quedó entre el 5 % más alto de su último año. Un bit por día desde el 1 de enero de 1986. */
const BITS = Uint8Array.from(atob(datos.bits), (c) => c.charCodeAt(0)), INICIO = Date.UTC(1986, 0, 1), DIA = 864e5, PLAZO_MAX = 14;
export const NOCHES = datos.dias - PLAZO_MAX, CUANTAS = 100;
const grande = (i: number) => (BITS[i >> 3]! >> (i & 7)) & 1;
/** Cuántos días pasaron desde esa noche hasta el primer día grande, o 0 si no hubo ninguno en dos semanas. */
export function espera(noche: number): number { for (let k = 1; k <= PLAZO_MAX; k++) if (grande(noche + k)) return k; return 0; }
export const acierta = (noche: number, plazo: number) => { const e = espera(noche); return e > 0 && e <= plazo; };
export const nocheDe = (fecha: string) => (Date.parse(`${fecha}T00:00:00Z`) - INICIO) / DIA;
/** De todas las noches del índice, qué parte acierta con ese plazo. */
export const azar = (plazo: number) => { let n = 0; for (let i = 0; i < NOCHES; i++) if (acierta(i, plazo)) n++; return n / NOCHES; };
/** Las cien noches del HTML, siempre las mismas y repartidas en todo el período. Parten en la 94 porque así aciertan lo mismo que el promedio de todas: 6, 12 y 33 con 1, 3 y 14 días. Al pedir otras, se sortean. */
export const PRIMERAS = Array.from({ length: CUANTAS }, (_, i) => (i * 9241 + 94) % NOCHES);
export const sortear = () => Array.from({ length: CUANTAS }, () => Math.floor(Math.random() * NOCHES));
export const FAMOSAS = ["1989-12-19", "1990-08-01", "1991-01-15", "1998-12-16", "2024-04-13", "2025-06-12", "2025-06-21"];
