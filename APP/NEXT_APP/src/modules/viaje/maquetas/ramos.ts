import { C, papel, type Kit, type V3 } from "@/modules/barrio/kit";

const { sin, cos, PI } = Math;
/** Los ramos que se pueden elegir en la historia. El color es el del hilo de luz que lleva el pedido. */
export const RAMOS = [
    { id: "girasoles", nombre: "Girasoles", color: 0xffb81f },
    { id: "rosas", nombre: "Rosas", color: 0xff4560 },
    { id: "lirios", nombre: "Lirios", color: 0xf59bd0 },
] as const;
export type Ramo = 0 | 1 | 2;

/** Hacia dónde miran las flores: al frente y un poco arriba, entre la calle y el costado abierto. */
const FRENTE: V3 = [0.62, 0.42, 0.66];
const largo = Math.hypot(...FRENTE), F: V3 = [FRENTE[0] / largo, FRENTE[1] / largo, FRENTE[2] / largo];
const D: V3 = (() => { const l = Math.hypot(F[2], F[0]); return [F[2] / l, 0, -F[0] / l]; })();
const A: V3 = [F[1] * D[2] - F[2] * D[1], F[2] * D[0] - F[0] * D[2], F[0] * D[1] - F[1] * D[0]];

/** Una flor de radio r que mira al frente de la escena. */
export function flor(k: Kit, tipo: Ramo, x: number, y: number, z: number, r: number, detalle = 1) {
    k.local([x, y, z], D, A, F, () => {
        if (tipo === 0) {
            const n = detalle ? 10 : 7;
            for (const [vuelta, d] of (detalle ? [[0, 1], [PI / n, 0.8]] : [[0, 1]]) as [number, number][]) for (let i = 0; i < n; i++) {
                const a = vuelta + (i * 2 * PI) / n, b = 0.3;
                const en = (t: number, q: number, h: number): V3 => [cos(a + t) * q * r, sin(a + t) * q * r, h * r];
                k.cara([en(-b, 0.42, 0.1), en(-b * 0.7, d * 0.8, 0.16), en(0, d, 0.04), en(b * 0.7, d * 0.8, 0.16), en(b, 0.42, 0.1)], papel(vuelta ? 0xffc93a : 0xf7a313), [0, 0, 1]);
            }
            k.bola(0, 0, 0.12 * r, 0.44 * r, 0.44 * r, 0.2 * r, 0x5b3218, 8, 4);
            if (detalle) k.bola(0, 0, 0.24 * r, 0.24 * r, 0.24 * r, 0.14 * r, 0x7c4a20, 7, 3);
        } else if (tipo === 1) {
            k.bola(0, 0, 0, 0.72 * r, 0.7 * r, 0.6 * r, 0xb81a34, 7, 4, 0.1);
            for (let i = 0; i < (detalle ? 5 : 3); i++) { const a = i * 2.4; k.bola(cos(a) * 0.34 * r, sin(a) * 0.34 * r, 0.32 * r, 0.42 * r, 0.42 * r, 0.3 * r, papel([0xe32744, 0xd01f3b, 0xf04a5e][i % 3]), 6, 3, 0.12); }
            k.bola(0, 0, 0.56 * r, 0.24 * r, 0.24 * r, 0.16 * r, papel(0xff7381), 6, 3);
        } else {
            for (let i = 0; i < 6; i++) {
                const a = (i * PI) / 3 + (i % 2 ? 0.05 : 0), h = i % 2 ? 0.26 : 0.16;
                const en = (t: number, q: number, u: number): V3 => [cos(a + t) * q * r, sin(a + t) * q * r, u * r];
                k.cara([en(0, 0.06, 0.02), en(-0.42, 0.55, h), en(0, 1.04, h * 1.5), en(0.42, 0.55, h)], papel(i % 2 ? 0xffd9ec : 0xf7a2cf), [0, 0, 1]);
                if (detalle) k.tubo([0, 0, 0.05 * r], en(0.2, 0.3, 0.42), 0.02 * r, C.oro, 3, 0.03 * r, false);
            }
        }
    });
}

const LUGARES: [number, number, number][] = [[0, 0.98, 0], [-0.25, 0.84, 0.1], [0.25, 0.86, 0.1], [0, 0.76, 0.24], [-0.13, 1.04, -0.12], [0.18, 1.06, -0.1], [-0.33, 0.7, 0.16], [0.33, 0.69, 0.16]];
const TAMANO = [0.23, 0.17, 0.22] as const;
/** El papel kraft, con las hojas que asoman. */
export function papelDelRamo(k: Kit, x: number, y: number, z: number, s = 1) {
    k.tubo([x, y, z], [x, y + 0.62 * s, z], 0.07 * s, 0xc9995f, 9, 0.33 * s, false);
    k.tubo([x, y + 0.5 * s, z], [x, y + 0.72 * s, z], 0.285 * s, 0xe3b981, 9, 0.4 * s, false);
    for (let i = 0; i < 6; i++) { const a = i * 1.05; k.bola(x + cos(a) * 0.24 * s, y + 0.7 * s, z + sin(a) * 0.24 * s, 0.15 * s, 0.13 * s, 0.15 * s, i % 2 ? C.hoja : C.hojaClara, 5, 3, 0.4); }
}
export function cintaDelRamo(k: Kit, tipo: Ramo, x: number, y: number, z: number, s = 1) {
    const cinta = [0x1b6d68, 0xffedc9, 0x7d4bb0][tipo];
    k.cil(x, y + 0.2 * s, z, 0.155 * s, 0.07 * s, cinta, 9);
    for (const l of [-1, 1]) k.bola(x + l * 0.1 * s * D[0] + 0.14 * s * F[0], y + 0.22 * s, z + l * 0.1 * s * D[2] + 0.14 * s * F[2], 0.085 * s, 0.05 * s, 0.05 * s, cinta, 6, 3);
}
/** Las flores del ramo, todas o solo las que se nombran (0 a 7). */
export function floresDelRamo(k: Kit, tipo: Ramo, x: number, y: number, z: number, s = 1, detalle = 1, cuales?: number[]) {
    for (const [u, v, w] of cuales ? cuales.map((i) => LUGARES[i]) : detalle ? LUGARES : LUGARES.slice(0, 5)) flor(k, tipo, x + (u * D[0] + w * F[0]) * s, y + v * s, z + (u * D[2] + w * F[2]) * s, TAMANO[tipo] * s, detalle);
}
/** Un ramo envuelto en papel kraft con cinta. (x, y, z) es la punta de abajo; `s` lo agranda. */
export function ramo(k: Kit, tipo: Ramo, x: number, y: number, z: number, s = 1, detalle = 1) {
    papelDelRamo(k, x, y, z, s); cintaDelRamo(k, tipo, x, y, z, s); floresDelRamo(k, tipo, x, y, z, s, detalle);
}
