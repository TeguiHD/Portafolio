import archivoComunas from "../datos/comunas.json" with { type: "json" };
import celdas from "../datos/celdas-fijas.json" with { type: "json" };
import solares from "../datos/celdas-solares.json" with { type: "json" };
import centros from "../datos/centros.json" with { type: "json" };
import pueblos from "../datos/localidades.json" with { type: "json" };
import { Comunas, km } from "../geo";

export const comunas = new Comunas(archivoComunas);

const fijas = new Set(celdas.map(([a, b]) => `${a},${b}`));
/** ¿El punto cae en una celda de 0,01° donde hay calor casi todo el año (fundición, planta, vertedero, volcán)? Regla y fuente en datos/LEEME.md. */
export const esFija = (la: number, lo: number): boolean => fijas.has(`${Math.round(la * 100)},${Math.round(lo * 100)}`);

const reflejos = new Set(solares.map(([a, b]) => `${a},${b}`));
/** ¿Es un paño del desierto donde, de día, el satélite toma el reflejo de los paneles solares por fuego? */
export const esReflejo = (la: number, lo: number): boolean => reflejos.has(`${Math.round(la * 100)},${Math.round(lo * 100)}`);

type Lugares = { n: string; la: number; lo: number; clase: number }[];
const lugares: Lugares = (pueblos as [string, number, number, number][]).map(([n, la, lo, clase]) => ({ n, la, lo, clase }));
// Varias comunas de Santiago están en el mapa como barrio y no como localidad: sin su punto, un foco en Puente Alto quedaría «a 19 km de Santiago».
for (const [, n, la, lo] of centros as [number, string, number, number][]) if (la > -60 && !lugares.some((l) => Math.abs(l.la - la) < .02 && km(la, lo, l.la, l.lo) < 1.5)) lugares.push({ n, la, lo, clase: 2 });

const PESO = [0, 1.2, 2, 3];
/** La localidad con que alguien ubicaría el punto: una ciudad (3) gana aunque quede hasta 2,5 veces más lejos que una aldea (1). */
export function cercaDe(la: number, lo: number, claseMinima = 1): { n: string; d: number } {
    let n = "", d = 0, m = Infinity;
    for (const l of lugares) { if (l.clase < claseMinima) continue; const k = km(la, lo, l.la, l.lo); if (k / PESO[l.clase]! < m) { m = k / PESO[l.clase]!; n = l.n; d = k; } }
    return { n, d: Math.round(d) };
}
