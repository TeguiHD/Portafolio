import { C, emite, type Kit } from "../../barrio/kit";
import { AUXILIO, barro, bruma, casa, cauce, isla, llama, loma, nube, PELIGRO, pino, roca } from "./piezas";
import { COSAS } from "./cosas";
import { MANUAL } from "./manual";
import { PASOS } from "./pasos";

/** Lo que se ve de cada situación. scripts/emergencia/escenas.mjs las dibuja una vez y la página muestra la imagen. */
export const ESCENAS: Record<string, (k: Kit) => void> = {
    temblor(k) {
        isla(k, 3); casa(k, -0.5, -0.5, 0.06, { ancho: 2.8 });
        // La grieta del muro y la del suelo.
        for (const [a, b] of [[[-0.1, 1.42], [0.12, 1.12]], [[0.12, 1.12], [-0.02, 0.86]], [[-0.02, 0.86], [0.16, 0.5]], [[0.16, 0.5], [0.06, 0.06]]] as const) k.viga([a[0] - 0.55, a[1], 0.52], [b[0] - 0.55, b[1], 0.53], 0.05, 0.09, C.negro);
        const g: [number, number][] = [[-2.6, 1.9], [-1.5, 1.6], [-0.8, 2.05], [0.3, 1.7], [1.2, 2.1], [2.6, 1.5]];
        g.slice(1).forEach((b, i) => { const a = g[i]!; k.viga([a[0], 0.012, a[1]], [b[0], 0.012, b[1]], 0.17, 0.02, 0x3a2a20); });
        for (const [x, z, s] of [[1.4, 0.9, 1], [1.75, 0.35, 0.7], [1.1, 1.3, 0.6], [-2.1, 0.9, 0.7]] as const) { k.sombra(x, z, 0.3 * s, 0.26 * s, 0.6); k.girar(x, 0.09 * s, z, x * 2, () => k.caja(0, 0, 0, 0.42 * s, 0.14 * s, 0.26 * s, C.teja)); }
        k.tubo([2.1, 0, -1.5], [2.62, 3, -1.1], 0.09, C.madera, 7, 0.07); k.viga([2.2, 2.6, -1.55], [2.86, 2.72, -0.6], 0.1, 0.1, C.madera);
    },
    fuego(k) {
        isla(k, 3); pino(k, -1.9, -1.6, 2.7); pino(k, -0.5, -2.1, 2.3, 0x3d5a35); pino(k, -2.1, 0.1, 2.1, 0x5a4a30);
        for (const [x, z, s] of [[-1.9, -0.9, 1.5], [-0.7, -1.5, 1.3], [-2.2, 0.5, 1.05], [-1.1, -0.3, 0.8]] as const) llama(k, x, 0, z, s);
        nube(k, -1.6, 2.5, -1.6, 1.15, 0x6d6a6c, 5); casa(k, 1.3, 0.6, 0.1, { ancho: 1.9, fondo: 1.6, alto: 1.25 });
    },
    rio(k) {
        isla(k, 3); cauce(k, 3, 0.8, 2.1, barro);
        for (const [x, z, r] of [[-1.6, 0.6, 0.42], [-0.3, 1.2, 0.34], [0.9, 0.5, 0.5], [1.9, 1.1, 0.3], [0.2, 0.2, 0.24]] as const) roca(k, x, z, r, 0x776a5c);
        k.tubo([-1.3, 0.16, 1.5], [0.7, 0.24, 0.9], 0.14, C.tronco, 7, 0.1); k.tubo([-0.3, 0.2, 1.2], [-0.1, 0.6, 1.5], 0.05, C.tronco, 5, 0.02);
        casa(k, -0.9, -1.7, 0, { ancho: 1.9, fondo: 1.4, alto: 1.2 }); k.persona(1.5, -1.5, 0.5, { ropa: C.miel, brazos: [2.6, 0.3] }); pino(k, 2.3, -2.2, 1.8);
    },
    volcan(k) {
        isla(k, 3); const y = 3; k.sombra(0, 0, 2.6, 2.5, 0.5);
        k.tubo([-0.2, 0, -0.5], [-0.2, y, -0.5], 2.35, 0x5f554f, 13, 0.52, false); k.tubo([-0.2, y * 0.66, -0.5], [-0.2, y + 0.01, -0.5], 1.16, C.blanco, 13, 0.535, false); k.cil(-0.2, y - 0.05, -0.5, 0.47, 0.08, emite(0xff6a26, 1), 12);
        k.sinSombra(() => { for (const [a, l] of [[0.5, 0.62], [1.15, 0.46], [0.02, 0.34]] as const) for (let i = 0; i < 5; i++) { const t = (l * i) / 5, u = (l * (i + 1)) / 5, r = (h: number) => 2.39 - 1.85 * (1 - h), p = (h: number, d: number): [number, number, number] => [-0.2 + r(h) * Math.sin(a + d), y * (1 - h), -0.5 + r(h) * Math.cos(a + d)]; k.viga(p(t, 0.05 * Math.sin(i)), p(u, 0.05 * Math.sin(i + 1)), 0.2, 0.09, emite(0xff5a22, 0.9)); } });
        nube(k, -0.2, y + 0.35, -0.5, 1.45, 0x77747a, 5, 0.3, 0.55); pino(k, 2.3, 1.7, 1.1); pino(k, 1.8, 2.3, 0.9); casa(k, -1.9, 2.1, 0, { ancho: 0.9, fondo: 0.7, alto: 0.6 });
    },
    humo(k) {
        isla(k, 3); casa(k, 0, -0.3, 0, { ancho: 2.9, fondo: 2.2, vidrio: 0x27455a });
        for (const [x, y, z, s] of [[-2.1, 0.5, 1.5, 1.05], [-1.7, 2.9, 0.5, 1.25], [1.5, 0.45, 2.1, 1.15], [2.3, 2.3, 0.2, 1.05], [0, 0.35, 2.5, 0.75]] as const) bruma(k, x, y, z, s);
    },
    herido(k) {
        isla(k, 2.6, emite(C.losa, 0, 4), 0x9c8f7d);
        k.sombra(-0.2, 0.5, 1.3, 0.55, 0.7); k.caja(-0.2, 0.05, 0.5, 2.5, 0.1, 0.95, C.zincClaro, 0.04);
        // Tendida de espaldas, con la cabeza a la izquierda.
        k.local([-1.05, 0.26, 0.5], [0, 0, 1], [1, 0, 0], [0, 1, 0], () => { k.tubo([0, 0.1, 0], [0, 0.72, 0], 0.17, C.zinc, 8, 0.18); for (const l of [-1, 1]) { k.tubo([l * 0.1, 0.72, 0], [l * 0.12, 1.5, 0], 0.085, C.tinta, 6, 0.07); k.tubo([l * 0.22, 0.18, 0], [l * 0.3, 0.72, -0.04], 0.055, C.zinc, 6); k.bola(l * 0.3, 0.76, -0.04, 0.06, 0.06, 0.06, 0xd9a07a, 6, 4); } k.bola(0, -0.1, 0.02, 0.15, 0.16, 0.15, 0xd9a07a, 9, 6); k.bola(0, -0.17, -0.01, 0.16, 0.13, 0.16, 0x2d221d, 8, 4); });
        k.persona(-0.35, -0.42, 0, { ropa: C.teja, brazos: [0.5, 0.5], sentada: true, y: -0.2 });
        k.sombra(1.35, -0.7, 0.55, 0.4, 0.7); k.caja(1.35, 0.32, -0.7, 0.86, 0.6, 0.42, AUXILIO, 0.06); k.caja(1.35, 0.32, -0.48, 0.4, 0.13, 0.03, C.blanco); k.caja(1.35, 0.32, -0.48, 0.13, 0.4, 0.03, C.blanco); k.caja(1.35, 0.68, -0.7, 0.3, 0.07, 0.08, C.tinta);
    },
    "sin-luz"(k) {
        isla(k, 2.6, 0x2c3a52, 0x1c273a); const m = 0x3b4d6c;
        k.caja(-2.2, 1.2, 0, 0.14, 2.4, 4.4, m); k.caja(0, 1.2, -2.2, 4.5, 2.4, 0.14, m); k.caja(0.5, 1.45, -2.11, 1.1, 0.9, 0.05, 0x16233a); k.caja(0.5, 1.45, -2.09, 0.06, 0.9, 0.05, m); k.bola(0.8, 1.62, -2.08, 0.1, 0.1, 0.03, emite(0xe8edf5, 1), 8, 5);
        k.sombra(0.3, 0.3, 0.9, 0.7, 0.7); k.cil(0.3, 0.72, 0.3, 0.85, 0.09, C.maderaClara, 14); k.cil(0.3, 0.36, 0.3, 0.09, 0.7, C.madera, 8);
        k.cil(0.35, 0.92, 0.25, 0.13, 0.34, C.blanco, 10); k.sinSombra(() => k.tubo([0.35, 1.09, 0.25], [0.37, 1.42, 0.25], 0.075, emite(0xffc14d, 1), 7, 0)); k.brillo(0.35, 1.25, 0.25, 1.9, 0xffb84d, 0.4, false); k.lampara(0.35, 1.7, 0.25, 3.6, 0xffb84d, 0.55, 1); k.charco(0.35, 0.25, 3.4, 3.4, 0xffb84d, 0.4, 0.014, false);
        k.persona(-0.95, -0.2, 0.9, { ropa: C.pino, brazos: [0.3, 0.9] }); k.tubo([-1.2, 2.4, -1], [-1.2, 1.95, -1], 0.02, 0x141b25, 5); k.bola(-1.2, 1.85, -1, 0.13, 0.15, 0.13, 0x6d7a90, 8, 5);
    },
    "sin-agua"(k) {
        isla(k, 2.6, emite(C.losa, 0, 4), 0x9c8f7d); const f = 0xb8c4cc;
        k.caja(0, 1.3, -1.5, 3.2, 2.6, 0.22, 0xd9e6ea); for (let i = 1; i < 5; i++) k.caja(0, i * 0.52, -1.385, 3.2, 0.03, 0.012, 0xb9cbd1); for (let i = 1; i < 6; i++) k.caja(-1.6 + i * 0.533, 1.3, -1.385, 0.03, 2.6, 0.012, 0xb9cbd1);
        k.tubo([0, 1.95, -1.4], [0, 1.95, -0.35], 0.17, f, 10); k.tubo([0, 1.95, -0.42], [0, 1.52, -0.34], 0.17, f, 10, 0.2); k.cil(0, 2.22, -0.85, 0.09, 0.4, f, 8); k.viga([-0.4, 2.42, -0.85], [0.4, 2.42, -0.85], 0.13, 0.11, PELIGRO);
        k.bola(0, 1.12, -0.34, 0.09, 0.13, 0.09, emite(0x3aa0c8, 0.3), 8, 6);
        k.sombra(0, -0.3, 0.75, 0.7, 0.7); k.tubo([0, 0.02, -0.3], [0, 0.72, -0.3], 0.46, C.azul, 14, 0.62, false); k.cil(0, 0.05, -0.3, 0.45, 0.06, 0x145fae, 14); k.tubo([0, 0.68, -0.3], [0, 0.74, -0.3], 0.65, C.zinc, 14, 0.65, false);
        k.persona(1.45, 0.55, -2.2, { ropa: C.miel, brazos: [0.15, 0.15] });
    },
    perdido(k) {
        isla(k, 3); loma(k, -1.2, -1.2, 1.5, 1.35, 1.4); loma(k, 1.6, -1.7, 1, 0.9, 0.95, 0x6b8a4d, 9);
        for (const [x, z, h] of [[-2.3, 0.9, 1.7], [2.2, -0.3, 1.9], [-0.1, -2.3, 2.3], [2.4, 1.5, 1.4]] as const) pino(k, x, z, h);
        const s: [number, number][] = [[2.6, 2.6], [1.5, 2], [0.9, 1.1], [0.1, 0.9]]; s.slice(1).forEach((b, i) => { const a = s[i]!; k.viga([a[0], 0.01, a[1]], [b[0], 0.01, b[1]], 0.4, 0.02, 0xc2a676); });
        k.persona(-0.35, 0.75, 0.75, { ropa: C.teja, brazos: [0.2, 2.2] }); k.caja(-0.5, 1.02, 0.55, 0.28, 0.42, 0.2, C.pino, 0.05); roca(k, 1.3, -0.1, 0.32); roca(k, -1.6, 1.9, 0.24);
    },
    gas(k) {
        isla(k, 2.6, emite(C.losa, 0, 4), 0x9c8f7d); const m = 0xd9e6ea;
        k.caja(0, 1.3, -1.9, 4.2, 2.6, 0.16, m); k.caja(-0.7, 0.62, -1.35, 1.5, 1.24, 0.95, C.blanco, 0.04); k.caja(-0.7, 0.5, -0.86, 1.1, 0.6, 0.04, 0x27303d); k.caja(-0.7, 1.27, -1.35, 1.5, 0.06, 0.95, 0x3b4654);
        for (const [x, z] of [[-1.05, -1.55], [-0.35, -1.55], [-1.05, -1.12], [-0.35, -1.12]] as const) k.cil(x, 1.33, z, 0.17, 0.06, 0x1b232e, 10);
        for (const x of [-1.15, -0.85, -0.55, -0.25]) k.caja(x, 1.05, -0.86, 0.12, 0.12, 0.05, 0x3b4654);
        // El balón y la manguera que gotea gas.
        k.sombra(1.15, -1.2, 0.5, 0.5, 0.7); k.cil(1.15, 0.52, -1.2, 0.4, 0.92, 0xe0912e, 14); k.cil(1.15, 1.04, -1.2, 0.26, 0.14, 0xe0912e, 14, 0.4); k.cil(1.15, 1.18, -1.2, 0.09, 0.16, C.zinc, 8);
        k.tubo([1.1, 1.22, -1.2], [0.6, 1.42, -1.5], 0.045, C.negro, 6); k.tubo([0.6, 1.42, -1.5], [0.05, 1.1, -1.5], 0.045, C.negro, 6);
        bruma(k, 0.75, 0.5, -0.2, 0.75, emite(0xd9d27a, 0.45)); bruma(k, 1.35, 0.32, 0.7, 0.62, emite(0xd9d27a, 0.45));
        k.persona(-0.7, 1.35, 0.5, { ropa: C.pino, brazos: [2.5, 0.2] });
    },
    "sin-comida"(k) {
        isla(k, 2.6, emite(C.losa, 0, 4), 0x9c8f7d); const m = C.maderaClara;
        k.sombra(0, -1.1, 1.9, 0.6, 0.7); for (const x of [-1.5, 1.5]) k.caja(x, 1.35, -1.2, 0.12, 2.7, 0.8, m); k.caja(0, 1.35, -1.62, 3.1, 2.7, 0.06, 0xb98a5c);
        for (const y of [0.12, 0.95, 1.78, 2.64]) k.caja(0, y, -1.2, 3, 0.1, 0.8, m);
        for (const [x, y, c] of [[-1.05, 1.0, 0xc0392b], [-0.72, 1.0, 0x2f7d5b], [0.95, 1.83, 0xc0392b]] as const) { k.cil(x, y + 0.2, -1.1, 0.14, 0.4, C.zincClaro, 12); k.cil(x, y + 0.2, -1.1, 0.145, 0.24, c, 12); }
        k.caja(0.55, 1.28, -1.15, 0.42, 0.56, 0.24, 0xe9d7a4, 0.04); k.caja(0.55, 1.28, -1.02, 0.26, 0.2, 0.02, C.teja);
        k.persona(0.35, 0.65, 3.14, { ropa: C.miel, brazos: [0.3, 1.9] }); k.persona(1.3, 0.95, 2.8, { ropa: C.pino, brazos: [0.1, 0.1], escala: 0.7 });
    },
    frio(k) {
        isla(k, 3, 0xdfe8ee, 0x8b98a6); pino(k, -2.1, -1.7, 2.1, 0x6e8f86); pino(k, 2.1, -2, 1.7, 0x6e8f86); loma(k, 0.2, -2.1, 1.3, 0.85, 0.7, 0xf0f5f8);
        // Un plástico tendido sobre una cuerda, y alguien adentro con una manta.
        k.tubo([-1.5, 0, -0.5], [-1.5, 1.75, -0.5], 0.06, C.madera, 6); k.tubo([1.5, 0, -0.5], [1.5, 1.75, -0.5], 0.06, C.madera, 6); k.tubo([-1.7, 1.7, -0.5], [1.7, 1.7, -0.5], 0.03, C.negro, 5);
        for (const s of [-1, 1]) { const n = Math.hypot(1.68, 1.2); k.cara([[-1.35, 1.7, -0.5], [1.35, 1.7, -0.5], [1.35, 0.04, -0.5 + s * 1.2], [-1.35, 0.04, -0.5 + s * 1.2]], s < 0 ? C.azul : 0x2f7fd0, [0, 1.2 / n, (s * 1.68) / n]); }
        k.persona(0.15, 1.35, 0.3, { ropa: PELIGRO, brazos: [0.6, 0.6], sentada: true, y: -0.2 }); k.girar(0.15, 0, 1.35, 0.3, () => { k.tubo([0, 0.1, -0.04], [0, 0.66, -0.06], 0.36, 0xb5563f, 10, 0.24); });
        k.sinSombra(() => { for (let i = 0; i < 26; i++) k.bola((k.azar() - 0.5) * 5.4, 0.5 + k.azar() * 3, (k.azar() - 0.5) * 5.4, 0.045, 0.045, 0.045, emite(0xffffff, 0.9), 5, 3); });
    },
    "sin-senal"(k) {
        isla(k, 2.8); loma(k, -1.5, -1.5, 1.2, 0.8, 1.1);
        // La torre, lejos y apagada.
        for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) k.tubo([-1.5 + x * 0.42, 0.55, -1.5 + z * 0.42], [-1.5 + x * 0.07, 3.1, -1.5 + z * 0.07], 0.05, C.zinc, 5);
        for (let i = 0; i < 4; i++) { const y = 0.85 + i * 0.56, r = 0.38 - i * 0.075; for (const [a, b] of [[[-r, -r], [r, -r]], [[r, -r], [r, r]], [[r, r], [-r, r]], [[-r, r], [-r, -r]]] as const) k.tubo([-1.5 + a[0], y, -1.5 + a[1]], [-1.5 + b[0], y + 0.28, -1.5 + b[1]], 0.03, C.zincClaro, 5); }
        k.tubo([-1.5, 3.05, -1.5], [-1.5, 3.55, -1.5], 0.04, C.hierro, 6);
        // El teléfono, con las barras vacías y tachado.
        k.sombra(0.75, 0.55, 0.85, 0.4, 0.8); k.girar(0.75, 1.42, 0.5, 0.28, () => {
            k.caja(0, 0, 0, 1.36, 2.6, 0.2, C.tinta, 0.12); k.caja(0, 0, 0.11, 1.16, 2.24, 0.02, emite(0xdfe8ee, 0.25));
            for (let i = 0; i < 4; i++) k.caja(-0.39 + i * 0.26, -0.5 + (i * 0.2 + 0.24) / 2, 0.135, 0.17, i * 0.2 + 0.24, 0.02, 0x9fb0bd);
            k.sinSombra(() => k.viga([-0.52, 0.62, 0.17], [0.52, -0.72, 0.17], 0.13, 0.03, emite(PELIGRO, 0.4)));
        });
        k.persona(-0.75, 1.2, 0.5, { ropa: C.miel, brazos: [0.2, 2.7] });
    },
    guagua(k) {
        isla(k, 2.6, emite(C.losa, 0, 4), 0x9c8f7d);
        // El moisés con la guagua tapada.
        k.sombra(0.75, 0.55, 0.95, 0.65, 0.8); for (const x of [0.15, 1.35]) { k.tubo([x, 0, 0.25], [x, 0.62, 0.85], 0.05, C.madera, 6); k.tubo([x, 0, 0.85], [x, 0.62, 0.25], 0.05, C.madera, 6); }
        k.caja(0.75, 0.8, 0.55, 1.7, 0.46, 0.86, C.maderaClara, 0.14); k.caja(0.75, 1.0, 0.55, 1.5, 0.12, 0.7, C.blanco, 0.05); k.bola(0.95, 1.1, 0.55, 0.52, 0.17, 0.3, 0x8fd0c4, 12, 7); k.bola(0.24, 1.17, 0.55, 0.19, 0.18, 0.18, 0xe2b08c, 12, 8); k.caja(0.12, 1.07, 0.55, 0.34, 0.08, 0.52, 0xf3efe4, 0.04);
        // Y una embarazada, de costado para que se note.
        k.persona(-0.95, 0, 0.95, { ropa: C.teja, brazos: [0.5, 0.5] }); k.girar(-0.95, 0, 0, 0.95, () => k.bola(0, 0.94, 0.17, 0.24, 0.25, 0.24, C.teja, 12, 8));
    },
    ...PASOS,
    ...MANUAL,
    ...COSAS,
};
