/**
 * La proyección (Mercator web) y la cámara. El mundo mide 1 × 1: x va de 0 en los 180° oeste a 1 en los 180° este, y crece hacia el este; y va
 * de 0 al norte a 1 al sur. No supone ningún país: pasada la línea de cambio de fecha se sigue derecho a la otra orilla.
 */
export type Punto = readonly [la: number, lo: number];
/** Más allá, Mercator estira los polos sin fin. Es donde el mundo queda cuadrado. */
export const LAT_MAXIMA = 85.0511287798;
export const VUELTA_M = 40_075_016.686;

export const entre = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export function proyecta(la: number, lo: number): [number, number] {
    const f = (entre(la, -LAT_MAXIMA, LAT_MAXIMA) * Math.PI) / 180;
    return [(lo + 180) / 360, (1 - Math.asinh(Math.tan(f)) / Math.PI) / 2];
}
export const desproyecta = (x: number, y: number): [number, number] => [(Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI, x * 360 - 180];
/** La misma x dentro de la vuelta: 1,02 es 0,02. */
export const enVuelta = (x: number) => x - Math.floor(x);
/** El mundo se repite hacia los lados: la copia de `x` que queda más cerca de `centro`. */
export const cercaDe = (x: number, centro: number) => x + Math.round(centro - x);

export class Camara {
    constructor(public x = 0.5, public y = 0.5, public z = 2, public w = 0, public h = 0) {}

    /** Píxeles por vuelta al mundo. */
    get escala(): number { return 256 * 2 ** this.z; }
    aPantalla(la: number, lo: number): [number, number] {
        const [x, y] = proyecta(la, lo), e = this.escala;
        return [(cercaDe(x, this.x) - this.x) * e + this.w / 2, (y - this.y) * e + this.h / 2];
    }
    aMundo(px: number, py: number): [number, number] {
        const e = this.escala;
        return desproyecta(enVuelta(this.x + (px - this.w / 2) / e), entre(this.y + (py - this.h / 2) / e, 0, 1));
    }
    /** Cuántos metros mide un píxel en el centro. */
    get metros(): number { return (VUELTA_M * Math.cos((desproyecta(this.x, this.y)[0] * Math.PI) / 180)) / this.escala; }
    /** Lo más lejos que se puede ir sin que sobre pantalla arriba y abajo del mundo. */
    get zMinimo(): number { return Math.max(1, Math.log2(Math.max(1, this.h) / 256)); }
    /** Hacia los lados no hay fin; hacia los polos, sí. */
    acota(): void {
        this.x = enVuelta(this.x);
        const medio = Math.min(0.5, this.h / 2 / this.escala);
        this.y = entre(this.y, medio, 1 - medio);
    }
    copia(): Camara { return new Camara(this.x, this.y, this.z, this.w, this.h); }
}

export interface Lugar { /** Clave de la tesela, ya dentro del mundo. */ z: number; x: number; y: number; /** Columna sin dar la vuelta: dónde se dibuja. */ X: number }
/** Las teselas de nivel `Z` que tocan la pantalla más `orilla` (fracción a cada lado), de la más cercana al centro a la más lejana. */
export function teselasDe(c: Camara, Z: number, orilla = 0): Lugar[] {
    const n = 2 ** Z, e = c.escala, mw = (c.w * (0.5 + orilla)) / e, mh = (c.h * (0.5 + orilla)) / e, salida: Lugar[] = [];
    // Un borde que cae justo en el corte no alcanza a mostrar la tesela siguiente.
    const y0 = Math.max(0, Math.floor((c.y - mh) * n)), y1 = Math.min(n - 1, Math.ceil((c.y + mh) * n) - 1), x0 = Math.floor((c.x - mw) * n), x1 = Math.ceil((c.x + mw) * n) - 1;
    for (let y = y0; y <= y1; y++) for (let X = x0; X <= x1; X++) salida.push({ z: Z, x: ((X % n) + n) % n, y, X });
    const lejos = (t: Lugar) => Math.hypot((t.X + 0.5) / n - c.x, (t.y + 0.5) / n - c.y);
    return salida.sort((a, b) => lejos(a) - lejos(b));
}
