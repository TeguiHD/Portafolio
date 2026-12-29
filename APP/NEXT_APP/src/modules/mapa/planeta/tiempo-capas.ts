/**
 * La forma del tiempo del mundo, igual para quien lo arma (tiempo-arma.ts), el servidor y el navegador. Aquí no entra nada que solo exista en el servidor.
 *
 * Es un pronóstico. Contra 5.033 aeropuertos, la temperatura se aparta 1,7 °C la mitad de las veces y hasta 5,2 en nueve de cada diez.
 */
import { capa } from "../capas";
import type { Capa, Minuto } from "../tipos";

/** Cada 3 horas, desde 6 tramos antes de la corrida, en puntos separados por medio grado. */
export const TRAMO = 3 * 3_600_000, ANTES = 6, PASOS = 35, NX = 720, NY = 361, GRADO = 0.5;

export const DE_TIEMPO = ["temperatura", "viento", "lluvia"] as const;
export type DeTiempo = (typeof DE_TIEMPO)[number];
export interface MallaMundo { lat0: 90; lon0: -180; paso: number; nx: number; ny: number }
/** De −180 a 180 con las dos orillas: la primera columna y la última son la misma, y así no queda una línea en medio del Pacífico. */
const malla = (cada: number): MallaMundo => ({ lat0: 90, lon0: -180, paso: GRADO * cada, nx: NX / cada + 1, ny: (NY - 1) / cada + 1 });
/** El viento va cada un grado: a medio grado pesaba 290 KB por hora, y las hebras no lo aprovechan. */
export const MALLAS: Record<DeTiempo, MallaMundo> = { temperatura: malla(1), viento: malla(2), lluvia: malla(1) };
/** En Chile la temperatura va cada medio grado; aquí, cada tres cuartos, para que quepa un invierno antártico de 90 bajo cero. */
export const formaDe = (k: DeTiempo): Capa => (k === "temperatura" ? { ...capa(k), escala: 0.75 } : capa(k));

export const RESUMEN = "tiempo.json";
/** Desde la hora de la corrida: lo de antes solo sirve para completar el día de un lugar. */
export const HORAS = PASOS - ANTES;

/** Una ciudad entre los extremos: su número en `lugares` y cuánto. */
export type Extremo = readonly [lugar: number, valor: number];
export interface TiempoMundo {
    /** La corrida, como la nombra la NOAA: AAAAMMDDHH. Va en la dirección de cada capa: lo que hay en ella no cambia nunca. */
    v: string; corrida: Minuto; horas: Minuto[];
    lugares: (readonly [n: string, la: number, lo: number])[];
    /** Por cada hora, de más a menos; en `frio`, de menos a más. */
    extremos: Record<DeTiempo | "frio", Extremo[][]>;
    /** Entre cuántas ciudades se buscó. */
    ciudades: number;
}
export const versionDe = (corrida: number) => new Date(corrida).toISOString().slice(0, 13).replace(/\D/g, "");
export const archivoCapa = (k: DeTiempo, hora: number) => `${k}-${hora}.gz`;
/** Lo único que puede venir en una dirección. */
export function capaPosible(v: string, archivo: string): boolean {
    const m = /^(temperatura|viento|lluvia)-(0|[1-9]\d?)\.gz$/.exec(archivo); return /^20\d{8}$/.test(v) && !!m && Number(m[2]) < HORAS;
}

const esNumero = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
/** Lo escribió otro programa: si no tiene la forma esperada, no hay dato. */
export function leeResumen(texto: string): TiempoMundo {
    const t = JSON.parse(texto) as TiempoMundo, falla = () => new Error("tiempo.json: forma inesperada");
    if (typeof t !== "object" || !t || !/^20\d{8}$/.test(t.v) || !esNumero(t.corrida) || !esNumero(t.ciudades) || !Array.isArray(t.horas) || t.horas.length !== HORAS || !t.horas.every((h, i) => h === t.corrida + (i * TRAMO) / 60_000)) throw falla();
    if (!Array.isArray(t.lugares) || !t.lugares.every((l) => typeof l[0] === "string" && esNumero(l[1]) && esNumero(l[2]))) throw falla();
    for (const k of [...DE_TIEMPO, "frio"] as const) if (t.extremos?.[k]?.length !== HORAS || !t.extremos[k].every((l) => Array.isArray(l) && l.every(([i, x]) => !!t.lugares[i] && esNumero(x)))) throw falla();
    return t;
}
