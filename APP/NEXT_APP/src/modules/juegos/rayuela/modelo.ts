import { Taller } from "../comun/taller";
import { uno, type V3 } from "../comun/tresd";
import { ALTO, BORDE, DISTANCIA as D, greda, LADO, R, TABLA } from "./motor";

/** La cancha de rayuela, modelada por código en metros: el cajón con su lienza, las ampolletas, la cerca, los álamos y el tejo. */
export const M = { tierra: 0, greda: 1, tabla: 2, lienza: 3, estaca: 4, tejo: 5, cara: 6, poste: 7, ampolleta: 8, cable: 9, alamo: 10, tronco: 11, vaso: 12, jugo: 13 } as const;
/** Postes con ampolletas, de atrás hacia el cajón. */
export const POSTES: readonly [number, number][] = [[-2.7, -1.5], [2.7, -1.5], [-2.7, 6.8], [2.7, 6.8], [-2.7, 15.3], [2.7, 15.3]];
const ALTURA = 2.7, UP: V3 = [0, 0, 1];
/** Las ampolletas cuelgan en curva de poste a poste. */
function guirnaldas(): { cables: [V3, V3][]; luces: V3[] } {
    const cables: [V3, V3][] = [], luces: V3[] = [];
    for (const [a, b, n] of [[0, 2, 9], [1, 3, 9], [2, 4, 9], [3, 5, 9], [4, 5, 7]] as const) {
        const [p, q] = [POSTES[a]!, POSTES[b]!], en = (k: number): V3 => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, ALTURA - 0.05 - 0.42 * 4 * k * (1 - k)];
        for (let i = 0; i < 16; i++) cables.push([en(i / 16), en((i + 1) / 16)]);
        for (let i = 1; i <= n; i++) { const c = en(i / (n + 1)); luces.push([c[0], c[1], c[2] - 0.075]); }
    }
    return { cables, luces };
}
const { cables, luces } = guirnaldas();

export function cancha(): Float32Array {
    const t = new Taller(), g = 0.05, L = LADO, y0 = D - L, y1 = D + L, z0 = greda(y0), z1 = greda(y1), sobre = 0.014;
    t.cuad([-60, -14, 0], [60, -14, 0], [60, 90, 0], [-60, 90, 0], M.tierra, UP);
    // La greda y sus cuatro tablas: la de atrás es alta, ataja lo que viene largo.
    t.cuad([-L, y0, z0], [L, y0, z0], [L, y1, z1], [-L, y1, z1], M.greda, uno([0, -0.16, 1]));
    t.caja(-L - g, L + g, y0 - g, y0, 0, BORDE + sobre, M.tabla, 0.006); t.caja(-L - g, L + g, y1, y1 + g, 0, z1 + TABLA, M.tabla, 0.008);
    for (const s of [-1, 1]) {
        const a = s * L, b = s * (L + g), h0 = z0 + sobre, h1 = z1 + sobre + 0.05;
        t.cuad([a, y0, z0 - 0.03], [a, y1, z1 - 0.03], [a, y1, h1], [a, y0, h0], M.tabla, [-s, 0, 0]); t.cuad([b, y0, 0], [b, y1, 0], [b, y1, h1], [b, y0, h0], M.tabla, [s, 0, 0]); t.cuad([a, y0, h0], [b, y0, h0], [b, y1, h1], [a, y1, h1], M.tabla, UP);
        t.caja(s * (L + 0.1) - 0.017, s * (L + 0.1) + 0.017, D - 0.017, D + 0.017, 0, greda(D) + 0.085, M.estaca, 0.004);
    }
    // La lienza: un tubo a lo ancho; el sombreador lo engrosa de lejos para que no se pierda.
    const lz = greda(D) + 0.013, lx = L + 0.1;
    for (let i = 0; i < 24; i++) for (let k = 0; k < 8; k++) { const x = (j: number) => -lx + (2 * lx * j) / 24, n = (j: number): V3 => { const q = (Math.PI * 2 * j) / 8; return [0, Math.cos(q), Math.sin(q)]; }; for (const [j, q] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) t.v([x(i + j), D, lz], n(k + q), M.lienza); }
    for (const [x, y] of POSTES) t.torno([{ z: 0, rx: 0.055, ry: 0.055, m: M.poste, x, y }, { z: ALTURA, rx: 0.042, ry: 0.042, m: M.poste, x, y, filo: true }], 9);
    for (const [a, b] of cables) { const r = 0.006, d = uno([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), l: V3 = uno([-d[1], d[0], 0]); for (const [u, w] of [[[0, 0, r], [l[0] * r, l[1] * r, -r]], [[l[0] * r, l[1] * r, -r], [-l[0] * r, -l[1] * r, -r]], [[-l[0] * r, -l[1] * r, -r], [0, 0, r]]] as [V3, V3][]) t.cuad([a[0] + u[0], a[1] + u[1], a[2] + u[2]], [b[0] + u[0], b[1] + u[1], b[2] + u[2]], [b[0] + w[0], b[1] + w[1], b[2] + w[2]], [a[0] + w[0], a[1] + w[1], a[2] + w[2]], M.cable, UP); }
    luces.forEach((c, i) => { t.pieza = i; t.torno([{ z: c[2] - 0.045, rx: 0.012, ry: 0.012, m: M.ampolleta, x: c[0], y: c[1] }, { z: c[2] - 0.02, rx: 0.035, ry: 0.035, m: M.ampolleta, x: c[0], y: c[1] }, { z: c[2] + 0.015, rx: 0.03, ry: 0.03, m: M.ampolleta, x: c[0], y: c[1] }, { z: c[2] + 0.045, rx: 0.014, ry: 0.014, m: M.cable, x: c[0], y: c[1], filo: true }, { z: c[2] + 0.08, rx: 0.012, ry: 0.012, m: M.cable, x: c[0], y: c[1] }], 9); }); t.pieza = 0;
    // La cerca del fondo, una banca y dos vasos de mote con huesillo.
    for (let x = -12; x <= 12; x += 1.5) t.caja(x - 0.055, x + 0.055, 18.95, 19.05, 0, 1.15 + 0.06 * Math.sin(x * 7), M.poste);
    for (const z of [0.45, 0.88]) t.caja(-12.4, 12.4, 18.9, 18.95, z, z + 0.11, M.poste);
    t.caja(-2.35, -1.95, 12.6, 14.5, 0.42, 0.47, M.poste, 0.01); for (const y of [12.8, 14.3]) t.caja(-2.32, -1.98, y - 0.04, y + 0.04, 0, 0.42, M.poste);
    for (const [x, y] of [[-2.12, 13.2], [-2.2, 13.42]] as const) { t.torno([{ z: 0.47, rx: 0.03, ry: 0.03, m: M.jugo, x, y }, { z: 0.575, rx: 0.038, ry: 0.038, m: M.vaso, x, y, filo: true }, { z: 0.605, rx: 0.04, ry: 0.04, m: M.vaso, x, y }], 14); }
    // Los álamos: dos hileras que dejan ver la cordillera entre medio.
    let s = 7; const azar = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 22; i++) {
        const lado = i % 2 ? 1 : -1, x = lado * (4.6 + Math.floor(i / 2) * 1.75 + azar() * 0.7), y = 25 + azar() * 5 + Math.floor(i / 2) * 0.9, h = 6.6 + azar() * 3.4; t.pieza = i;
        t.torno([{ z: 0, rx: 0.12, ry: 0.12, m: M.tronco, x, y }, { z: 1.4, rx: 0.1, ry: 0.1, m: M.tronco, x, y }], 6); t.esfera([x, y, h / 2 + 0.9], [0.62 + azar() * 0.25, 0.62 + azar() * 0.2, h / 2], M.alamo, 10, 9);
    }
    return new Float32Array(t.d);
}

/** El tejo, centrado en el origen y con sus cantos matados. */
export function tejo(): Float32Array {
    const t = new Taller(), h = ALTO / 2, c = 0.0045;
    t.torno([{ z: -h, rx: R - c, ry: R - c, m: M.tejo, filo: true }, { z: -h + c, rx: R, ry: R, m: M.tejo, filo: true }, { z: h - c, rx: R, ry: R, m: M.tejo, filo: true }, { z: h, rx: R - c, ry: R - c, m: M.cara, filo: true }], 36);
    return new Float32Array(t.d);
}
