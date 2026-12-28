import type { CabeceraTiempo, Capa, ClaveCapa } from "./tipos";

/**
 * Los binarios del pronóstico: por cada hora, la malla completa de cada canal, de noroeste a sureste y por filas. En los de dos octetos
 * va primero el bajo (así los lee cualquier teléfono o computador de hoy sin darlos vuelta).
 */
export const CAPAS: readonly Capa[] = [
    { k: "viento", unidad: "km/h", octetos: 1, escala: 1, canales: 2 },
    { k: "rafaga", unidad: "km/h", octetos: 1, escala: 2, canales: 1 },
    { k: "temperatura", unidad: "°C", octetos: 1, escala: .5, canales: 1 },
    { k: "humedad", unidad: "%", octetos: 1, escala: 1, canales: 1 },
    { k: "lluvia", unidad: "mm en 3 h", octetos: 2, escala: .1, canales: 1 },
];
export const capa = (k: ClaveCapa): Capa => CAPAS.find((c) => c.k === k)!;

type Malla = Pick<CabeceraTiempo, "lat0" | "lon0" | "paso" | "nx" | "ny">;
export type Enteros = Int8Array | Int16Array;

export function leerCapa(b: ArrayBuffer, c: Capa, malla: Malla, horas: number): Enteros {
    const n = malla.nx * malla.ny * c.canales * horas;
    if (b.byteLength !== n * c.octetos) throw new Error(`La capa ${c.k} no calza con su cabecera`);
    return c.octetos === 1 ? new Int8Array(b) : new Int16Array(b);
}
/** El nodo más cercano al punto, o -1 si queda fuera de la malla (Isla de Pascua, la Antártica). */
export function nodoDe(m: Malla, la: number, lo: number): number {
    const y = Math.round((m.lat0 - la) / m.paso), x = Math.round((lo - m.lon0) / m.paso);
    return x >= 0 && y >= 0 && x < m.nx && y < m.ny ? y * m.nx + x : -1;
}
/** Valor de un nodo a una hora (índice), ya en su unidad. Canal 1 solo existe en el viento: la parte hacia el norte. */
export const valorEn = (v: Enteros, c: Capa, m: Malla, hora: number, nodo: number, canal = 0): number => v[(hora * c.canales + canal) * m.nx * m.ny + nodo]! * c.escala;
