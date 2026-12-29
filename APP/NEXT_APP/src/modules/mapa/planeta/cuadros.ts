import type { Minuto } from "../tipos";

/** Los satélites que ven fuego, en el orden en que los numeran los cuadros. */
export const SATELITES = ["NOAA-20", "NOAA-21", "Terra", "Aqua"] as const;

/**
 * Setenta mil focos al día no caben en un teléfono. Se entregan resumidos según cuánto se ve: de lejos, celdas con cuántos focos hubo y cuándo fue el
 * último; de cerca, cada foco con su satélite, su hora y su potencia. Cada nivel se parte en cuadros y solo se bajan los que están a la vista.
 */
export const NIVELES = [
    { hasta: 3, paso: .5, lado: 360 },
    { hasta: 6, paso: .2, lado: 20 },
    { hasta: 8, paso: .05, lado: 5 },
    { hasta: 24, paso: 0, lado: 2.5 },
] as const;
export const nivelDe = (zoom: number) => Math.max(0, NIVELES.findIndex((n) => zoom < n.hasta + 1));
export const DIA = 1440;

/** Los cuadros que toca una vista (oeste, sur, este, norte). Cruza el antimeridiano si el oeste queda a la derecha del este. */
export function cuadrosDe(nivel: number, [o, s, e, n]: readonly [number, number, number, number]): string[] {
    const { lado } = NIVELES[nivel]!; if (lado === 360) return ["0-0"]; const cols = Math.round(360 / lado), filas = Math.round(180 / lado), a = Math.floor((o + 180) / lado), b = Math.floor(((e < o ? e + 360 : e) + 180) / lado), sale: string[] = [];
    for (let f = Math.max(0, Math.floor((s + 90) / lado)); f <= Math.min(filas - 1, Math.floor((n + 90) / lado)); f++) for (let c = a; c <= Math.min(b, a + cols - 1); c++) sale.push(`${f}-${((c % cols) + cols) % cols}`);
    return sale;
}

/** Celdas de un cuadro: `c` va en saltos desde la anterior (fila × ancho + columna, desde la esquina suroeste del cuadro). */
export interface Celdas {
    /** Focos, potencia mayor (MW), edad del más nuevo en decenas de minutos y qué satélite lo vio. */
    c: number[]; n: number[]; p: number[]; e: number[]; s: number[];
}
/** Foco por foco. `la` en saltos y `lo` directo, en milésimas de grado desde la esquina suroeste; `i` apunta a la pasada (hora y satélite); `q` 1 baja, 2 media, 3 alta. */
export interface Sueltos { pasadas: [min: Minuto, sat: number][]; la: number[]; lo: number[]; i: number[]; p: number[]; q: number[] }
/** Para dibujar: devuelve cada celda con su centro. */
export function* celdas(nivel: number, cuadro: string, o: Celdas): Generator<{ la: number; lo: number; n: number; p: number; min: number; sat: number }> {
    const { paso, lado } = NIVELES[nivel]!, [a, b] = cuadro.split("-").map(Number) as [number, number], ancho = Math.round(lado / paso); let c = 0;
    for (let i = 0; i < o.c.length; i++) { c += o.c[i]!; yield { la: -90 + a * lado + (Math.floor(c / ancho) + .5) * paso, lo: -180 + b * lado + (c % ancho + .5) * paso, n: o.n[i]!, p: o.p[i]!, min: 10 * o.e[i]!, sat: o.s[i]! }; }
}
export function* sueltos(nivel: number, cuadro: string, o: Sueltos): Generator<{ la: number; lo: number; t: Minuto; sat: number; p: number; q: number }> {
    const { lado } = NIVELES[nivel]!, [a, b] = cuadro.split("-").map(Number) as [number, number]; let y = 0;
    for (let i = 0; i < o.la.length; i++) { y += o.la[i]!; const [t, sat] = o.pasadas[o.i[i]!]!; yield { la: -90 + a * lado + y / 1000, lo: -180 + b * lado + o.lo[i]! / 1000, t, sat, p: o.p[i]!, q: o.q[i]! }; }
}
