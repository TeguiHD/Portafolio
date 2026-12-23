import type { V3 } from "@/modules/barrio/kit";

/**
 * La cámara en perspectiva de la historia. Puro cálculo: lo usan el Worker que dibuja y la página, que pone los nombres de los
 * lugares encima del lienzo.
 */
export interface Camara {
    ojo: V3;
    mira: V3;
    /** Apertura vertical, en grados, para un lienzo apaisado. */
    fov: number;
    /** Corre la escena sin girar la cámara, en fracción del lienzo: deja sitio al texto (x a la derecha, y hacia arriba). */
    corre: readonly [number, number];
}
export const CERCA = 0.4, LEJOS = 160;

const resta = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cruz = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const punto = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unidad = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** Ejes de la cámara: hacia la derecha, hacia arriba y hacia quien mira. */
export function ejes(c: Camara): [V3, V3, V3] {
    const atras = unidad(resta(c.ojo, c.mira)), der = unidad(cruz([0, 1, 0], atras));
    return [der, cruz(atras, der), atras];
}

/** Matriz de vista y proyección (por columnas) para un lienzo de esa proporción (ancho / alto). */
export function matriz(c: Camara, aspecto: number): Float32Array {
    const [x, y, z] = ejes(c), f = 1 / Math.tan((c.fov * Math.PI) / 360), sx = f / aspecto;
    const tx = -punto(x, c.ojo), ty = -punto(y, c.ojo), tz = -punto(z, c.ojo);
    const a = (LEJOS + CERCA) / (CERCA - LEJOS), b = (2 * LEJOS * CERCA) / (CERCA - LEJOS), [cx, cy] = [c.corre[0] * 2, c.corre[1] * 2];
    // Tras dividir por w (que es −z), sumar cx·w corre la imagen entera.
    const fila = (i: 0 | 1 | 2) => [sx * x[i] - cx * z[i], f * y[i] - cy * z[i], a * z[i], -z[i]];
    return new Float32Array([...fila(0), ...fila(1), ...fila(2), sx * tx - cx * tz, f * ty - cy * tz, a * tz + b, -tz]);
}

/** Dónde cae un punto del mundo, en fracción del lienzo desde arriba a la izquierda, y si queda delante de la cámara. */
export function proyectar(m: Float32Array, p: V3): { x: number; y: number; delante: boolean } {
    const c = (i: number) => m[i] * p[0] + m[i + 4] * p[1] + m[i + 8] * p[2] + m[i + 12], w = c(3);
    return { x: 0.5 + c(0) / w / 2, y: 0.5 - c(1) / w / 2, delante: w > CERCA };
}

/** ¿Se ve algo de una esfera? Se usa para no dibujar lo que quedó atrás. */
export function seVe(m: Float32Array, p: V3, radio: number): boolean {
    for (const [fila, s] of [[0, 1], [0, -1], [1, 1], [1, -1]] as const) {
        const n = [0, 1, 2, 3].map((k) => m[k * 4 + 3] + s * m[k * 4 + fila]);
        if (n[0] * p[0] + n[1] * p[1] + n[2] * p[2] + n[3] < -radio * Math.hypot(n[0], n[1], n[2])) return false;
    }
    return m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15] > -radio;
}
