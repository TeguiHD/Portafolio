/**
 * Teselas vectoriales (MVT 2): leerlas y escribirlas. Sirve igual en la página, en el servidor y al armar los datos.
 *
 * Al leer no se crea un objeto por figura ni por punto: las coordenadas caen en un mismo arreglo que se reutiliza. Una tesela del centro de
 * Santiago trae más de diez mil puntos, y esa basura era la mitad de lo que costaba abrirla.
 */
export type Valor = string | number | boolean;
export const PUNTO = 1, LINEA = 2, AREA = 3;

const aTexto = new TextDecoder(), aBytes = new TextEncoder();
const cortada = () => new RangeError("tesela cortada");

class Lector {
    i: number;
    constructor(readonly b: Uint8Array, desde = 0, public fin = b.length) { this.i = desde; }

    /** Entero de hasta 32 bits. Es lo que usan los largos, las claves y las coordenadas. */
    corto(): number {
        const b = this.b;
        let i = this.i, x = b[i++]!, r = x & 127;
        for (let s = 7; x & 128; s += 7) {
            if (s > 28) throw new RangeError("número demasiado largo");
            x = b[i++]!; r |= (x & 127) << s;
        }
        if (i > this.fin) throw cortada();
        this.i = i;
        return r >>> 0;
    }
    /** Entero de hasta 53 bits: solo en los valores, donde caben los identificadores. */
    largo(): number {
        let r = 0, m = 1, x;
        do { if (this.i >= this.fin || m > 2 ** 63) throw cortada(); x = this.b[this.i++]!; r += (x & 127) * m; m *= 128; } while (x & 128);
        return r;
    }
    parte(): Lector {
        const n = this.corto(), desde = this.i;
        this.i += n;
        if (this.i > this.fin) throw cortada();
        return new Lector(this.b, desde, desde + n);
    }
    texto(): string { const p = this.parte(); return aTexto.decode(this.b.subarray(p.i, p.fin)); }
    salta(forma: number): void {
        if (forma === 0) this.largo();
        else if (forma === 1) this.i += 8;
        else if (forma === 2) this.parte();
        else if (forma === 5) this.i += 4;
        else throw new RangeError(`forma ${forma} desconocida`);
    }
}

function valor(l: Lector): Valor {
    let v: Valor = "";
    const vista = new DataView(l.b.buffer, l.b.byteOffset, l.b.byteLength);
    while (l.i < l.fin) {
        const g = l.corto(), k = g >> 3;
        if (k === 1) v = l.texto();
        else if (k === 2) { v = vista.getFloat32(l.i, true); l.i += 4; }
        else if (k === 3) { v = vista.getFloat64(l.i, true); l.i += 8; }
        else if (k === 4 || k === 5) v = l.largo();
        else if (k === 6) { const n = l.largo(); v = n % 2 ? -(n + 1) / 2 : n / 2; }
        else if (k === 7) v = l.largo() === 1;
        else l.salta(g & 7);
    }
    return v;
}

/** Una capa abierta. `lee(i)` deja la figura `i` en los campos de la propia capa: se usa y se pasa a la siguiente. */
export class Capa {
    /** De la figura leída: qué es, sus coordenadas seguidas (x, y, x, y…) y dónde termina cada trazo, contado en números de `xy`. */
    tipo = 0;
    xy = new Int32Array(1024); largo = 0;
    fines = new Int32Array(64); trazos = 0;
    private readonly tags: Valor[];

    constructor(readonly nombre: string, readonly lado: number, readonly claves: readonly string[], private readonly valores: readonly Valor[], private readonly b: Uint8Array, private readonly sitios: readonly number[]) {
        this.tags = new Array<Valor>(claves.length);
    }
    get figuras(): number { return this.sitios.length / 2; }
    /** El valor de una clave en la figura leída. Se pide por su lugar en `claves`, para no buscar el texto cada vez. */
    de(clave: number): Valor | undefined { return clave < 0 ? undefined : this.tags[clave]; }
    clave(nombre: string): number { return this.claves.indexOf(nombre); }

    lee(i: number, conForma = true): void {
        const l = new Lector(this.b, this.sitios[2 * i]!, this.sitios[2 * i + 1]!);
        (this.tags as unknown[]).fill(undefined);
        this.tipo = 0; this.largo = 0; this.trazos = 0;
        while (l.i < l.fin) {
            const g = l.corto(), k = g >> 3;
            if (k === 2) { const t = l.parte(); while (t.i < t.fin) { const c = t.corto(), v = this.valores[t.corto()]; if (c < this.tags.length && v !== undefined) this.tags[c] = v; } }
            else if (k === 3) this.tipo = l.corto();
            else if (k === 4 && conForma) this.forma(l.parte());
            else l.salta(g & 7);
        }
    }

    private forma(l: Lector): void {
        const b = l.b, fin = l.fin;
        let i = l.i, x = 0, y = 0, n = 0, t = 0, xy = this.xy;
        while (i < fin) {
            let c = b[i++]!, orden = c & 127;
            for (let s = 7; c & 128; s += 7) { c = b[i++]!; orden |= (c & 127) << s; }
            const que = orden & 7, veces = orden >>> 3;
            // Cerrar no agrega puntos: una superficie siempre va cerrada.
            if (que === 7) continue;
            if (que !== 1 && que !== 2) throw new RangeError(`orden ${que} desconocida`);
            if (veces > fin - i) throw cortada();
            if (n + 2 * veces > xy.length) { const m = new Int32Array(Math.max(xy.length * 2, n + 2 * veces)); m.set(xy); this.xy = xy = m; }
            for (let k = 0; k < veces; k++) {
                c = b[i++]!; let u = c & 127;
                for (let s = 7; c & 128; s += 7) { c = b[i++]!; u |= (c & 127) << s; }
                x += (u >>> 1) ^ -(u & 1);
                c = b[i++]!; u = c & 127;
                for (let s = 7; c & 128; s += 7) { c = b[i++]!; u |= (c & 127) << s; }
                y += (u >>> 1) ^ -(u & 1);
                if (que === 1) {
                    if (t === this.fines.length) { const m = new Int32Array(t * 2); m.set(this.fines); this.fines = m; }
                    t++;
                }
                xy[n++] = x; xy[n++] = y;
                if (t) this.fines[t - 1] = n;
            }
        }
        if (i > fin) throw cortada();
        this.largo = n; this.trazos = t;
    }
}

/** Abre las capas que interesan; el resto se salta sin mirar. */
export function capas(b: Uint8Array, quiere: (nombre: string) => boolean): Capa[] {
    const salida: Capa[] = [], l = new Lector(b);
    while (l.i < l.fin) {
        const g = l.corto();
        if (g !== 26) { l.salta(g & 7); continue; }
        // El nombre suele venir primero, pero la norma no obliga: se recorre entera y después se decide.
        const c = l.parte(), claves: string[] = [], valores: Lector[] = [], sitios: number[] = [];
        let nombre = "", lado = 4096;
        while (c.i < c.fin) {
            const h = c.corto(), k = h >> 3;
            if (k === 1) { nombre = c.texto(); if (!quiere(nombre)) break; }
            else if (k === 2) { const p = c.parte(); sitios.push(p.i, p.fin); }
            else if (k === 3) claves.push(c.texto());
            else if (k === 4) valores.push(c.parte());
            else if (k === 5) lado = c.corto() || 4096;
            else c.salta(h & 7);
        }
        if (nombre && quiere(nombre)) salida.push(new Capa(nombre, lado, claves, valores.map(valor), b, sitios));
    }
    return salida;
}

/* Escribir */

class Escritor {
    b = new Uint8Array(4096); n = 0;
    private cabe(m: number): void { if (this.n + m > this.b.length) { const v = new Uint8Array(Math.max(this.b.length * 2, this.n + m)); v.set(this.b); this.b = v; } }
    entero(v: number): void { this.cabe(10); while (v > 127) { this.b[this.n++] = (v % 128) | 128; v = Math.floor(v / 128); } this.b[this.n++] = v; }
    conSigno(v: number): void { this.entero(v < 0 ? -2 * v - 1 : 2 * v); }
    parte(campo: number, p: Uint8Array): void { this.entero(campo * 8 + 2); this.entero(p.length); this.cabe(p.length); this.b.set(p, this.n); this.n += p.length; }
    get bytes(): Uint8Array { return this.b.subarray(0, this.n); }
}

/** Lo que se escribe: un tipo, sus propiedades y sus trazos, cada uno como x, y, x, y… */
export interface Forma { tipo: number; p: Readonly<Record<string, string | number>>; trazos: readonly ArrayLike<number>[] }

/** Una capa lista para juntar con otras: las capas de una tesela son bytes que van uno tras otro. */
export function escribeCapa(nombre: string, figuras: readonly Forma[], lado = 4096): Uint8Array {
    if (!figuras.length) return new Uint8Array(0);
    const claves = new Map<string, number>(), valores = new Map<string | number, number>(), capa = new Escritor();
    const lugar = <K>(m: Map<K, number>, k: K) => { let i = m.get(k); if (i === undefined) m.set(k, (i = m.size)); return i; };
    capa.parte(1, aBytes.encode(nombre));
    for (const f of figuras) {
        const e = new Escritor(), tags = new Escritor(), g = new Escritor();
        for (const [k, v] of Object.entries(f.p)) if (v !== "" && v !== 0) { tags.entero(lugar(claves, k)); tags.entero(lugar(valores, v)); }
        let x = 0, y = 0;
        const va = (t: ArrayLike<number>, i: number) => { g.conSigno(t[i]! - x); g.conSigno(t[i + 1]! - y); x = t[i]!; y = t[i + 1]!; };
        if (f.tipo === PUNTO) { g.entero(f.trazos.length * 8 + 1); for (const t of f.trazos) va(t, 0); }
        else for (const t of f.trazos) {
            g.entero(9); va(t, 0);
            g.entero((t.length / 2 - 1) * 8 + 2);
            for (let i = 2; i < t.length; i += 2) va(t, i);
            if (f.tipo === AREA) g.entero(15);
        }
        if (tags.n) e.parte(2, tags.bytes);
        e.entero(24); e.entero(f.tipo);
        e.parte(4, g.bytes);
        capa.parte(2, e.bytes);
    }
    for (const k of claves.keys()) capa.parte(3, aBytes.encode(k));
    for (const v of valores.keys()) {
        const e = new Escritor();
        if (typeof v === "string") e.parte(1, aBytes.encode(v)); else if (v < 0) { e.entero(48); e.conSigno(v); } else { e.entero(40); e.entero(v); }
        capa.parte(4, e.bytes);
    }
    if (lado !== 4096) { capa.entero(40); capa.entero(lado); }
    capa.entero(120); capa.entero(2);
    const salida = new Escritor();
    salida.parte(3, capa.bytes);
    return salida.bytes.slice();
}
