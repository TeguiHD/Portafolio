/**
 * Lector mínimo de las fotos de Sentinel-2 que publica AWS: TIFF en bloques cuadrados, comprimidos con DEFLATE y restados del píxel vecino.
 * No es un lector general: si el archivo no es exactamente así, falla y lo dice. Nada de lo que declara se usa sin tope.
 */
import { promisify } from "node:util";
import { constants, inflate } from "node:zlib";
import { suelta } from "@/modules/mapa/servidor/red";

const abre = promisify(inflate) as (b: Uint8Array, o: { maxOutputLength: number; chunkSize: number; finishFlush?: number }) => Promise<Uint8Array>;
export class ErrorFoto extends Error {}
const falla = (m: string): never => { throw new ErrorFoto(m); };

/** Los octetos `desde` a `desde + n` (sin incluirlo). Quien los entrega pone el plazo, el tope y los destinos permitidos. */
export type Tramo = (url: string, desde: number, n: number) => Promise<Uint8Array>;
/** Lo que se espera de un archivo: su lado en píxeles, el de sus bloques, cuántos canales trae y cuántos octetos ocupa cada número. */
export interface Forma { lado: number; bloque: number; canales: number; octetos: 1 | 2 }
/** La foto en color, 10 m por píxel; y la clasificación de cada píxel (nube, sombra, nieve…), 20 m por píxel. */
export const COLOR: Forma = { lado: 10_980, bloque: 1024, canales: 3, octetos: 1 }, CLASES: Forma = { lado: 5490, bloque: 512, canales: 1, octetos: 1 };
/** Lo que hay en el aire, 60 m por píxel: el espesor de polvo y humo que calcula la Agencia, y la banda azul que más los nota. */
export const AIRE: Forma = { lado: 1830, bloque: 256, canales: 1, octetos: 2 };
export interface Hoja extends Forma { desde: Uint32Array; pesa: Uint32Array }
/** Un cuadrado de la foto, desde su esquina de arriba a la izquierda. */
export interface Ventana { x: number; y: number; lado: number }

/** Las tablas del primer nivel, que es el único que se lee, terminan antes del octeto 1.300. */
export const CABECERA = 2048;
const TAMANO: Record<number, number> = { 3: 2, 4: 4 };

/** Dónde está y cuánto pesa cada bloque, según el primer nivel del archivo. */
export function hojaDe(b: Uint8Array, forma: Forma): Hoja {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength), { lado, bloque, canales, octetos } = forma;
    if (b.length < 16 || v.getUint16(0, true) !== 0x4949 || v.getUint16(2, true) !== 42) falla("no es el TIFF que se espera");
    const p = v.getUint32(4, true); if (p + 2 > b.length) falla("cabecera cortada");
    const cuantas = v.getUint16(p, true); if (cuantas < 1 || cuantas > 64 || p + 2 + cuantas * 12 > b.length) falla("cabecera cortada");
    const lista = (etiqueta: number): Uint32Array => {
        for (let i = 0; i < cuantas; i++) {
            const o = p + 2 + i * 12; if (v.getUint16(o, true) !== etiqueta) continue;
            const tam = TAMANO[v.getUint16(o + 2, true)] ?? falla("etiqueta de otro tipo"), n = v.getUint32(o + 4, true); if (n < 1 || n > 1000) falla("cuenta imposible");
            const a = n * tam <= 4 ? o + 8 : v.getUint32(o + 8, true); if (a + n * tam > b.length) falla("cabecera cortada");
            const l = new Uint32Array(n); for (let k = 0; k < n; k++) l[k] = tam === 2 ? v.getUint16(a + 2 * k, true) : v.getUint32(a + 4 * k, true); return l;
        }
        return new Uint32Array();
    };
    const uno = (e: number) => lista(e)[0], total = Math.ceil(lado / bloque) ** 2, bits = lista(258);
    if (uno(256) !== lado || uno(257) !== lado || uno(322) !== bloque || uno(323) !== bloque || uno(259) !== 8 || uno(317) !== 2 || (uno(284) ?? 1) !== 1 || uno(277) !== canales || bits.length !== canales || bits.some((x) => x !== octetos * 8)) falla("el archivo cambió de formato");
    const desde = lista(324), pesa = lista(325); if (desde.length !== total || pesa.length !== total) falla("faltan bloques");
    // Comprimido, un bloque no puede pesar bastante más que sin comprimir.
    if (pesa.some((x) => x > bloque * bloque * canales * octetos * 1.05)) falla("bloque demasiado grande");
    return { ...forma, desde, pesa };
}

/**
 * Los píxeles de una ventana, fila por fila. Un bloque se abre desde arriba, así que se pide solo hasta la última fila que se usa, con un margen; si no
 * alcanzó, se pide el resto. Los bloques de color van de a uno: comprimidos pesan hasta 3 MB y abiertos, 3 MB más.
 */
export async function recorta(tramo: Tramo, url: string, h: Hoja, w: Ventana): Promise<Uint8Array> {
    const { bloque: B, canales: c } = h, porFila = Math.ceil(h.lado / B), fila = B * c * h.octetos, abierto = B * fila;
    if (![w.x, w.y, w.lado].every(Number.isInteger) || w.x < 0 || w.y < 0 || w.lado < 1 || w.lado > B || w.x + w.lado > h.lado || w.y + w.lado > h.lado) falla("ventana fuera de la foto");
    const Numeros = h.octetos === 2 ? Uint16Array : Uint8Array, sale = new Numeros(w.lado * w.lado * c);
    const trae = async (bx: number, by: number) => {
        const k = by * porFila + bx, desde = h.desde[k]!, n = h.pesa[k]!; if (!n) return; // Un bloque que no existe es negro: ahí el satélite no pasó.
        const x0 = Math.max(w.x, bx * B), x1 = Math.min(w.x + w.lado, (bx + 1) * B), y0 = Math.max(w.y, by * B), y1 = Math.min(w.y + w.lado, (by + 1) * B), hasta = (x1 - bx * B) * c, filas = y1 - by * B;
        const pide = async (d: number, m: number) => { const b = await tramo(url, desde + d, m); if (b.length !== m) falla("bloque cortado"); return b; };
        // El búfer de salida ya viene del tamaño justo: uno, y no cientos de pedazos que después hay que juntar.
        const saca = (b: Uint8Array) => abre(b, { maxOutputLength: abierto, chunkSize: abierto + 1, ...(b.length < n && { finishFlush: constants.Z_SYNC_FLUSH }) }).catch(() => falla("bloque ilegible"));
        const cierra = (x: Uint8Array) => { if (x.buffer.byteLength === abierto + 1) suelta(new Uint8Array(x.buffer)); };
        let b = await pide(0, Math.min(n, Math.ceil(n * ((filas / B) * 1.15 + 0.03)))), d = await saca(b);
        if (b.length < n && d.length < filas * fila) { const resto = await pide(b.length, n - b.length), todo = Buffer.concat([b, resto]); suelta(b); suelta(resto); cierra(d); b = todo; d = await saca(b); }
        if (b.length < n ? d.length < filas * fila : d.length !== abierto) falla("bloque de otro tamaño");
        suelta(b); const v = new Numeros(d.buffer as ArrayBuffer, d.byteOffset, filas * B * c);
        for (let y = y0; y < y1; y++) {
            const o = (y - by * B) * B * c; for (let i = o + c; i < o + hasta; i++) v[i] = v[i]! + v[i - c]!;
            sale.set(v.subarray(o + (x0 - bx * B) * c, o + hasta), ((y - w.y) * w.lado + x0 - w.x) * c);
        }
        cierra(d);
    };
    const van: Promise<void>[] = [];
    for (let by = Math.floor(w.y / B); by * B < w.y + w.lado; by++) for (let bx = Math.floor(w.x / B); bx * B < w.x + w.lado; bx++) { const t = trae(bx, by); if (c > 1) await t; else van.push(t); }
    await Promise.all(van); return new Uint8Array(sale.buffer);
}
