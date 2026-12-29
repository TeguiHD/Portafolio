/**
 * El tiempo del mundo para pintarlo en el mapa: por cada hora del GFS, una capa entera de cada cosa, y las ciudades con los extremos. Sale del mismo
 * archivo que contesta por un lugar (tiempo.ts), en una pasada, y queda listo para entregarse: la web no calcula nada.
 */
import { km } from "../geo";
import { esquinas, POR_PASO, POR_PUNTO, sacaLluvia, type Mundo } from "./tiempo";
import { ANTES, formaDe, HORAS, MALLAS, NX, TRAMO, versionDe, type DeTiempo, type Extremo, type TiempoMundo } from "./tiempo-capas";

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
