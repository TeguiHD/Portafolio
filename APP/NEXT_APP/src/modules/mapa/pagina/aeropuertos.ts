/** Niebla y nubes bajas en los aeropuertos: lo que más atrasa vuelos en Chile. Dice lo que se mide en la pista, nunca si un vuelo sale. */
import type { Medicion } from "../tipos";
import { num, uno } from "./filas";

/** Bajo esto un avión llega solo por instrumentos: 3 millas de visibilidad o 1.000 pies de nubes. https://aviationweather.gov/data/metar/?help */
export const POCA = 4800, NUBES = 300;
export const pocaVista = (x: Medicion) => (x.ve ?? Infinity) < POCA || (x.te ?? Infinity) < NUBES;
/** Sin visibilidad medida no se puede decir que esté bien; sí que hay nubes bajas. */
export const seSabe = (x: Medicion) => x.ve !== undefined || pocaVista(x);
export const lejos = (m: number) => (m >= 10_000 ? "10\u00a0km o más" : m < 1000 ? `${num(m)}\u00a0m` : `${m < 5000 && m % 1000 ? uno(m / 1000) : num(Math.round(m / 1000))}\u00a0km`);
/** Lo más corto, para el mapa y la lista: «800 m», «nubes a 60 m». Con nubes bajas y la pista despejada, lo que importa son las nubes. */
export const cortaVista = (x: Medicion) => diceVista(x).replace("se ve a ", "").replace("nubes desde", "nubes a").replace("no mide la visibilidad", "no mide");
/** Qué es lo que tapa a los que están mal. */
export const queTapa = (mal: Medicion[]) => { const poca = mal.filter((x) => (x.ve ?? Infinity) < POCA).length; return poca === mal.length ? "con poca vista" : poca ? "con niebla o nubes" : "con nubes bajas"; };
/** «Se ve a 800 m, nubes desde 60 m». Las nubes altas no se nombran. */
export const diceVista = (x: Medicion) => [x.ve === undefined || (x.ve >= 10_000 && (x.te ?? Infinity) < NUBES) ? "" : `se ve a ${lejos(x.ve)}`, x.te !== undefined && x.te < NUBES ? `nubes desde ${num(x.te)}\u00a0m` : ""].filter(Boolean).join(", ") || "no mide la visibilidad";
/** Primero lo más tapado. Quien no mide va al final. */
export const orden = (x: Medicion) => (!seSabe(x) ? Infinity : Math.min(x.ve ?? 10_000, (x.te ?? 3000) * 10) + (pocaVista(x) ? 0 : 1e5));
