/**
 * El tiempo del mundo para pintarlo en el mapa: por cada hora del GFS, una capa entera de cada cosa, y las ciudades con los extremos. Sale del mismo
 * archivo que contesta por un lugar (tiempo.ts), en una pasada, y queda listo para entregarse: la web no calcula nada.
 *
 * Es un pronóstico. Contra 5.033 aeropuertos, la temperatura se aparta 1,7 °C la mitad de las veces y hasta 5,2 en nueve de cada diez.
 */
import { capa } from "../capas";
import { km } from "../geo";
import type { Capa, Minuto } from "../tipos";
import { ANTES, esquinas, GRADO, NX, NY, PASOS, POR_PASO, POR_PUNTO, sacaLluvia, TRAMO, type Mundo } from "./tiempo";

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

export function armaCapa(m: Mundo, k: DeTiempo, hora: number): Uint8Array {
    const { nx, ny } = MALLAS[k], c = formaDe(k), cada = (NX / (nx - 1)), n = nx * ny, b = new Uint8Array(n * c.canales * c.octetos), v = new DataView(b.buffer), d = new DataView(m.datos.buffer, m.datos.byteOffset, m.datos.byteLength);
    if (!Number.isInteger(hora) || hora < 0 || hora >= HORAS) throw new RangeError("esa hora no está");
    for (let y = 0, i = 0; y < ny; y++) for (let x = 0; x < nx; x++, i++) {
        // La malla del GFS parte en el meridiano 0; la del mapa, en el 180.
        const o = (y * cada * NX + ((x * cada + NX / 2) % NX)) * POR_PUNTO + (hora + ANTES) * POR_PASO;
        if (k === "temperatura") v.setInt8(i, Math.round(d.getInt16(o) / 10 / c.escala));
        else if (k === "viento") { v.setInt8(i, d.getInt8(o + 2)); v.setInt8(n + i, d.getInt8(o + 3)); }
        else v.setInt16(i * 2, Math.round(sacaLluvia(d.getUint8(o + 4)) / c.escala), true);
    }
    return b;
}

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

const CUANTOS = 5, SEPARA_KM = 300;
export type Ciudad = readonly [n: string, pais: string, la: number, lo: number];
/** Las cinco ciudades de cada extremo, separadas entre sí: cinco pueblos del mismo desierto no dicen más que uno. */
export function extremosDe(m: Mundo, ciudades: readonly Ciudad[]): Pick<TiempoMundo, "lugares" | "extremos" | "ciudades"> {
    const d = new DataView(m.datos.buffer, m.datos.byteOffset, m.datos.byteLength), puntos = ciudades.map((c) => esquinas(c[2], c[3])), usados = new Map<number, number>();
    const lee = (i: number, hora: number, f: (o: number) => number) => puntos[i]!.reduce((s, [p, peso]) => s + peso * f(p * POR_PUNTO + (hora + ANTES) * POR_PASO), 0);
    const mide: Record<DeTiempo, (i: number, h: number) => number> = {
        temperatura: (i, h) => lee(i, h, (o) => d.getInt16(o)) / 10,
        viento: (i, h) => Math.hypot(lee(i, h, (o) => d.getInt8(o + 2)), lee(i, h, (o) => d.getInt8(o + 3))),
        lluvia: (i, h) => lee(i, h, (o) => sacaLluvia(d.getUint8(o + 4))),
    };
    const elige = (valores: number[], signo: 1 | -1, minimo = -Infinity): Extremo[] => {
        const orden = valores.map((_, i) => i).sort((a, b) => signo * (valores[b]! - valores[a]!)), van: number[] = [];
        for (const i of orden) {
            if (van.length === CUANTOS || valores[i]! < minimo) break;
            if (van.every((j) => km(ciudades[i]![2], ciudades[i]![3], ciudades[j]![2], ciudades[j]![3]) >= SEPARA_KM)) van.push(i);
        }
        return van.map((i) => { if (!usados.has(i)) usados.set(i, usados.size); return [usados.get(i)!, Math.round(valores[i]! * 10) / 10] as const; });
    };
    const extremos: TiempoMundo["extremos"] = { temperatura: [], frio: [], viento: [], lluvia: [] };
    for (let h = 0; h < HORAS; h++) {
        const de = (k: DeTiempo) => ciudades.map((_, i) => mide[k](i, h)), t = de("temperatura");
        extremos.temperatura.push(elige(t, 1)); extremos.frio.push(elige(t, -1)); extremos.viento.push(elige(de("viento"), 1)); extremos.lluvia.push(elige(de("lluvia"), 1, 1));
    }
    return { ciudades: ciudades.length, extremos, lugares: [...usados.keys()].map((i) => { const [n, pais, la, lo] = ciudades[i]!; return [pais ? `${n}, ${pais}` : n, la, lo] as const; }) };
}

export const resumenDe = (m: Mundo, ciudades: readonly Ciudad[]): TiempoMundo => ({
    v: versionDe(m.corrida), corrida: m.corrida / 60_000, horas: Array.from({ length: HORAS }, (_, h) => (m.corrida + h * TRAMO) / 60_000), ...extremosDe(m, ciudades),
});

const esNumero = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
/** Lo escribió otro programa: si no tiene la forma esperada, no hay dato. */
export function leeResumen(texto: string): TiempoMundo {
    const t = JSON.parse(texto) as TiempoMundo, falla = () => new Error("tiempo.json: forma inesperada");
    if (typeof t !== "object" || !t || !/^20\d{8}$/.test(t.v) || !esNumero(t.corrida) || !esNumero(t.ciudades) || !Array.isArray(t.horas) || t.horas.length !== HORAS || !t.horas.every((h, i) => h === t.corrida + (i * TRAMO) / 60_000)) throw falla();
    if (!Array.isArray(t.lugares) || !t.lugares.every((l) => typeof l[0] === "string" && esNumero(l[1]) && esNumero(l[2]))) throw falla();
    for (const k of [...DE_TIEMPO, "frio"] as const) if (t.extremos?.[k]?.length !== HORAS || !t.extremos[k].every((l) => Array.isArray(l) && l.every(([i, x]) => !!t.lugares[i] && esNumero(x)))) throw falla();
    return t;
}
