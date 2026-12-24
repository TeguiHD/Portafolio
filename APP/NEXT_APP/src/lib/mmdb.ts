import { closeSync, fstatSync, openSync, readSync } from "node:fs";

/**
 * Lector mínimo del formato MaxMind DB (https://maxmind.github.io/MaxMind-DB/). Las bibliotecas que hay cargan el archivo entero: la
 * base de ciudades pesa 125 MB y el servidor tiene 1,4 GB. Aquí se leen del disco solo los bloques que pide cada consulta (unas 30 lecturas
 * de 4 KB, casi siempre desde la caché del sistema) y se guardan los últimos.
 */
type Valor = string | number | bigint | boolean | Buffer | Valor[] | { [k: string]: Valor };
const BLOQUE = 4096, MAX_BLOQUES = 96, MARCA = Buffer.from("\xab\xcd\xefMaxMind.com", "latin1");

export class BaseIp {
    private readonly bloques = new Map<number, Buffer>();
    private readonly fd: number;
    private readonly largo: number;
    private readonly nodos: number;
    private readonly bits: number;
    private readonly v6: boolean;
    private readonly datos: number;
    /** Dónde parten las IPv4 dentro de un árbol IPv6 (96 ceros después de la raíz). */
    private readonly raiz4: number;
    readonly hecha: Date;

    constructor(ruta: string) {
        this.fd = openSync(ruta, "r");
        try {
            this.largo = fstatSync(this.fd).size;
            const n = Math.min(this.largo, 128 * 1024), cola = Buffer.alloc(n);
            readSync(this.fd, cola, 0, n, this.largo - n);
            const i = cola.lastIndexOf(MARCA);
            if (i < 0) throw new Error("no es una base MaxMind");
            const desde = this.largo - n + i + MARCA.length, m = this.valor(desde, desde).v as Record<string, number>;
            this.nodos = Number(m.node_count); this.bits = Number(m.record_size); this.v6 = Number(m.ip_version) === 6;
            if (![24, 28, 32].includes(this.bits) || !(this.nodos > 0)) throw new Error("formato desconocido");
            this.datos = (this.nodos * this.bits) / 4 + 16;
            this.hecha = new Date(Number(m.build_epoch) * 1000);
            let r = 0;
            if (this.v6) for (let b = 0; b < 96 && r < this.nodos; b++) r = this.rama(r, 0);
            this.raiz4 = r;
        } catch (e) { closeSync(this.fd); throw e; }
    }
    cerrar() { closeSync(this.fd); this.bloques.clear(); }

    /** Lo que la base sabe de una IP, o null. */
    buscar(ip: string): Record<string, Valor> | null {
        const b = bytesDeIp(ip);
        if (!b || (b.length === 16 && !this.v6)) return null;
        let n = b.length === 4 ? this.raiz4 : 0;
        for (let i = 0; i < b.length * 8 && n < this.nodos; i++) n = this.rama(n, (b[i >> 3]! >> (7 - (i & 7))) & 1);
        if (n <= this.nodos) return null; // igual a `nodos`: no está
        return this.valor(this.datos + n - this.nodos - 16, this.datos).v as Record<string, Valor>;
    }

    private leer(desde: number, n: number): Buffer {
        if (desde < 0 || desde + n > this.largo) throw new Error("fuera de la base");
        const a = Math.floor(desde / BLOQUE), z = Math.floor((desde + n - 1) / BLOQUE);
        if (a === z) { const o = desde - a * BLOQUE; return this.bloque(a).subarray(o, o + n); }
        const junto = Buffer.concat(Array.from({ length: z - a + 1 }, (_, i) => this.bloque(a + i))), o = desde - a * BLOQUE;
        return junto.subarray(o, o + n);
    }
    private bloque(i: number): Buffer {
        let b = this.bloques.get(i);
        if (b) { this.bloques.delete(i); this.bloques.set(i, b); return b; }
        b = Buffer.alloc(Math.min(BLOQUE, this.largo - i * BLOQUE));
        readSync(this.fd, b, 0, b.length, i * BLOQUE);
        this.bloques.set(i, b);
        if (this.bloques.size > MAX_BLOQUES) this.bloques.delete(this.bloques.keys().next().value!);
        return b;
    }
    /** El hijo izquierdo (0) o derecho (1) de un nodo. */
    private rama(nodo: number, lado: number): number {
        const t = this.bits / 4, b = this.leer(nodo * t, t);
        if (this.bits === 24) return b.readUIntBE(lado * 3, 3);
        if (this.bits === 32) return b.readUInt32BE(lado * 4);
        return lado ? ((b[3]! & 0x0f) << 24) + b.readUIntBE(4, 3) : ((b[3]! & 0xf0) << 20) + b.readUIntBE(0, 3);
    }
    /** Un valor de la sección de datos y dónde sigue. Los punteros se cuentan desde `base`. */
    private valor(en: number, base: number, fondo = 0): { v: Valor; sigue: number } {
        if (fondo > 12) throw new Error("datos anidados de más");
        const c = this.leer(en++, 1)[0]!;
        let tipo = c >> 5, n = c & 31;
        if (tipo === 1) { // puntero
            const t = (c >> 3) & 3, b = this.leer(en, t + 1), alto = c & 7;
            const p = t === 0 ? (alto << 8) + b[0]! : t === 1 ? (alto << 16) + b.readUInt16BE(0) + 2048 : t === 2 ? (alto << 24) + b.readUIntBE(0, 3) + 526336 : b.readUInt32BE(0);
            return { v: this.valor(base + p, base, fondo + 1).v, sigue: en + t + 1 };
        }
        if (tipo === 0) tipo = this.leer(en++, 1)[0]! + 7;
        if (n > 28) { const t = n - 28, x = this.leer(en, t).readUIntBE(0, t); en += t; n = x + [29, 285, 65821][t - 1]!; }
        if (tipo === 7) { const m: { [k: string]: Valor } = {}; for (let i = 0; i < n; i++) { const k = this.valor(en, base, fondo + 1), x = this.valor(k.sigue, base, fondo + 1); m[String(k.v)] = x.v; en = x.sigue; } return { v: m, sigue: en }; }
        if (tipo === 11) { const l: Valor[] = []; for (let i = 0; i < n; i++) { const x = this.valor(en, base, fondo + 1); l.push(x.v); en = x.sigue; } return { v: l, sigue: en }; }
        if (tipo === 14) return { v: n !== 0, sigue: en };
        const b = n ? this.leer(en, n) : Buffer.alloc(0), sigue = en + n;
        if (tipo === 2) return { v: b.toString("utf8"), sigue };
        if (tipo === 3) return { v: b.readDoubleBE(0), sigue };
        if (tipo === 15) return { v: b.readFloatBE(0), sigue };
        if (tipo === 5 || tipo === 6) return { v: n ? b.readUIntBE(0, n) : 0, sigue };
        if (tipo === 8) return { v: n ? (n === 4 ? b.readInt32BE(0) : b.readUIntBE(0, n)) : 0, sigue };
        if (tipo === 9 || tipo === 10) return { v: n ? BigInt(`0x${b.toString("hex")}`) : BigInt(0), sigue };
        return { v: Buffer.from(b), sigue };
    }
}

/** Los 4 o 16 bytes de una IP; una IPv4 escrita como IPv6 (`::ffff:1.2.3.4`) cuenta como IPv4. */
export function bytesDeIp(ip: string): Buffer | null {
    const v4 = /^(?:::ffff:)?(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/i.exec(ip.trim());
    if (v4) { const n = v4.slice(1).map(Number); return n.every((x) => x < 256) ? Buffer.from(n) : null; }
    if (!/^[0-9a-f:]{2,39}$/i.test(ip) || (ip.match(/::/g)?.length ?? 0) > 1) return null;
    const [izq = "", der] = ip.split("::"), a = izq.split(":").filter(Boolean), b = (der ?? "").split(":").filter(Boolean), falta = 8 - a.length - b.length;
    if (der === undefined ? falta !== 0 : falta < 1) return null;
    const g = [...a, ...Array<string>(der === undefined ? 0 : falta).fill("0"), ...b];
    if (g.some((h) => h.length > 4)) return null;
    const s = Buffer.alloc(16); g.forEach((h, i) => s.writeUInt16BE(parseInt(h, 16), i * 2));
    return s;
}
