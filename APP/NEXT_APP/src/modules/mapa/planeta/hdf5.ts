import { inflateSync } from "node:zlib";
import { pedirBytes, type Pedir } from "./comun";

/**
 * Lector de HDF5 (netCDF-4) para lo que publican la NOAA, la NASA y el GRACE: superbloque 0, 2 y 3, grupos con enlaces compactos, densos o de tabla de
 * símbolos, datos contiguos, compactos o en trozos con árbol B versión 1, y los filtros «shuffle» y «deflate». Lee números; los textos, solo de los
 * atributos. Lo que no conoce lo rechaza. Todo largo y dirección que viene del archivo se compara con su tamaño antes de usarse.
 */
export class ErrorHdf5 extends Error { constructor(m: string) { super(`HDF5: ${m}`); this.name = "ErrorHdf5"; } }
const falla = (m: string): never => { throw new ErrorHdf5(m); };

/** De dónde salen los octetos: el archivo entero, o los pedazos que se hayan bajado. */
export interface Origen { largo: number; lee(desde: number, n: number): Uint8Array }
export const enMemoria = (b: Uint8Array): Origen => ({ largo: b.length, lee: (d, n) => { if (d < 0 || n < 0 || d + n > b.length) falla("dirección fuera del archivo"); return b.subarray(d, d + n); } });

/** Falta un pedazo: quien lee por tramos lo baja y vuelve a empezar. Así el lector no necesita saber de red. */
class Falta extends Error { desde: number; n: number; constructor(desde: number, n: number) { super("falta un tramo"); this.desde = desde; this.n = n; } }
const BLOQUE = 8192;
/** Cuánto mide el archivo entero, dicho por su propia cabecera: basta con los primeros 72 octetos. */
export function largoHdf5(b: Uint8Array): number { if (b.length < 72 || ![137, 72, 68, 70].every((x, i) => b[i] === x) || b[8]! > 3) falla("no es un archivo HDF5"); return firme(ocho(vista(b), (b[8]! < 2 ? 24 + 4 * b[8]! : 12) + 16), "largo"); }
class PorTramos implements Origen {
    largo: number; private tramos: { desde: number; b: Uint8Array }[] = [];
    constructor(largo: number) { this.largo = largo; }
    suma(desde: number, b: Uint8Array) { this.tramos.push({ desde, b }); }
    lee(d: number, n: number): Uint8Array {
        if (d < 0 || n < 0 || d + n > this.largo) falla("dirección fuera del archivo");
        for (const t of this.tramos) if (d >= t.desde && d + n <= t.desde + t.b.length) return t.b.subarray(d - t.desde, d - t.desde + n);
        throw new Falta(d, n);
    }
}
/**
 * Lee un archivo remoto bajando solo los tramos que hacen falta. `primeros` son los que conviene pedir de entrada (dónde suelen estar las cabeceras).
 * Sirve cuando el servidor acepta rangos (los depósitos de la NOAA en AWS los aceptan) y lo que interesa es una parte chica del archivo.
 */
export async function porTramos<T>(p: Pedir, url: string, largo: number, primeros: readonly (readonly [number, number])[], lee: (h: Hdf5) => T, { maxPedidos = 24, maxBytes = 4_000_000, plazo = 20_000, bloque = BLOQUE } = {}): Promise<{ sale: T; bajados: number; pedidos: number }> {
    const o = new PorTramos(largo); let bajados = 0, pedidos = 0;
    const trae = async (a: number, b: number) => {
        a = Math.max(0, a); b = Math.min(largo, b); if (++pedidos > maxPedidos || (bajados += b - a) > maxBytes) falla("demasiados tramos");
        const x = await pedirBytes(p, url, { maxBytes: b - a, plazo, tramo: [a, b - 1] }); if (x.length !== b - a) falla("tramo incompleto"); o.suma(a, x);
    };
    await Promise.all(primeros.map(([a, b]) => trae(a, b)));
    for (;;) {
        try { return { sale: lee(new Hdf5(o)), bajados, pedidos }; }
        catch (e) { if (!(e instanceof Falta)) throw e; const a = Math.floor(e.desde / BLOQUE) * BLOQUE; await trae(a, Math.max(a + bloque, e.desde + e.n)); }
    }
}

export type Numeros = Int8Array | Uint8Array | Int16Array | Uint16Array | Int32Array | Uint32Array | Float32Array | Float64Array;
interface Tipo { clase: number; octetos: number; signo: boolean; alReves: boolean }
interface Mensaje { tipo: number; b: Uint8Array }
interface Filtro { id: number; }
const NADA = 0xffff_ffff_ffff_ffffn, ESTE_ALREVES = new Uint8Array(new Uint16Array([1]).buffer)[0] === 0;
const vista = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);
const lleva = (b: Uint8Array, o: number, s: string) => { for (let i = 0; i < 4; i++) if (b[o + i] !== s.charCodeAt(i)) return false; return true; };
/** Ocho octetos: una dirección o un largo. null es «sin definir»; más de 2^53 no cabe en ningún archivo real. */
function ocho(d: DataView, o: number): number | null { const x = d.getBigUint64(o, true); if (x === NADA) return null; if (x > 9_007_199_254_740_991n) falla("número imposible"); return Number(x); }
const entero = (b: Uint8Array, o: number, n: number) => { let v = 0; for (let i = n - 1; i >= 0; i--) v = v * 256 + b[o + i]!; return v; };
/** Cuántos octetos usa el formato para escribir un número de hasta `x`. */
const octetosDe = (x: number) => Math.floor(Math.log2(Math.max(1, x)) / 8) + 1;
const firme = (x: number | null, que: string): number => x ?? falla(`${que} sin definir`);

export class Dato {
    readonly forma: number[]; readonly tipo: Tipo; private h: Hdf5; private m: Mensaje[]; private lay: Uint8Array; private filtros: Filtro[];
    constructor(h: Hdf5, m: Mensaje[]) {
        this.h = h; this.m = m; const busca = (t: number) => m.find((x) => x.tipo === t)?.b;
        this.forma = leeForma(busca(1) ?? falla("dato sin forma")); this.tipo = leeTipo(busca(3) ?? falla("dato sin tipo")); this.lay = busca(8) ?? falla("dato sin disposición"); this.filtros = leeFiltros(busca(11));
    }
    get total() { return this.forma.reduce((s, x) => s * x, 1); }
    atributos(): Map<string, number[] | string> { return this.h.atributosDe(this.m); }
    private relleno(): number {
        const b = this.m.find((x) => x.tipo === 5)?.b; if (!b || b.length < 2) return 0;
        const [i, hay] = b[0] === 3 ? [6, (b[1]! & 32) !== 0] : [8, b[0]! < 2 || b[3] === 1]; if (!hay || b.length < i + this.tipo.octetos) return 0;
        return Number(aNumeros(b.subarray(i, i + this.tipo.octetos), this.tipo)[0]);
    }
    /** Recorre los trozos ya descomprimidos. `origen` es la posición de su primera celda; el borde del último puede pasarse de la forma. */
    trozos(cada: (origen: number[], lados: number[], v: Numeros) => void, quiero?: (origen: number[]) => boolean): void {
        const l = this.lay, d = vista(l); if (l[0] !== 3 || l[1] !== 2) falla(l[0] === 3 ? "el dato no viene en trozos" : `disposición versión ${l[0]}`);
        const nd = l[2]! - 1; if (nd !== this.forma.length || nd < 1 || nd > 8 || l.length < 11 + 4 * (nd + 1)) falla("dimensiones de los trozos");
        const lados = Array.from({ length: nd }, (_, i) => d.getUint32(11 + 4 * i, true)), largo = lados.reduce((s, x) => s * x, 1) * this.tipo.octetos;
        if (lados.some((x) => !x) || largo > this.h.maxTrozo) falla("tamaño de trozo"); const raiz = ocho(d, 3); if (raiz === null) return;
        let nodos = 0;
        const baja = (dir: number, nivel: number | null) => {
            const cab = this.h.o.lee(dir, 24); if (!lleva(cab, 0, "TREE") || cab[4] !== 1) falla("árbol de trozos"); const n = vista(cab).getUint16(6, true), alto = cab[5]!;
            if ((nivel !== null && alto !== nivel) || alto > 8 || ++nodos > 20_000) falla("árbol de trozos"); const paso = 8 + 8 * (nd + 1) + 8, b = this.h.o.lee(dir + 24, n * paso), v = vista(b);
            for (let i = 0; i < n; i++) {
                const p = i * paso, hijo = firme(ocho(v, p + paso - 8), "trozo"); if (alto) { baja(hijo, alto - 1); continue; }
                const origen = Array.from({ length: nd }, (_, k) => firme(ocho(v, p + 8 + 8 * k), "trozo")); if (origen.some((x, k) => x >= this.forma[k]! || x % lados[k]!)) falla("trozo fuera de lugar");
                if (!quiero || quiero(origen)) cada(origen, lados, aNumeros(this.destapa(this.h.o.lee(hijo, v.getUint32(p, true)), v.getUint32(p + 4, true), largo), this.tipo));
            }
        };
        baja(raiz, null);
    }
    private destapa(b: Uint8Array, mascara: number, largo: number): Uint8Array {
        for (let i = this.filtros.length - 1; i >= 0; i--) {
            if (mascara & (1 << i)) continue; const f = this.filtros[i]!.id;
            if (f === 1) { try { b = inflateSync(b, { maxOutputLength: largo + 64 }); } catch { falla("trozo comprimido dañado"); } }
            else if (f === 2) { const n = this.tipo.octetos, k = b.length / n | 0, s = new Uint8Array(b.length); for (let j = 0; j < n; j++) for (let q = 0, a = j * k, c = j; q < k; q++, a++, c += n) s[c] = b[a]!; b = s; }
            else falla(`filtro ${f}`);
        }
        if (b.length !== largo) falla("trozo de otro largo"); return b;
    }
    /** El dato completo, como viene guardado (sin aplicar escala). */
    lee(maxElementos = 3_000_000): Numeros {
        const n = this.total, k = this.tipo.octetos, l = this.lay, d = vista(l); if (n > maxElementos) falla(`dato de ${n} valores, tope ${maxElementos}`);
        if (l[0] !== 3) return falla(`disposición versión ${l[0]}`);
        if (l[1] === 0) { const t = d.getUint16(2, true); if (t < n * k || l.length < 4 + t) falla("dato cortado"); return aNumeros(l.subarray(4, 4 + n * k), this.tipo); }
        if (l[1] === 1) { const dir = ocho(d, 2); if (dir === null) return vacio(this.tipo, n).fill(this.relleno()); if (firme(ocho(d, 10), "largo") < n * k) falla("dato cortado"); return aNumeros(this.h.o.lee(dir, n * k), this.tipo); }
        const s = vacio(this.tipo, n), f = this.forma, nd = f.length, paso = f.map((_, i) => f.slice(i + 1).reduce((a, x) => a * x, 1)); s.fill(this.relleno());
        this.trozos((origen, lados, v) => {
            const cabe = lados.map((x, i) => Math.min(x, f[i]! - origen[i]!)), pt = lados.map((_, i) => lados.slice(i + 1).reduce((a, x) => a * x, 1)), i = new Array<number>(nd).fill(0), ultimo = cabe[nd - 1]!;
            for (;;) {
                let de = 0, a = 0; for (let q = 0; q < nd; q++) { de += i[q]! * pt[q]!; a += (origen[q]! + i[q]!) * paso[q]!; }
                s.set(v.subarray(de, de + ultimo) as never, a);
                let q = nd - 2; for (; q >= 0; q--) { if (++i[q]! < cabe[q]!) break; i[q] = 0; } if (q < 0) break;
            }
        });
        return s;
    }
}

export class Hdf5 {
    readonly o: Origen; readonly maxTrozo: number; private nombres = new Map<string, number>(); private raiz: Mensaje[];
    constructor(o: Origen, { maxTrozo = 64_000_000 } = {}) {
        this.o = o; this.maxTrozo = maxTrozo; const s = o.lee(0, 72), d = vista(s);
        if (![137, 72, 68, 70, 13, 10, 26, 10].every((x, i) => s[i] === x)) falla("no es un archivo HDF5");
        const v = s[8]!, viejo = v < 2; if (v > 3) falla(`superbloque ${v}`); if (s[viejo ? 13 : 9] !== 8 || s[viejo ? 14 : 10] !== 8) falla("direcciones que no son de 8 octetos");
        const b = viejo ? 24 + 4 * v : 12; if (ocho(d, b) !== 0) falla("dirección base");
        this.raiz = this.cabecera(firme(ocho(d, viejo ? b + 40 : 36), "raíz"));
        for (const m of this.raiz) {
            if (m.tipo === 6) { const e = leeEnlace(m.b, 0); if (e.dir !== null) this.nombres.set(e.nombre, e.dir); }
            else if (m.tipo === 17) this.tabla(vista(m.b));
            else if (m.tipo === 2) { const q = vista(m.b), i = 2 + (m.b[1]! & 1 ? 8 : 0), monton = ocho(q, i); if (monton !== null) this.monton(monton, firme(ocho(q, i + 8), "índice"), (b) => { const e = leeEnlace(b, 0); if (e.dir !== null) this.nombres.set(e.nombre, e.dir); }); }
        }
    }
    get lista(): string[] { return [...this.nombres.keys()]; }
    hay(n: string) { return this.nombres.has(n); }
    dato(n: string): Dato { return new Dato(this, this.cabecera(this.nombres.get(n) ?? falla(`falta «${n}»`))); }
    atributos(): Map<string, number[] | string> { return this.atributosDe(this.raiz); }

    atributosDe(m: Mensaje[]): Map<string, number[] | string> {
        const s = new Map<string, number[] | string>(), pon = (b: Uint8Array) => { const a = leeAtributo(b); if (a.valor !== null) s.set(a.nombre, a.valor); };
        for (const x of m) { if (x.tipo === 12) pon(x.b); else if (x.tipo === 21) { const q = vista(x.b), i = 2 + (x.b[1]! & 1 ? 2 : 0), dir = ocho(q, i); if (dir !== null) this.monton(dir, firme(ocho(q, i + 8), "índice"), pon); } }
        return s;
    }
    private cabecera(dir: number): Mensaje[] {
        const salen: Mensaje[] = [], c = this.o.lee(dir, 16), nueva = lleva(c, 0, "OHDR"); let bloques: [number, number][], conOrden = false;
        if (nueva) {
            if (c[4] !== 2) falla(`cabecera ${c[4]}`); const f = c[5]!, i = 6 + (f & 32 ? 16 : 0) + (f & 16 ? 4 : 0), n = 1 << (f & 3), q = this.o.lee(dir + i, n); conOrden = (f & 4) !== 0;
            bloques = [[dir + i + n, n === 8 ? firme(ocho(vista(q), 0), "cabecera") : n === 4 ? vista(q).getUint32(0, true) : n === 2 ? vista(q).getUint16(0, true) : q[0]!]];
        } else { if (c[0] !== 1) falla(`cabecera ${c[0]}`); bloques = [[dir + 16, vista(c).getUint32(8, true)]]; }
        for (let k = 0; k < bloques.length; k++) {
            const [ini, largo] = bloques[k]!; if (bloques.length > 100 || largo > 4_000_000) falla("cabecera sin fin"); const b = this.o.lee(ini, largo), d = vista(b), alto = nueva ? 4 + (conOrden ? 2 : 0) : 8;
            for (let p = 0; p + alto <= largo;) {
                const tipo = nueva ? b[p]! : d.getUint16(p, true), n = d.getUint16(p + (nueva ? 1 : 2), true), marcas = b[p + (nueva ? 3 : 4)]!; p += alto; if (p + n > largo) falla("mensaje cortado");
                const cuerpo = b.subarray(p, p + n); p += n; if (salen.length > 5000) falla("demasiados mensajes");
                if (tipo === 16) { if (n < 16) falla("mensaje cortado"); let a = firme(ocho(d, p - n), "continuación"), l = firme(ocho(d, p - n + 8), "continuación"); if (nueva) { if (!lleva(this.o.lee(a, 4), 0, "OCHK")) falla("continuación"); a += 4; l -= 8; } bloques.push([a, l]); continue; }
                // Un tipo o una forma guardados en otra parte: nada de lo que se lee aquí los usa.
                if (marcas & 2 && (tipo === 1 || tipo === 3 || tipo === 8 || tipo === 11)) falla("mensaje compartido"); if (marcas & 2) continue;
                salen.push({ tipo, b: cuerpo });
            }
        }
        return salen;
    }
    /** Grupos antiguos: un árbol de nodos de símbolos y un montón con los nombres. */
    private tabla(m: DataView) {
        const h = this.o.lee(firme(ocho(m, 8), "nombres"), 32); if (!lleva(h, 0, "HEAP")) falla("nombres"); const texto = this.o.lee(firme(ocho(vista(h), 24), "nombres"), firme(ocho(vista(h), 8), "nombres")); let nodos = 0;
        const baja = (dir: number) => {
            if (++nodos > 2000) falla("grupo sin fin"); const c = this.o.lee(dir, 24);
            if (lleva(c, 0, "TREE")) { const n = vista(c).getUint16(6, true), b = vista(this.o.lee(dir + 24, 16 * n + 8)); for (let i = 0; i < n; i++) baja(firme(ocho(b, 16 * i + 8), "grupo")); return; }
            if (!lleva(c, 0, "SNOD")) falla("grupo"); const n = vista(c).getUint16(6, true), b = vista(this.o.lee(dir + 8, 40 * n));
            for (let i = 0; i < n; i++) { const a = firme(ocho(b, 40 * i), "nombre"); let z = a; while (z < texto.length && texto[z]) z++; this.nombres.set(new TextDecoder().decode(texto.subarray(a, z)), firme(ocho(b, 40 * i + 8), "enlace")); }
        };
        baja(firme(ocho(m, 0), "grupo"));
    }
    /** Montón fractal: los objetos se buscan uno a uno por su índice (árbol B versión 2), porque entre ellos puede quedar lo borrado. */
    private monton(dir: number, indice: number, cada: (b: Uint8Array) => void) {
        const h = this.o.lee(dir, 146), d = vista(h); if (!lleva(h, 0, "FRHP") || h[4] !== 0) falla("montón"); if (d.getUint16(7, true)) falla("montón con filtros");
        const maximo = d.getUint32(10, true), ancho = d.getUint16(110, true), inicio = firme(ocho(d, 112), "montón"), tope = firme(ocho(d, 120), "montón"), nOff = Math.ceil(d.getUint16(128, true) / 8), filas = d.getUint16(140, true), raiz = ocho(d, 132), nLargo = Math.min(octetosDe(tope), octetosDe(maximo));
        if (!ancho || ancho > 64 || filas > 20 || tope > 4_000_000 || !inicio || inicio > tope || nOff > 6) falla("montón imposible");
        const cab = 13 + nOff, hijos = filas && raiz !== null ? this.o.lee(raiz, cab + 8 * filas * ancho) : null; if (hijos && !lleva(hijos, 0, "FHIB")) falla("bloque del montón");
        this.registros(indice, (r, tipo) => {
            const id = tipo === 5 ? r.subarray(4) : tipo === 8 ? r : falla(`índice ${tipo}`); if (tipo === 8 && r[8]! & 2) return; if (id[0]! & 0xf0) falla("objeto fuera del montón");
            const off = entero(id, 1, nOff), n = entero(id, 1 + nOff, nLargo); let bloque = raiz, desde = 0, lado = inicio;
            if (hijos) {
                const p = Math.floor(off / (ancho * inicio)), fila = p ? Math.floor(Math.log2(p)) + 1 : 0; lado = fila ? inicio * 2 ** (fila - 1) : inicio; const ini = fila ? ancho * lado : 0, col = Math.floor((off - ini) / lado);
                if (fila >= filas || lado > tope) falla("montón de varios pisos"); bloque = ocho(vista(hijos), cab + 8 * (fila * ancho + col)); desde = ini + col * lado;
            }
            if (off - desde + n > lado) falla("objeto del montón"); cada(this.o.lee(firme(bloque, "bloque del montón") + off - desde, n));
        });
    }
    private registros(dir: number, cada: (r: Uint8Array, tipo: number) => void) {
        const h = this.o.lee(dir, 38), d = vista(h); if (!lleva(h, 0, "BTHD") || h[4] !== 0) falla("índice"); const tipo = h[5]!, lado = d.getUint32(6, true), k = d.getUint16(10, true), pisos = d.getUint16(12, true), raiz = ocho(d, 16);
        if (k < 11 || lado < 64 || lado > 1_000_000 || pisos > 4) falla("índice imposible"); if (raiz === null) return;
        // Cuánto ocupa la cuenta de registros en cada puntero depende de cuántos caben, piso por piso.
        const enHoja = Math.floor((lado - 10) / k), nCuenta = octetosDe(enHoja), acumula = [enHoja], nTotal = [0]; for (let u = 1; u <= pisos; u++) { const puntero = 8 + nCuenta + nTotal[u - 1]!, caben = Math.floor((lado - 10 - puntero) / (k + puntero)); acumula.push((caben + 1) * acumula[u - 1]! + caben); nTotal.push(octetosDe(acumula[u]!)); }
        let nodos = 0;
        const baja = (a: number, n: number, piso: number) => {
            if (++nodos > 5000 || 6 + n * k > lado) falla("índice imposible"); const b = this.o.lee(a, lado); if (!lleva(b, 0, piso ? "BTIN" : "BTLF") || b[5] !== tipo) falla("nodo del índice");
            for (let i = 0; i < n; i++) cada(b.subarray(6 + i * k, 6 + (i + 1) * k), tipo); if (!piso) return;
            const puntero = 8 + nCuenta + nTotal[piso - 1]!; if (6 + n * k + (n + 1) * puntero > lado) falla("índice imposible"); for (let i = 0; i <= n; i++) { const p = 6 + n * k + i * puntero; baja(firme(ocho(vista(b), p), "nodo"), entero(b, p + 8, nCuenta), piso - 1); }
        };
        baja(raiz, d.getUint16(24, true), pisos);
    }
}

function leeForma(b: Uint8Array): number[] {
    const n = b[1]!, i = b[0] === 1 ? 8 : b[0] === 2 ? 4 : falla(`forma ${b[0]}`); if (n > 8 || b.length < i + 8 * n) falla("forma cortada");
    return Array.from({ length: n }, (_, k) => firme(ocho(vista(b), i + 8 * k), "dimensión"));
}
function leeTipo(b: Uint8Array): Tipo { if (b.length < 8) falla("tipo cortado"); const clase = b[0]! & 15; return { clase, octetos: vista(b).getUint32(4, true), signo: (b[1]! & 8) !== 0, alReves: (b[1]! & 1) !== 0 }; }
function leeFiltros(b: Uint8Array | undefined): Filtro[] {
    if (!b) return []; const d = vista(b), s: Filtro[] = [], v = b[0]!; if ((v !== 1 && v !== 2) || b[1]! > 8) falla("filtros");
    for (let i = 0, p = v === 1 ? 8 : 2; i < b[1]!; i++) {
        const id = d.getUint16(p, true), conNombre = v === 1 || id >= 256, l = conNombre ? d.getUint16(p + 2, true) : 0; p += conNombre ? 4 : 2; const n = d.getUint16(p + 2, true); p += 4 + (v === 1 ? Math.ceil(l / 8) * 8 : l) + 4 * n + (v === 1 && n % 2 ? 4 : 0);
        if (p > b.length) falla("filtros cortados"); s.push({ id });
    }
    return s;
}
function leeEnlace(b: Uint8Array, p: number): { nombre: string; dir: number | null } {
    const d = vista(b); if (b[p] !== 1) falla("enlace"); const f = b[p + 1]!; p += 2; const clase = f & 8 ? b[p++]! : 0; if (f & 4) p += 8; if (f & 16) p++;
    const n = 1 << (f & 3), l = n === 1 ? b[p]! : n === 2 ? d.getUint16(p, true) : n === 4 ? d.getUint32(p, true) : falla("nombre de enlace"); p += n; if (l > 1000 || p + l + 8 > b.length) falla("enlace cortado");
    const nombre = new TextDecoder().decode(b.subarray(p, p + l)); return { nombre, dir: clase === 0 ? ocho(d, p + l) : null };
}
function leeAtributo(b: Uint8Array): { nombre: string; valor: number[] | string | null } {
    const d = vista(b), v = b[0]!; if (v < 1 || v > 3 || b.length < 9) falla("atributo"); const [ln, lt, lf] = [2, 4, 6].map((i) => d.getUint16(i, true)) as [number, number, number], a = (x: number) => v === 1 ? Math.ceil(x / 8) * 8 : x; let q = v === 3 ? 9 : 8;
    if (q + a(ln) + a(lt) + a(lf) > b.length) falla("atributo cortado");
    const nombre = new TextDecoder().decode(b.subarray(q, q + ln)).replace(/\0.*$/s, ""); q += a(ln); const t = leeTipo(b.subarray(q, q + lt)); q += a(lt); const f = b.subarray(q, q + lf), nulo = f[0] === 2 && f[3] === 2, n = nulo ? 0 : leeForma(f).reduce((s, x) => s * x, 1); q += a(lf);
    const l = n * t.octetos; if (l > 1_000_000 || q + l > b.length) falla("atributo cortado"); const x = b.subarray(q, q + l);
    const valor = t.clase === 3 ? new TextDecoder().decode(x).replace(/\0.*$/s, "") : t.clase === 0 || t.clase === 1 ? Array.from(aNumeros(x, t), Number) : null;
    return { nombre, valor };
}
function vacio(t: Tipo, n: number): Numeros {
    if (t.clase === 1) return t.octetos === 4 ? new Float32Array(n) : t.octetos === 8 ? new Float64Array(n) : falla(`decimales de ${t.octetos} octetos`);
    if (t.clase === 0) { if (t.octetos === 1) return t.signo ? new Int8Array(n) : new Uint8Array(n); if (t.octetos === 2) return t.signo ? new Int16Array(n) : new Uint16Array(n); if (t.octetos === 4) return t.signo ? new Int32Array(n) : new Uint32Array(n); }
    return falla(`tipo ${t.clase} de ${t.octetos} octetos`);
}
function aNumeros(b: Uint8Array, t: Tipo): Numeros {
    const k = t.octetos, s = vacio(t, b.length / k | 0), u = new Uint8Array(s.buffer); u.set(b.subarray(0, u.length));
    if (k > 1 && t.alReves !== ESTE_ALREVES) for (let i = 0; i < u.length; i += k) for (let a = i, z = i + k - 1; a < z; a++, z--) { const x = u[a]!; u[a] = u[z]!; u[z] = x; }
    return s;
}
/** Valor real = guardado × escala + suma, con los huecos en NaN. */
export function reales(x: Dato, maxElementos?: number): Float32Array {
    const a = x.atributos(), uno = (n: string, si: number) => { const v = a.get(n); return Array.isArray(v) && typeof v[0] === "number" ? v[0] : si; }, k = uno("scale_factor", 1), s = uno("add_offset", 0), hueco = uno("_FillValue", NaN), falta = uno("missing_value", NaN), v = x.lee(maxElementos);
    return Float32Array.from(v as ArrayLike<number>, (n) => n === hueco || n === falta ? NaN : n * k + s);
}
