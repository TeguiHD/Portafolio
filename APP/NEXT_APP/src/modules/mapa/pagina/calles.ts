/**
 * Una tesela lista para dibujar: un camino por cada clase de cosa, en las unidades de la tesela, y las líneas con nombre aparte para los
 * rótulos y para decir la esquina. Leerla y armar los caminos es una sola pasada.
 */
import { AREA, capas, LINEA, PUNTO, type Capa } from "../mvt";
import { MARCA, VIA } from "../clases";
import { entre } from "../mercator";

export const LADO = 4096;
export interface Linea { /** Nombre, número de ruta, clase (VIA) y marcas (MARCA). */ n: string; r: string; k: number; f: number; xy: Int32Array; largo: number; /** Entre qué x y qué y va. */ caja: readonly [number, number, number, number] }
export interface Sitio { n: string; k: number; r: number; c: number; x: number; y: number }
/** Por clase, y dentro de ella lo que va a ras, por puente o por túnel. */
export type Vias = (Path2D | undefined)[][];
export interface Dibujo {
    mar?: Path2D; agua?: Path2D; rio?: Path2D; estero?: Path2D;
    suelo: (Path2D | undefined)[]; vias: Vias;
    /** País, país en disputa, región, región en disputa. */
    limites: (Path2D | undefined)[];
    casas?: Path2D;
    lineas: Linea[]; rios: Linea[]; lugares: Sitio[]; puntos: Sitio[]; aguas: Sitio[]; numeros: Sitio[];
    /** Cuántos puntos guarda: es lo que ocupa. */
    puntas: number;
}

/**
 * Un área no se cierra a mano: al rellenar se cierra sola. Chrome recalcula los límites de todo el camino en cada `closePath`, y con los edificios de
 * una tesela eso era ocho de cada diez milisegundos de leerla.
 */
const agrega = (p: Path2D, c: Capa) => {
    const { xy, fines } = c;
    for (let t = 0, i = 0; t < c.trazos; t++) {
        const fin = fines[t]!;
        p.moveTo(xy[i]!, xy[i + 1]!);
        for (i += 2; i < fin; i += 2) p.lineTo(xy[i]!, xy[i + 1]!);
    }
};
function mide(l: Int32Array): Pick<Linea, "largo" | "caja"> {
    let largo = 0, x0 = l[0]!, x1 = x0, y0 = l[1]!, y1 = y0;
    for (let i = 2; i < l.length; i += 2) { const x = l[i]!, y = l[i + 1]!; largo += Math.hypot(x - l[i - 2]!, y - l[i - 1]!); if (x < x0) x0 = x; else if (x > x1) x1 = x; if (y < y0) y0 = y; else if (y > y1) y1 = y; }
    return { largo, caja: [x0, y0, x1, y1] };
}

export function prepara(b: Uint8Array): Dibujo {
    const d: Dibujo = { suelo: [], vias: [[], [], []], limites: [], lineas: [], rios: [], lugares: [], puntos: [], aguas: [], numeros: [], puntas: 0 };
    for (const c of capas(b, () => true)) {
        const K = c.clave("k"), N = c.clave("n"), R = c.clave("r"), F = c.clave("f"), C = c.clave("c"), D = c.clave("d");
        const num = (i: number) => Number(c.de(i) ?? 0), txt = (i: number) => String(c.de(i) ?? "");
        for (let i = 0; i < c.figuras; i++) {
            c.lee(i);
            d.puntas += c.largo / 2;
            const k = num(K), n = txt(N);
            const lineas = (a: Linea[], r = "") => { for (let t = 0, j = 0; t < c.trazos; t++) { const xy = c.xy.slice(j, c.fines[t]); j = c.fines[t]!; a.push({ n, r, k, f: num(F), xy, ...mide(xy) }); } };
            const sitio = (): Sitio => ({ n, k, r: num(R), c: num(C), x: c.xy[0]!, y: c.xy[1]! });
            if (c.nombre === "vias") { const f = num(F), donde = f & MARCA.puente ? 1 : f & MARCA.tunel ? 2 : 0; agrega((d.vias[donde]![k] ??= new Path2D()), c); if (n || c.de(R)) lineas(d.lineas, txt(R)); }
            else if (c.nombre === "rotulos") lineas(d.lineas, txt(R));
            else if (c.nombre === "agua") {
                if (c.tipo === AREA) agrega(k === 1 ? (d.mar ??= new Path2D()) : (d.agua ??= new Path2D()), c);
                else if (c.tipo === LINEA) { agrega(k === 3 ? (d.rio ??= new Path2D()) : (d.estero ??= new Path2D()), c); if (n) lineas(d.rios); }
                else if (n) d.aguas.push(sitio());
            }
            else if (c.nombre === "suelo") agrega((d.suelo[k] ??= new Path2D()), c);
            else if (c.nombre === "limites") agrega((d.limites[(k - 1) * 2 + (c.de(D) ? 1 : 0)] ??= new Path2D()), c);
            else if (c.nombre === "casas") agrega((d.casas ??= new Path2D()), c);
            else if (c.tipo === PUNTO && n) { if (c.nombre === "lugares") d.lugares.push(sitio()); else if (c.nombre === "numeros") for (let j = 0; j < c.largo; j += 2) d.numeros.push({ n, k: 0, r: 0, c: 0, x: c.xy[j]!, y: c.xy[j + 1]! }); }
            if (c.nombre === "puntos") d.puntos.push(sitio());
        }
    }
    return d;
}

/* Cómo se ve. Los anchos son píxeles según el nivel; entre dos niveles crecen parejo. */

type Escalera = readonly (readonly [z: number, px: number])[];
const ANCHO: Readonly<Record<number, Escalera>> = {
    [VIA.autopista]: [[5.5, 0.7], [8, 1.5], [11, 2.6], [13, 4], [15, 8], [16, 11], [17, 17], [18, 28], [19, 50]],
    [VIA.troncal]: [[5.5, 0.6], [8, 1.3], [11, 2.2], [13, 3.4], [15, 7.5], [16, 11], [17, 16], [18, 27], [19, 48]],
    [VIA.primaria]: [[7.5, 0.6], [9, 1], [11, 1.8], [13, 3.2], [15, 7], [16, 10.5], [17, 16], [18, 26], [19, 46]],
    [VIA.secundaria]: [[9.5, 0.6], [11, 1.2], [13, 2.6], [15, 6], [16, 9.5], [17, 15], [18, 24], [19, 42]],
    [VIA.terciaria]: [[10.5, 0.5], [12, 1], [13, 1.8], [15, 5], [16, 8.5], [17, 14], [18, 23], [19, 40]],
    [VIA.calle]: [[12.5, 0.5], [13.5, 0.9], [14.5, 2.2], [15, 3.6], [16, 7], [17, 12.5], [18, 21], [19, 38]],
    [VIA.servicio]: [[13.5, 0.4], [15, 1.4], [16, 3], [17, 6], [18, 11], [19, 20]],
    [VIA.peatonal]: [[13.5, 0.4], [15, 1.8], [16, 4], [17, 8], [18, 14], [19, 26]],
    [VIA.sendero]: [[14.5, 0.8], [16, 1.2], [18, 2.2], [19, 3]],
    [VIA.tren]: [[10.5, 0.6], [14, 1.1], [16, 1.6], [18, 3]],
    [VIA.transbordador]: [[8, 0.8], [16, 1.4]],
    [VIA.pista]: [[10.5, 1.5], [13, 6], [16, 40], [18, 130]],
};
/** Cero si todavía no se dibuja. */
export function ancho(k: number, z: number): number {
    const e = ANCHO[k];
    if (!e || z < e[0]![0]) return 0;
    const i = e.findIndex((p) => p[0] >= z);
    if (i <= 0) return i < 0 ? e.at(-1)![1] : e[0]![1];
    const [z0, a] = e[i - 1]!, [z1, b] = e[i]!;
    return a * (b / a) ** ((z - z0) / (z1 - z0));
}
/** Desde este ancho una calle lleva borde; más delgada es una sola raya, y va con el color que contrasta con la tierra. */
const CON_BORDE = 2.6;
export type Color = "mar" | "tierra" | "verde" | "via" | "calle" | "limite" | "borde" | "avenida" | "pista" | "casa" | "arena" | "hielo" | "salud" | "tren";
export type Paleta = Readonly<Record<Color, string>>;
const SUELOS: readonly (Color | null)[] = [null, "verde", "verde", "salud", "arena", "hielo", null, "calle", null];

/** Dibuja en las unidades de la tesela; `s` es cuántos píxeles mide cada una. */
export function pintaSuelo(c: CanvasRenderingContext2D, d: Dibujo, col: Paleta, z: number, sinVerde: boolean): void {
    // Una plaza dura se confunde con calle: solo de cerca. Relleno continuo: dos parques encimados no abren un hueco.
    SUELOS.forEach((k, i) => { const p = d.suelo[i]; if (p && k && !(sinVerde && k === "verde") && (i !== 7 || z >= 15)) { c.fillStyle = col[k]; c.globalAlpha = i === 7 ? 0.5 : 1; c.fill(p, "nonzero"); } });
    c.globalAlpha = 1;
}
export function pintaAgua(c: CanvasRenderingContext2D, d: Dibujo, col: Paleta, z: number, s: number): void {
    c.fillStyle = c.strokeStyle = col.mar; c.lineJoin = c.lineCap = "round";
    if (d.mar) c.fill(d.mar, "nonzero");
    if (d.agua) c.fill(d.agua, "nonzero");
    if (d.rio) { c.lineWidth = (z < 8 ? 0.7 : entre(1.2 * 1.5 ** (z - 12), 1.2, 9)) / s; c.stroke(d.rio); }
    if (d.estero && z >= 12) { c.lineWidth = entre(0.7 * 1.5 ** (z - 13), 0.7, 4) / s; c.stroke(d.estero); }
}
export function pintaCasas(c: CanvasRenderingContext2D, d: Dibujo, col: Paleta, z: number): void {
    if (!d.casas) return;
    c.globalAlpha = entre((z - 15.5) * 1.6, 0, 1); c.fillStyle = col.casa; c.fill(d.casas, "nonzero"); c.globalAlpha = 1;
}
/** De la menos a la más importante: en un cruce, la avenida queda encima. */
const ORDEN = [VIA.pista, VIA.sendero, VIA.peatonal, VIA.servicio, VIA.calle, VIA.terciaria, VIA.secundaria, VIA.primaria, VIA.troncal, VIA.autopista] as const;
export function pintaVias(c: CanvasRenderingContext2D, d: Dibujo, col: Paleta, z: number, s: number): void {
    c.lineJoin = "round"; c.lineCap = "round";
    const traza = (p: Path2D, color: string, px: number) => { c.strokeStyle = color; c.lineWidth = px / s; c.stroke(p); };
    const color = (k: number, a: number) => (k <= VIA.primaria ? (a < CON_BORDE ? col.via : k === VIA.primaria ? col.avenida : col.via) : a < CON_BORDE ? col.calle : k <= VIA.secundaria ? col.avenida : col.pista);
    const mide = (k: number) => { const a = ancho(k, z); return [a, a >= CON_BORDE && k !== VIA.sendero && k !== VIA.pista] as const; };
    const [rasas, puentes, tuneles] = d.vias as [Vias[number], Vias[number], Vias[number]];
    // Un túnel no se cruza con lo de arriba: va primero y apagado.
    c.globalAlpha = 0.45;
    for (const k of ORDEN) { const p = tuneles[k], [a, borde] = mide(k); if (p && a) { if (borde) traza(p, col.borde, a + 1.6); traza(p, color(k, a), a); } }
    c.globalAlpha = 1;
    for (const k of ORDEN) { const p = rasas[k], [a, borde] = mide(k); if (p && borde) traza(p, col.borde, a + (z >= 16 ? 2 : 1.6)); }
    for (const k of ORDEN) {
        const p = rasas[k], [a] = mide(k);
        if (!p || !a) continue;
        if (k === VIA.sendero) c.setLineDash([3 / s, 3 / s]);
        traza(p, k === VIA.sendero ? col.borde : k === VIA.pista ? col.borde : color(k, a), a);
        if (k === VIA.sendero) c.setLineDash([]);
    }
    for (const [k, l] of [[VIA.tren, col.tren], [VIA.transbordador, col.limite]] as const) for (const p of [rasas[k], puentes[k]]) { const a = ancho(k, z); if (!p || !a) continue; if (k === VIA.transbordador) c.setLineDash([5 / s, 4 / s]); else if (z >= 14) { c.lineCap = "butt"; c.setLineDash([9 / s, 5 / s]); } traza(p, l, a); c.setLineDash([]); c.lineCap = "round"; }
    // Un puente pasa por encima de lo que cruza: borde y relleno van juntos.
    for (const k of ORDEN) { const p = puentes[k], [a, borde] = mide(k); if (p && a && k !== VIA.sendero) { if (borde) { c.lineCap = "butt"; traza(p, col.borde, a + 2); c.lineCap = "round"; } traza(p, color(k, a), a); } }
}
export function pintaLimites(c: CanvasRenderingContext2D, d: Dibujo, col: Paleta, z: number, s: number): void {
    c.strokeStyle = col.limite; c.lineJoin = "round"; c.lineCap = "butt";
    // En disputa va cortado, como lo entrega la fuente: el mapa no toma partido.
    d.limites.forEach((p, i) => { if (!p || (i > 1 && z < 4.5)) return; c.lineWidth = (i > 1 ? 0.7 : entre(0.9 + (z - 3) * 0.12, 0.9, 2)) / s; if (i % 2) c.setLineDash([4 / s, 3 / s]); else if (i > 1 && z >= 8) c.setLineDash([6 / s, 3 / s]); c.stroke(p); c.setLineDash([]); });
}
