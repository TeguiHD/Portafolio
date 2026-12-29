/**
 * Lo que el recolector deja escrito y la web sirve: un índice chico (`focos.json`) y un paquete por versión (`focos-<v>.bin`) con todos los
 * cuadros ya comprimidos, uno detrás de otro. Así la web no calcula nada: busca un cuadro y entrega sus octetos.
 */
import { gunzipSync, gzipSync } from "node:zlib";
import type { Minuto } from "../tipos";
import { NIVELES, SATELITES } from "./cuadros";
import type { Resumen } from "./resumir";

/** Una zona con muchos focos, para la lista. */
export interface Zona { la: number; lo: number; /** «a 45 km de Ciudad, País». */ d: string; /** Focos, potencia mayor (MW) y hora del más nuevo. */ n: number; p: number; u: Minuto }
export interface Indice {
    v: string; previa: string | null; hecho: Minuto;
    /** Hora del foco más nuevo y cuántas horas hacia atrás cubre de verdad. */
    hasta: Minuto; horas: number;
    /** Focos contados, y los que se apartaron: de confianza baja y de fuentes de calor conocidas. */
    total: number; bajas: number; fijas: number;
    fuente: string; respaldo: boolean;
    /** Por qué no es la fuente principal; vacío si lo es. */
    porque: string;
    /** Satélites que no se pudieron leer en esta vuelta. */
    faltan: string[];
    /** Pasadas de la NOAA que quedaron sin leer: con ellas habría más focos. */
    pendientes: number;
    zonas: Zona[];
}

export const VERSION = /^[0-9a-z]{6,9}$/;
export const archivoDe = (v: string) => `focos-${v}.bin`;
export const INDICE = "focos.json";

export function empaca(r: Resumen): Uint8Array {
    const lista: Record<string, [number, number]> = {};
    const partes: Uint8Array[] = [];
    let p = 0;
    r.niveles.forEach((cuadros, nivel) => {
        for (const [k, o] of cuadros) {
            const b = gzipSync(JSON.stringify(o), { level: 9 });
            lista[`${nivel}-${k}`] = [p, b.length];
            partes.push(b);
            p += b.length;
        }
    });
    const cabeza = gzipSync(JSON.stringify(lista), { level: 9 });
    const largo = Buffer.alloc(4);
    largo.writeUInt32LE(cabeza.length);
    return Buffer.concat([largo, cabeza, ...partes]);
}

/** El paquete abierto: dado «nivel-fila-columna», sus octetos comprimidos, o null si ahí no hay focos. */
export type Paquete = (cuadro: string) => Uint8Array | null;
export function desempaca(b: Uint8Array): Paquete {
    const buf = Buffer.from(b.buffer, b.byteOffset, b.byteLength);
    const inicio = buf.length >= 4 ? 4 + buf.readUInt32LE(0) : Infinity;
    if (inicio > buf.length) throw new Error("paquete de focos cortado");
    const lista = new Map(Object.entries(JSON.parse(gunzipSync(buf.subarray(4, inicio), { maxOutputLength: 4_000_000 }).toString()) as Record<string, [number, number]>));
    for (const [d, n] of lista.values()) if (!(d >= 0 && n > 0 && inicio + d + n <= buf.length)) throw new Error("paquete de focos cortado");
    return (cuadro) => {
        const x = lista.get(cuadro);
        return x ? buf.subarray(inicio + x[0], inicio + x[0] + x[1]) : null;
    };
}

/** ¿Es un cuadro que puede existir? Lo que llega en la dirección no toca el disco ni la memoria si no calza. */
export function cuadroPosible(s: string): boolean {
    const m = /^([0-3])-(\d{1,3})-(\d{1,3})$/.exec(s);
    if (!m) return false;
    const lado = NIVELES[Number(m[1])]!.lado;
    return Number(m[2]) < Math.max(1, 180 / lado) && Number(m[3]) < 360 / lado;
}

const entero = (x: unknown): x is number => typeof x === "number" && Number.isInteger(x) && x >= 0;
const corto = (x: unknown): x is string => typeof x === "string" && x.length <= 200;
/** Revisa el índice antes de usarlo. Es un archivo propio, pero lo escribe otro programa y puede ser de otra versión. */
export function leeIndice(t: string): Indice {
    const x = JSON.parse(t) as Partial<Indice>;
    const bien =
        corto(x.v) && VERSION.test(x.v) && (x.previa === null || (corto(x.previa) && VERSION.test(x.previa))) &&
        [x.hecho, x.hasta, x.horas, x.total, x.bajas, x.fijas, x.pendientes].every(entero) && corto(x.fuente) && corto(x.porque) && typeof x.respaldo === "boolean" &&
        Array.isArray(x.faltan) && x.faltan.every((s) => (SATELITES as readonly string[]).includes(s)) && Array.isArray(x.zonas) && x.zonas.length <= 100 &&
        x.zonas.every((z) => z && corto(z.d) && Math.abs(z.la) <= 90 && Math.abs(z.lo) <= 180 && [z.n, z.p, z.u].every(entero));
    if (!bien) throw new Error("índice de focos ilegible");
    return x as Indice;
}
