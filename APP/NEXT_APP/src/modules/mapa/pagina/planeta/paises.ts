/** Los países que se pueden mirar, para el selector. Pesan 5 KB y llegan aparte, cuando la página ya está quieta. */
import type { Lista } from "@/modules/planeta/lugares";
import { km } from "../../geo";
import { desproyecta, proyecta } from "../lienzo";

export interface Pais { iso: string; n: string; /** Oeste, sur, este y norte. */ caja: readonly [number, number, number, number] }
let lista: Promise<readonly Pais[]> | undefined;
export const traePaises = (): Promise<readonly Pais[]> => (lista ??= import("../../datos/paises-lista.json").then((d) => (d.default as unknown as [string, string, Pais["caja"]][]).map(([iso, n, caja]) => ({ iso, n, caja })), (e) => { lista = undefined; throw e; }));

/** Desde dónde y qué tan de cerca se ve un país entero en `w` por `h`. */
export function encuadra([o, s, e, n]: Pais["caja"], w: number, h: number): { la: number; lo: number; z: number } {
    const [x0, y0] = proyecta(Math.min(84, n), o), [x1, y1] = proyecta(Math.max(-84, s), e), /** Si la caja cruza la línea de cambio de fecha, el este queda antes que el oeste. */ dx = Math.max(1e-6, x1 >= x0 ? x1 - x0 : x1 - x0 + 1), dy = Math.max(1e-6, y1 - y0);
    const [la, lo] = desproyecta((x0 + dx / 2) % 1, (y0 + y1) / 2);
    return { la, lo, z: Math.max(1, Math.min(9, Math.log2(Math.min((w * 0.84) / dx, (h * 0.84) / dy) / 256))) };
}

export type Ciudad = Lista[number];
export const limpia = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();
/** La ciudad que se quiso decir al escribir un nombre, mirando `pais` o ninguno. Undefined si puede ser una comuna: esa se busca aparte. */
export function ciudadDe(busca: Ciudades["busca"], texto: string, pais: string | null): Ciudad | undefined {
    const q = limpia(texto), exacta = (l: readonly Ciudad[]) => l.find((x) => limpia(x[0]) === q || limpia(`${x[0]}, ${x[1]}`) === q);
    const suya = pais ? busca(texto, 1, pais)[0] : undefined, otra = exacta(busca(texto, 8).filter((x) => x[1] !== "Chile"));
    // Mirando Chile, «Lima» es la del Perú y no Limache. En otro país lo suyo va siempre primero: «Santa Cruz», en Bolivia, no es la de Estados Unidos.
    return pais === "Chile" && suya && !exacta([suya]) ? otra ?? suya : suya ?? otra;
}
/** Las ciudades de /planeta. Se busca aquí mismo: lo que se escribe no sale del equipo. */
export interface Ciudades { busca: (texto: string, cuantas: number, /** Solo las de este país. */ pais?: string) => Ciudad[]; /** El país de la ciudad más cercana, si está a menos de 60 km. */ paisDe: (la: number, lo: number) => string }
let ciudades: Promise<Ciudades> | undefined;
export const traeCiudades = (): Promise<Ciudades> => (ciudades ??= Promise.all([fetch("/planeta/lugares.json").then(async (r) => { if (!r.ok) throw new Error(String(r.status)); return (await r.json()) as Lista; }), import("@/modules/planeta/lugares")]).then(([l, { busca }]) => ({
    busca: (texto, cuantas, pais) => busca(pais ? l.filter((x) => x[1] === pais) : l, texto, cuantas),
    paisDe(la, lo) { let mejor = "", d = 60; for (const x of l) { if (Math.abs(x[2] - la) > 0.6) continue; const k = km(la, lo, x[2], x[3]); if (k < d) { d = k; mejor = x[1]; } } return mejor; },
}), (e: unknown) => { ciudades = undefined; throw e; }));
