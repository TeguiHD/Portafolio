/**
 * Lector mínimo de PMTiles 3 (https://github.com/protomaps/PMTiles/blob/main/spec/v3/spec.md): un archivo con todas las teselas del fondo.
 * El archivo es propio y se comprueba al instalarlo, pero igual nada de lo que dice se usa sin tope.
 */
import { open, type FileHandle } from "node:fs/promises";
import { gunzipSync } from "node:zlib";

export class ErrorTeselas extends Error { constructor(m: string) { super(`PMTiles: ${m}`); this.name = "ErrorTeselas"; } }
const falla = (m: string): never => { throw new ErrorTeselas(m); };

interface Entrada { id: number; o: number; n: number; rep: number }
const MAX_DIRECTORIO = 4_000_000, MAX_ENTRADAS = 200_000, MAX_TESELA = 2_000_000, MAX_GUARDADOS = 64;

/** Número de la tesela a lo largo de la curva de Hilbert, contando todos los niveles anteriores. */
export function idTesela(z: number, x: number, y: number): number {
    let a = (4 ** z - 1) / 3;
    for (let s = 2 ** (z - 1); s >= 1; s /= 2) {
        const rx = x & s ? 1 : 0, ry = y & s ? 1 : 0; a += s * s * ((3 * rx) ^ ry);
        if (!ry) { if (rx) { x = s - 1 - (x & (s - 1)); y = s - 1 - (y & (s - 1)); } [x, y] = [y, x]; }
    }
    return a;
}

/** Un directorio ya descomprimido. Los enteros vienen de largo variable: se cortan en 8 octetos y sin pasar de 2^53. */
export function leerDirectorio(b: Uint8Array): Entrada[] {
    let p = 0;
    const entero = () => { let v = 0, m = 1; for (let i = 0; i < 8; i++) { if (p >= b.length) falla("directorio cortado"); const x = b[p++]!; v += (x & 127) * m; if (x < 128) return Number.isSafeInteger(v) ? v : falla("entero imposible"); m *= 128; } return falla("entero sin fin"); };
    const n = entero();
    // Cada entrada ocupa al menos cuatro octetos: un número mayor es mentira.
    if (n < 1 || n > MAX_ENTRADAS || n * 4 > b.length - p) falla(`directorio de ${n} entradas`);
    const e: Entrada[] = Array.from({ length: n }, () => ({ id: 0, o: 0, n: 0, rep: 0 })); let id = 0;
    e.forEach((x, i) => { const d = entero(); if (i && !d) falla("entradas repetidas"); id += d; x.id = Number.isSafeInteger(id) ? id : falla("entero imposible"); });
    for (const x of e) x.rep = entero();
    for (const x of e) x.n = entero() || falla("entrada vacía");
    e.forEach((x, i) => { const v = entero(); x.o = v ? v - 1 : i ? e[i - 1]!.o + e[i - 1]!.n : falla("primera entrada sin lugar"); });
    if (p !== b.length) falla("sobran datos en el directorio");
    return e;
}

export type Forma = "vector" | "png";
/** Cómo va cada tesela por dentro, según la norma: compresión (1 ninguna, 2 gzip) y tipo (1 vectorial, 2 PNG). */
const FORMAS: Record<Forma, [number, number]> = { vector: [2, 1], png: [1, 2] };

export class Teselas {
    private dirs = new Map<number, Entrada[]>();
    private f: FileHandle; private largo: number; private raiz: Entrada[];
    readonly min: number; readonly max: number;
    private hojas: [number, number]; private datos: [number, number];
    private constructor(f: FileHandle, largo: number, c: Buffer, raiz: Entrada[]) {
        this.f = f; this.largo = largo; this.raiz = raiz; this.min = c[100]!; this.max = c[101]!;
        const par = (o: number): [number, number] => [Number(c.readBigUInt64LE(o)), Number(c.readBigUInt64LE(o + 8))];
        this.hojas = par(40); this.datos = par(56);
    }
    static async abrir(ruta: string, forma: Forma = "vector"): Promise<Teselas> {
        const f = await open(ruta, "r");
        try {
            const { size } = await f.stat(), c = Buffer.alloc(127);
            if (size < 127 || (await f.read(c, 0, 127, 0)).bytesRead !== 127 || c.toString("latin1", 0, 7) !== "PMTiles" || c[7] !== 3) falla("no es PMTiles 3");
            const [compresion, tipo] = FORMAS[forma];
            if (c[97] !== 2 || c[98] !== compresion || c[99] !== tipo) falla(`se esperaban teselas en ${forma}`);
            if (c[101]! > 16 || c[100]! > c[101]!) falla("niveles");
            const o = Number(c.readBigUInt64LE(8)), n = Number(c.readBigUInt64LE(16));
            return new Teselas(f, size, c, leerDirectorio(abrirGzip(await trozo(f, size, o, n, MAX_DIRECTORIO))));
        } catch (e) { await f.close(); throw e; }
    }
    cerrar() { return this.f.close(); }

    /** La tesela tal como está guardada (gzip o PNG), o null si ahí no hay nada. Fuera de los niveles o de la cuadrícula, undefined. */
    async tesela(z: number, x: number, y: number): Promise<Buffer | null | undefined> {
        if (![z, x, y].every(Number.isSafeInteger) || z < this.min || z > this.max || x < 0 || y < 0 || x >= 2 ** z || y >= 2 ** z) return undefined;
        const id = idTesela(z, x, y); let d = this.raiz;
        for (let nivel = 0; nivel < 4; nivel++) {
            let a = 0, b = d.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (d[m]!.id <= id) a = m; else b = m - 1; }
            const e = d[a]!; if (e.id > id) return null;
            if (e.rep) return id < e.id + e.rep ? trozo(this.f, this.largo, this.datos[0] + e.o, e.n, MAX_TESELA, this.datos) : null;
            d = await this.directorio(e);
        }
        return falla("demasiados niveles de directorio");
    }
    private async directorio(e: Entrada): Promise<Entrada[]> {
        const ya = this.dirs.get(e.o); if (ya) return ya;
        const d = leerDirectorio(abrirGzip(await trozo(this.f, this.largo, this.hojas[0] + e.o, e.n, MAX_DIRECTORIO, this.hojas)));
        if (this.dirs.size >= MAX_GUARDADOS) this.dirs.delete(this.dirs.keys().next().value!);
        this.dirs.set(e.o, d); return d;
    }
}

const abrirGzip = (b: Buffer) => { try { return gunzipSync(b, { maxOutputLength: MAX_DIRECTORIO }); } catch { return falla("directorio ilegible"); } };
async function trozo(f: FileHandle, largo: number, o: number, n: number, tope: number, zona: [number, number] = [0, largo]): Promise<Buffer> {
    if (!Number.isSafeInteger(o + n) || n < 1 || n > tope || o < zona[0] || o + n > zona[0] + zona[1] || o + n > largo) falla("trozo fuera del archivo");
    const b = Buffer.alloc(n); if ((await f.read(b, 0, n, o)).bytesRead !== n) falla("archivo cortado");
    return b;
}
