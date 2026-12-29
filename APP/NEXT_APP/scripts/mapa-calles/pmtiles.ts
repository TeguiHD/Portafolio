/** Recorrer y escribir archivos PMTiles 3 (https://github.com/protomaps/PMTiles/blob/main/spec/v3/spec.md) sin cargarlos enteros en memoria. */
import { createHash } from "node:crypto";
import { closeSync, copyFileSync, createReadStream, createWriteStream, fsyncSync, openSync, readSync, renameSync, rmSync, statSync, writeSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { leerDirectorio } from "../../src/modules/mapa/servidor/teselas";

const lee = (fd: number, o: number, n: number) => { const b = Buffer.alloc(n); if (readSync(fd, b, 0, n, o) !== n) throw new Error("archivo cortado"); return b; };
export const primera = (z: number) => (4 ** z - 1) / 3;

/** Nivel, columna y fila de un número de tesela. */
export function lugarDe(id: number): [number, number, number] {
    let z = 0;
    while (primera(z + 1) <= id) z++;
    let t = id - primera(z), x = 0, y = 0;
    for (let s = 1; s < 2 ** z; s *= 2) {
        const rx = 1 & Math.floor(t / 2), ry = 1 & (t ^ rx);
        if (!ry) { if (rx) { x = s - 1 - x; y = s - 1 - y; } [x, y] = [y, x]; }
        x += s * rx; y += s * ry; t = Math.floor(t / 4);
    }
    return [z, x, y];
}

export interface Crudo { id: number; repite: number; o: number; n: number }
export class Archivo {
    private readonly fd: number;
    readonly min: number; readonly max: number;
    private readonly c: Buffer;
    constructor(readonly ruta: string) { this.fd = openSync(ruta, "r"); this.c = lee(this.fd, 0, 127); if (this.c.toString("latin1", 0, 7) !== "PMTiles") throw new Error(`${ruta} no es PMTiles`); this.min = this.c[100]!; this.max = this.c[101]!; }
    private n(o: number) { return Number(this.c.readBigUInt64LE(o)); }
    get meta(): Record<string, unknown> { return JSON.parse(gunzipSync(lee(this.fd, this.n(24), this.n(32))).toString("utf8")) as Record<string, unknown>; }
    /** Las entradas en orden, desde y hasta los niveles pedidos. */
    *entradas(desde: number, hasta: number): Generator<Crudo> {
        const a = primera(desde), b = primera(hasta + 1), dir = (o: number, n: number) => leerDirectorio(gunzipSync(lee(this.fd, o, n)));
        const baja = function* (this: Archivo, d: ReturnType<typeof dir>): Generator<Crudo> {
            for (let i = 0; i < d.length; i++) {
                const e = d[i]!;
                if (e.id >= b) return;
                if (!e.rep) { if (i + 1 < d.length && d[i + 1]!.id <= a) continue; yield* baja.call(this, dir(this.n(40) + e.o, e.n)); }
                else if (e.id + e.rep > a) yield { id: e.id, repite: e.rep, o: e.o, n: e.n };
            }
        };
        yield* baja.call(this, dir(this.n(8), this.n(16)));
    }
    datos(e: Crudo): Buffer { return lee(this.fd, this.n(56) + e.o, e.n); }
    cierra(): void { closeSync(this.fd); }
}

const varint = (l: number[], v: number) => { while (v > 127) { l.push((v % 128) | 128); v = Math.floor(v / 128); } l.push(v); };
/** Se escribe a un lado y al final se le pone la cabecera, que no se conoce hasta terminar. */
export class Escritura {
    private readonly fd: number; private readonly tmp: string; private largo = 0;
    private readonly e: Crudo[] = [];
    private readonly vistos = new Map<number, [number, number]>();
    teselas = 0; distintas = 0;
    constructor(private readonly ruta: string) { this.tmp = `${ruta}.datos`; this.fd = openSync(this.tmp, "w"); }
    /** Las teselas llegan en orden. Dos iguales se guardan una vez. */
    pone(id: number, repite: number, b: Buffer): void {
        const h = createHash("sha256").update(b).digest(), k = h.readUIntBE(0, 6) * 32 + (h[6]! & 31);
        let v = this.vistos.get(k);
        if (!v || v[1] !== b.length) { v = [this.largo, b.length]; writeSync(this.fd, b); this.largo += b.length; this.vistos.set(k, v); this.distintas++; }
        this.repite(id, repite, v);
    }
    private repite(id: number, repite: number, [o, n]: [number, number]): void {
        const u = this.e.at(-1);
        if (u && id < u.id + u.repite) throw new Error("teselas desordenadas");
        if (u && u.o === o && u.id + u.repite === id) u.repite += repite; else this.e.push({ id, repite, o, n });
        this.teselas += repite;
    }
    async cierra(meta: Record<string, unknown>, [min, max]: [number, number], caja: [number, number, number, number]): Promise<number> {
        fsyncSync(this.fd); closeSync(this.fd);
        const dir = (l: readonly Crudo[]) => { const v: number[] = []; varint(v, l.length); let a = 0; for (const e of l) { varint(v, e.id - a); a = e.id; } for (const e of l) varint(v, e.repite); for (const e of l) varint(v, e.n); l.forEach((e, i) => { const p = l[i - 1]; varint(v, p && e.o === p.o + p.n ? 0 : e.o + 1); }); return gzipSync(Uint8Array.from(v), { level: 9 }); };
        // La raíz tiene que caber en los primeros 16 KB: si no, se agrandan las hojas hasta que quepa.
        let raiz = dir(this.e), hojas: Buffer[] = [];
        for (let por = 4096; raiz.length > 16384 - 127; por = Math.ceil(por * 1.3)) {
            hojas = []; const r: Crudo[] = []; let o = 0;
            for (let i = 0; i < this.e.length; i += por) { const h = dir(this.e.slice(i, i + por)); hojas.push(h); r.push({ id: this.e[i]!.id, repite: 0, o, n: h.length }); o += h.length; }
            raiz = dir(r);
        }
        const m = gzipSync(JSON.stringify(meta), { level: 9 }), H = Buffer.concat(hojas), c = Buffer.alloc(127), u = (o: number, v: number) => c.writeBigUInt64LE(BigInt(v), o), g = (o: number, v: number) => c.writeInt32LE(Math.round(v * 1e7), o);
        c.write("PMTiles", 0, "latin1"); c[7] = 3;
        u(8, 127); u(16, raiz.length); u(24, 127 + raiz.length); u(32, m.length); u(40, 127 + raiz.length + m.length); u(48, H.length); u(56, 127 + raiz.length + m.length + H.length); u(64, this.largo);
        u(72, this.teselas); u(80, this.e.length); u(88, this.distintas);
        c[96] = 1; c[97] = 2; c[98] = 2; c[99] = 1; c[100] = min; c[101] = max;
        g(102, caja[0]); g(106, caja[1]); g(110, caja[2]); g(114, caja[3]); c[118] = min; g(119, (caja[0] + caja[2]) / 2); g(123, (caja[1] + caja[3]) / 2);
        const parte = `${this.ruta}.parte`, s = createWriteStream(parte);
        for (const b of [c, raiz, m, H]) s.write(b);
        await new Promise<void>((bien, mal) => { createReadStream(this.tmp, { highWaterMark: 1 << 20 }).on("error", mal).pipe(s).on("finish", bien).on("error", mal); });
        renameSync(parte, this.ruta); rmSync(this.tmp);
        return statSync(this.ruta).size;
    }
}
export { copyFileSync };
