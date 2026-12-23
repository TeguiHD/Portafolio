import { uno, type V3 } from "../comun/tresd";

/**
 * Las piezas del dudo, modeladas por código. Una unidad son diez centímetros. Ocho números por vértice: posición, normal,
 * material y nada (para usar el mismo formato que los otros juegos).
 */
export const M = { mesa: 0, dado: 1, cuero: 2, forro: 3, canto: 4, pared: 5 } as const;
/** Medio lado de un dado, y el cacho: radio de la boca, radio del fondo y alto. */
export const DADO = 0.125, BOCA = 0.53, FONDO = 0.41, ALTO = 1.08;

/** Un cubo de cantos redondeados: cada cara es una rejilla que se empuja hacia una esfera en las orillas. */
export function dado(): Float32Array {
    const d: number[] = [], h = DADO, r = h * 0.34, n = 7, q = (i: number) => { const t = (i / n) * 2 - 1; return h * Math.sign(t) * Math.abs(t) ** 0.62; };
    const punto = (eje: number, s: number, a: number, b: number): [V3, V3] => {
        const p: V3 = [0, 0, 0]; p[eje] = s * h; p[(eje + 1) % 3] = a; p[(eje + 2) % 3] = b;
        const dentro = p.map((v) => Math.max(-h + r, Math.min(h - r, v))) as V3, g = uno([p[0] - dentro[0], p[1] - dentro[1], p[2] - dentro[2]]);
        return [[dentro[0] + g[0] * r, dentro[1] + g[1] * r, dentro[2] + g[2] * r], g];
    };
    for (let eje = 0; eje < 3; eje++) for (const s of [-1, 1]) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++)
        for (const [a, b] of s > 0 ? [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const : [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]] as const) { const [p, g] = punto(eje, s, q(i + a), q(j + b)); d.push(...p, ...g, M.dado, 0); }
    return new Float32Array(d);
}

/** El cacho boca abajo: cuero por fuera, forro por dentro. La boca queda en z = 0. */
export function cacho(): Float32Array {
    const d: number[] = [], L = 56, T = Math.PI * 2;
    const falda = (z0: number, r0: number, z1: number, r1: number, m: number, hacia: 1 | -1, ablanda = 0) => {
        for (let k = 0; k < L; k++) {
            const v = (kk: number, z: number, r: number, arriba: number) => { const a = (T * kk) / L, c = Math.cos(a), s = Math.sin(a), dz = z1 - z0, dr = r1 - r0, g = uno([c * dz * hacia, s * dz * hacia, -dr * hacia + ablanda * arriba]); d.push(c * r, s * r, z, ...g, m, 0); };
            for (const [a, b] of hacia > 0 ? [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const : [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]] as const) v(k + a, b ? z1 : z0, b ? r1 : r0, b);
        }
    };
    const g = 0.05, r = (z: number) => BOCA + (FONDO - BOCA) * (z / ALTO);
    // El borde de la boca, un cordón cosido; el cuerpo, apenas abombado; y el fondo con su canto matado.
    falda(0, r(0) - g, 0.0001, r(0) + 0.012, M.canto, -1); falda(0, r(0) + 0.012, 0.045, r(0.045) + 0.024, M.canto, 1); falda(0.045, r(0.045) + 0.024, 0.1, r(0.1), M.canto, 1);
    const pisos = 8; for (let i = 0; i < pisos; i++) { const z = (k: number) => 0.1 + ((ALTO - 0.16) * k) / pisos, b = (k: number) => r(z(k)) + 0.02 * Math.sin((Math.PI * k) / pisos); falda(z(i), b(i), z(i + 1), b(i + 1), M.cuero, 1); }
    falda(ALTO - 0.06, r(ALTO - 0.06), ALTO - 0.015, r(ALTO) - 0.02, M.cuero, 1, 0.5); falda(ALTO - 0.015, r(ALTO) - 0.02, ALTO, r(ALTO) - 0.07, M.cuero, 1, 0.8); falda(ALTO, r(ALTO) - 0.07, ALTO + 0.0001, 0.001, M.cuero, 1);
    falda(0, r(0) - g, ALTO - 0.09, r(ALTO) - g, M.forro, -1); falda(ALTO - 0.09, r(ALTO) - g, ALTO - 0.0899, 0.001, M.forro, -1);
    return new Float32Array(d);
}
/** La mesa: un plano grande; las tablas y el mantel los dibuja el sombreador. */
export function mesa(): Float32Array {
    const s = 16, d: number[] = []; for (const [x, y] of [[-s, -s], [s, -s], [s, s], [-s, -s], [s, s], [-s, s]] as const) d.push(x, y, 0, 0, 0, 1, M.mesa, 0);
    return new Float32Array(d);
}
