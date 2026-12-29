/**
 * Las mallas del terreno: cada tesela es un PNG con paleta donde el índice es el valor y 0 es «sin dato». Aquí se leen sin pasar por un
 * lienzo, porque algunos navegadores le agregan ruido a lo que se lee de ahí. Sirve igual en el servidor y en la página.
 * Se arman con scripts/mapa-terreno; qué significa cada valor está en capas/terreno.json.
 */
export interface Malla { w: number; h: number; v: Uint8Array; paleta: Uint8Array }
export type TraeTesela = (z: number, x: number, y: number) => Promise<Malla | null>;
export type Tono = readonly [r: number, g: number, b: number, a: number];

const FIRMA = [137, 80, 78, 71, 13, 10, 26, 10], MAX_LADO = 512;
const falla = (m: string): never => { throw new RangeError(`malla: ${m}`); };

function* trozos(b: Uint8Array): Generator<{ tipo: string; datos: Uint8Array; todo: Uint8Array }> {
    if (FIRMA.some((x, i) => b[i] !== x)) falla("no es un PNG");
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
    for (let p = 8; p < b.length;) {
        if (p + 12 > b.length) falla("PNG cortado");
        const n = v.getUint32(p);
        if (p + 12 + n > b.length) falla("PNG cortado");
        yield { tipo: String.fromCharCode(...b.subarray(p + 4, p + 8)), datos: b.subarray(p + 8, p + 8 + n), todo: b.subarray(p, p + 12 + n) };
        p += 12 + n;
    }
}

/** Los valores de la tesela, uno por píxel, y la paleta con que venía: la capa de altura guarda ahí los metros. */
export async function leeMalla(b: Uint8Array): Promise<Malla> {
    let w = 0, h = 0, bits = 0, paleta: Uint8Array | undefined;
    const partes: Uint8Array<ArrayBuffer>[] = [];
    for (const { tipo, datos } of trozos(b)) {
        if (tipo === "IHDR") {
            const v = new DataView(datos.buffer, datos.byteOffset, datos.byteLength);
            w = v.getUint32(0); h = v.getUint32(4); bits = datos[8]!;
            if (!w || !h || w > MAX_LADO || h > MAX_LADO || ![1, 2, 4, 8].includes(bits) || datos[9] !== 3 || datos[12]) falla("se esperaba un PNG con paleta");
        } else if (tipo === "PLTE") paleta = datos;
        else if (tipo === "IDAT") partes.push(new Uint8Array(datos));
    }
    if (!w || !paleta) return falla("PNG incompleto");
    const plano = new Uint8Array(await new Response(new Blob(partes).stream().pipeThrough(new DecompressionStream("deflate"))).arrayBuffer()), n = Math.ceil((w * bits) / 8);
    if (plano.length !== (n + 1) * h) falla("PNG con otro tamaño");
    const x = new Uint8Array(n * h);
    for (let y = 0, p = 0; y < h; y++) {
        const filtro = plano[p++]!, q = y * n;
        for (let i = 0; i < n; i++) {
            const a = i ? x[q + i - 1]! : 0, u = y ? x[q + i - n]! : 0, c = i && y ? x[q + i - n - 1]! : 0;
            let s = 0;
            if (filtro === 1) s = a; else if (filtro === 2) s = u; else if (filtro === 3) s = (a + u) >> 1;
            else if (filtro === 4) { const e = a + u - c, A = Math.abs(e - a), B = Math.abs(e - u), C = Math.abs(e - c); s = A <= B && A <= C ? a : B <= C ? u : c; }
            x[q + i] = plano[p++]! + s;
        }
    }
    if (bits === 8) return { w, h, v: x, paleta };
    const v = new Uint8Array(w * h), k = 8 / bits;
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) v[y * w + i] = (x[y * n + ((i / k) | 0)]! >> (8 - bits * ((i % k) + 1))) & ((1 << bits) - 1);
    return { w, h, v, paleta };
}

const CRC = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
function trozo(tipo: string, datos: Uint8Array): Uint8Array<ArrayBuffer> {
    const b = new Uint8Array(12 + datos.length), v = new DataView(b.buffer);
    v.setUint32(0, datos.length);
    for (let i = 0; i < 4; i++) b[4 + i] = tipo.charCodeAt(i);
    b.set(datos, 8);
    let c = 0xffffffff;
    for (let i = 4; i < 8 + datos.length; i++) c = CRC[(c ^ b[i]!) & 255]! ^ (c >>> 8);
    v.setUint32(8 + datos.length, (c ^ 0xffffffff) >>> 0);
    return b;
}
/** El mismo PNG con otros colores. El 0, «sin dato», queda siempre transparente. */
export function repinta(b: Uint8Array, color: (valor: number) => Tono): Blob {
    const partes: Uint8Array<ArrayBuffer>[] = [new Uint8Array(b.subarray(0, 8))];
    for (const { tipo, datos, todo } of trozos(b)) {
        if (tipo === "PLTE") {
            const n = datos.length / 3, p = new Uint8Array(3 * n), a = new Uint8Array(n);
            for (let i = 1; i < n; i++) { const c = color(i); p.set(c.slice(0, 3), 3 * i); a[i] = c[3]; }
            partes.push(trozo("PLTE", p), trozo("tRNS", a));
        } else if (tipo !== "tRNS") partes.push(new Uint8Array(todo));
    }
    return new Blob(partes, { type: "image/png" });
}

const enMundo = (la: number, lo: number): [number, number] => [(lo + 180) / 360, (1 - Math.asinh(Math.tan((la * Math.PI) / 180)) / Math.PI) / 2];
/** El nivel único de las dos mallas que solo se consultan. */
export const NIVEL_ALTURA = 11, NIVEL_PERSONAS = 9;
const VUELTA_KM = 40075.0167, CUARTOS = 4;

/** Metros sobre el mar, o null donde no hay dato. */
export async function alturaEn(trae: TraeTesela, la: number, lo: number): Promise<number | null> {
    const n = 2 ** NIVEL_ALTURA, [x, y] = enMundo(la, lo), t = await trae(NIVEL_ALTURA, Math.floor(x * n), Math.floor(y * n));
    if (!t) return null;
    const v = t.v[Math.floor(((y * n) % 1) * t.h) * t.w + Math.floor(((x * n) % 1) * t.w)]!;
    return v ? t.paleta[3 * v]! * 256 + t.paleta[3 * v + 1]! - 32768 : null;
}

/** Personas en una celda: 1 es nadie; desde 2, pasos de 5 %. */
export const personasDeValor = (v: number) => (v < 2 ? 0 : 0.1 * 10 ** ((v - 2) / 47));
/** Cuánta gente vive a menos de `km` de un punto, según el censo de 2024. La celda del borde cuenta por la parte que queda dentro. Null donde no hay dato. */
export async function personasCerca(trae: TraeTesela, la: number, lo: number, km: number): Promise<number | null> {
    const L = 128, n = 2 ** NIVEL_PERSONAS, [x, y] = enMundo(la, lo), celda = (VUELTA_KM * Math.cos((la * Math.PI) / 180)) / (n * L), r = km / celda, cx = x * n * L, cy = y * n * L;
    const t = new Map<string, Malla>(), pedidos: Promise<void>[] = [];
    for (let j = Math.floor((cy - r) / L); j <= Math.floor((cy + r) / L); j++) for (let i = Math.floor((cx - r) / L); i <= Math.floor((cx + r) / L); i++) pedidos.push(trae(NIVEL_PERSONAS, i, j).then((m) => { if (m) t.set(`${i}/${j}`, m); }));
    await Promise.all(pedidos);
    let suma = 0, hay = false;
    for (let j = Math.floor(cy - r); j <= Math.floor(cy + r); j++) for (let i = Math.floor(cx - r); i <= Math.floor(cx + r); i++) {
        const m = t.get(`${Math.floor(i / L)}/${Math.floor(j / L)}`), v = m?.v[(j % L) * L + (i % L)] ?? 0;
        if (v) hay = true;
        if (v < 2) continue;
        let dentro = 0;
        for (let b = 0; b < CUARTOS; b++) for (let a = 0; a < CUARTOS; a++) if (Math.hypot(i + (a + 0.5) / CUARTOS - cx, j + (b + 0.5) / CUARTOS - cy) <= r) dentro++;
        suma += (dentro / CUARTOS ** 2) * personasDeValor(v);
    }
    return hay ? suma : null;
}
/** «12 mil personas»: con dos cifras, que es lo que la estimación aguanta. Bajo cien solo se dice que son pocas. */
export function diceGente(n: number): string {
    if (n < 1) return "nadie";
    if (n < 100) return "menos de 100 personas";
    const p = 10 ** (Math.floor(Math.log10(n)) - 1), r = Math.round(n / p) * p, f = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 1 });
    return r >= 1e6 ? `${f.format(r / 1e6)} ${r === 1e6 ? "millón" : "millones"} de personas` : r >= 1e4 ? `${f.format(r / 1e3)} mil personas` : `${f.format(r)} personas`;
}
