/**
 * Lector de la bitácora diaria de Chile: una tabla de comunas por días, un archivo .gz por indicador y año. Sin dependencias.
 *
 * Archivo ya abierto: «BIT1» · largo de la cabecera (4 octetos, menor primero) · cabecera JSON (UTF-8, rellena con espacios hasta múltiplo de 4) · códigos.
 * Hay un código por celda, por comuna: todos los días de la primera, luego los de la segunda. Código 0 = sin dato, nunca «cero milímetros».
 * Cualquier otro código menos uno es, en zigzag (0, −1, 1, −2, 2…), la diferencia con el dato anterior de esa comuna (el primero, contra 0).
 * Los códigos de 2 o 4 octetos van separados: primero todos los octetos bajos, después los altos. Así baja casi un tercio menos.
 */
export type Tipo = "u8" | "u16" | "u32";
export type Clave = "lluvia" | "maxima" | "minima" | "viento" | "focos" | "sismos" | "magnitud" | "sinluz" | "horasluz" | "mp25";
export type Resumen = "suma" | "promedio" | "mayor";
export interface Cabecera {
    v: 1; k: Clave; nombre: string; unidad: string;
    /** Valor real = entero × escala + desde. */
    tipo: Tipo; escala: number; desde: number;
    /** Entero que significa «sin dato» una vez abierto el archivo. */
    ausente: number;
    /** Primer día (AAAA-MM-DD) y cantidad de días. */
    primero: string; dias: number;
    /** Códigos de comuna, en el orden de las filas. */
    comunas: number[];
    /** Qué es «el día»: «chile» va de medianoche a medianoche; «lluvia», de 8 a 8 de la mañana (12 a 12 UTC); «utc», de 21 a 21 horas (20 en invierno). Así los cuenta cada fuente. */
    dia: "chile" | "lluvia" | "utc";
    /** Último día con datos, y desde cuál todavía puede cambiar. */
    hasta: string; provisorio: string;
    fuente: string; licencia: string;
}
export interface Tabla extends Cabecera { /** El primer día, contado desde 1970. */ p: number; fila: Map<number, number>; x: Uint8Array | Uint16Array | Uint32Array }

/** El índice: qué indicadores hay, cómo se resumen y en qué archivos están. */
export interface Trozo { archivo: string; primero: string; dias: number; hasta: string; octetos: number; v: string }
export interface Ficha {
    nombre: string; unidad: string; resumen: Resumen; dia: Cabecera["dia"];
    /** Cuánto tiene que cambiar para decir «más» o «menos», medido contra otra fuente, y en tramos de cuántos días. Null: aún no se mide. */
    umbral: { absoluto: number; relativo: number; dias: number } | null;
    primero: string; hasta: string; provisorio: string; fuente: string; enlace: string; nota: string;
    /** Comunas cuya cifra es una estimación y no una medición propia. */
    estimadas: number[];
    /** Comunas que la fuente no mira: su hueco no es un cero ni un atraso. */
    sinCobertura?: number[]; trozos: Trozo[];
}
export interface Indice { v: 1; comunas: { codigo: number; nombre: string; region: number }[]; indicadores: Partial<Record<Clave, Ficha>> }

const OCTETOS: Record<Tipo, number> = { u8: 1, u16: 2, u32: 4 };
export function abrir(b: Uint8Array): Tabla {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
    if (b.byteLength < 8 || v.getUint32(0, false) !== 0x42495431) throw new Error("bitácora: no es un archivo BIT1");
    const n = v.getUint32(4, true);
    if (8 + n > b.byteLength) throw new Error("bitácora: cabecera cortada");
    const c = JSON.parse(new TextDecoder().decode(b.subarray(8, 8 + n))) as Cabecera, cant = c.comunas.length * c.dias, oct = OCTETOS[c.tipo], p = Date.parse(`${c.primero}T00:00:00Z`) / 86_400_000;
    if (c.v !== 1 || !oct || !Number.isInteger(p) || 8 + n + cant * oct !== b.byteLength) throw new Error("bitácora: el tamaño no calza con la cabecera");
    const x = oct === 1 ? new Uint8Array(cant) : oct === 2 ? new Uint16Array(cant) : new Uint32Array(cant), o = b.subarray(8 + n);
    for (let f = 0, i = 0; f < c.comunas.length; f++) for (let d = 0, a = 0; d < c.dias; d++, i++) {
        let e = o[i]!;
        for (let k = 1, peso = 256; k < oct; k++, peso *= 256) e += o[i + k * cant]! * peso;
        if (e === 0) { x[i] = c.ausente; continue; }
        e--; a += e % 2 ? -(e + 1) / 2 : e / 2; x[i] = a;
    }
    return { ...c, p, fila: new Map(c.comunas.map((k, i) => [k, i])), x };
}
/** Quita la basura binaria (0,1 × 3 = 0,30000000000000004). */
const limpio = (n: number) => Math.round(n * 1e4) / 1e4;

/** Valor por comuna y día contado desde 1970, sobre los trozos que se hayan bajado. Null es «no se sabe». */
export const lector = (tablas: readonly Tabla[]) => (comuna: number, dia: number): number | null => {
    for (const t of tablas) {
        const d = dia - t.p, f = d >= 0 && d < t.dias ? t.fila.get(comuna) : undefined;
        if (f === undefined) continue;
        const e = t.x[f * t.dias + d]!;
        return e === t.ausente ? null : limpio(e * t.escala + t.desde);
    }
    return null;
};
