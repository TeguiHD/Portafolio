/**
 * Dónde queda cada celda del mapa de cambio: Chile continental repartido en celdas de 160 m, guardadas en archivos de 82 × 82 km. Funciones puras.
 * El punto no sale del equipo: solo se pide el archivo que lo contiene.
 */
import { aUtm, deUtm } from "../utm";

/** Celdas por lado de un archivo, y metros por lado de una celda. */
export const LADO = 512, PASO = 160;
/** Donde parte la cuadrícula, en metros UTM. Todo el sur, en los husos 18 y 19: el corte es el meridiano 72. */
const OESTE = 8480, NORTE = 5760, TESELA = LADO * PASO, PLANO = LADO * LADO;
const husoDe = (lon: number): number => (lon < -72 ? 18 : 19);

export interface Celda { /** Fila y columna desde el centro. */ f: number; c: number; /** Año en que se nota, aproximado. 0: no cambió. -1: sin dato. */ anio: number; /** De 0 a 1. */ seguro: number; /** Antes y ahora se ve construido. */ ciudad: boolean; /** Antes y ahora se ve como campo de cultivo. */ campo: boolean }
export interface Casilla { f: number; c: number; /** El archivo, sin extensión. */ tesela: string; /** Lugar dentro del archivo, por filas desde el noroeste. */ i: number }
export interface Cuadro { huso: number; /** Esquina de arriba a la izquierda, en metros UTM. */ x: number; y: number; radio: number }

/** El cuadro de celdas alrededor de un punto: 13 × 13 (2,08 km) con radio 6. */
export function cuadroDe(lat: number, lon: number, radio = 6): Cuadro {
    const huso = husoDe(lon), p = aUtm(lat, lon, huso, true), cx = Math.floor((p.x - OESTE) / PASO), cy = Math.floor((NORTE - p.y) / PASO);
    return { huso, x: OESTE + (cx - radio) * PASO, y: NORTE - (cy - radio) * PASO, radio };
}
export function casillas({ huso, x, y, radio }: Cuadro): Casilla[] {
    const n = 2 * radio + 1, L = n * PASO, sale: Casilla[] = [];
    // El corte es casi una línea derecha: si las cuatro esquinas quedan a un lado, el resto también.
    const cruza = [[x, y], [x + L, y], [x, y - L], [x + L, y - L]].some(([e, s]) => husoDe(deUtm(e!, s!, huso, true).lon) !== huso);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        let e = x + (i + 0.5) * PASO, s = y - (j + 0.5) * PASO, h = huso;
        // Una celda al otro lado del meridiano 72 está guardada en el huso vecino.
        const g = cruza ? deUtm(e, s, h, true) : null, suyo = g ? husoDe(g.lon) : h;
        if (g && suyo !== h) { const q = aUtm(g.lat, g.lon, suyo, true); e = q.x; s = q.y; h = suyo; }
        const w = OESTE + Math.floor((e - OESTE) / TESELA) * TESELA, o = NORTE - Math.floor((NORTE - s) / TESELA) * TESELA;
        sale.push({ f: j - radio, c: i - radio, tesela: `${h}-${w}-${o}`, i: Math.floor((o - s) / PASO) * LADO + Math.floor((e - w) / PASO) });
    }
    return sale;
}
/** Los archivos que hay que pedir para un punto: casi siempre uno, y hasta cuatro cerca de un borde. */
export const teselasDe = (l: readonly Casilla[]): string[] => [...new Set(l.map((c) => c.tesela))];
const NOMBRE = /^(18|19)-(-?\d{1,7})-(\d{1,8})$/;
/** La esquina de arriba a la izquierda de un archivo. */
export function esquinaDe(tesela: string): { huso: number; x: number; y: number } | null { const m = NOMBRE.exec(tesela); return m && { huso: Number(m[1]), x: Number(m[2]), y: Number(m[3]) }; }

/** Lo que se dibuja y lo que da los años: la celda que cambió con esta certeza o más. Es el corte más bajo con el que, en los lugares quietos con que se ajustó, 5 de cada 100 o menos salen como cambio. */
export const SEGURA = 0.9;
/** Una mancha tiene al menos cuatro celdas pegadas: 10 hectáreas. */
export const MINIMO = 4;
export const segura = (q: Pick<Celda, "anio" | "seguro">): boolean => q.anio > 0 && q.seguro >= SEGURA - 1e-9;

/** Tres planos de 512 × 512: qué cambio y en qué año (255, sin dato), qué tan seguro de 0 a 100, y qué había antes y ahora. */
export type Tesela = Uint8Array;
export const PESA = 3 * PLANO;
/** El año desde el que se cuenta. */
export const PRIMERO = 2017;
const CULTIVO = 4, CONSTRUIDO = 6;
export function lee(t: Tesela | null | undefined, i: number): Pick<Celda, "anio" | "seguro" | "campo" | "ciudad"> {
    const a = t ? t[i]! : 255;
    if (a === 255) return { anio: -1, seguro: 0, campo: false, ciudad: false };
    if (!(a >> 4)) return { anio: 0, seguro: 0, campo: false, ciudad: false };
    const s = t![2 * PLANO + i]!;
    return { anio: PRIMERO + (a & 15), seguro: t![PLANO + i]! / 100, campo: s >> 4 === CULTIVO && (s & 15) === CULTIVO, ciudad: s >> 4 === CONSTRUIDO && (s & 15) === CONSTRUIDO };
}
/**
 * Deja sin dibujar las manchas de menos de cuatro celdas seguras: puntos sueltos que casi nunca son un cambio. Siguen contando como dudosas.
 * Las que tocan el borde del archivo se dejan, porque pueden seguir en el de al lado.
 */
export function limpia(t: Tesela): Tesela {
    const visto = new Uint8Array(PLANO), corte = Math.round(SEGURA * 100), si = (i: number) => t[i] !== 255 && t[i]! >> 4 > 0 && t[PLANO + i]! >= corte;
    for (let i = 0; i < PLANO; i++) {
        if (visto[i] || !si(i)) continue;
        const l = [i]; let borde = false; visto[i] = 1;
        for (let k = 0; k < l.length; k++) {
            const f = Math.floor(l[k]! / LADO), c = l[k]! % LADO; if (f === 0 || c === 0 || f === LADO - 1 || c === LADO - 1) borde = true;
            for (let a = Math.max(0, f - 1); a <= Math.min(LADO - 1, f + 1); a++) for (let b = Math.max(0, c - 1); b <= Math.min(LADO - 1, c + 1); b++) { const j = a * LADO + b; if (!visto[j] && si(j)) { visto[j] = 1; l.push(j); } }
        }
        if (!borde && l.length < MINIMO) for (const j of l) t[PLANO + j] = corte - 1;
    }
    return t;
}
export const leeCuadro = (l: readonly Casilla[], abiertas: ReadonlyMap<string, Tesela | null>): Celda[] => l.map((q) => ({ f: q.f, c: q.c, ...lee(abiertas.get(q.tesela), q.i) }));
