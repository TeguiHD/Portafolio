import { C, emite, foco, interior, papel, pasto, turno, ventana, type Kit, type Pose, type V3 } from "@/modules/barrio/kit";
import { vecino } from "@/modules/barrio/maquetas/calle";
import { aro, calle, cardenales, disco, suave } from "@/modules/barrio/maquetas/local";
import { DESDE_EL_CANASTO, PORTON, TELEFONO } from "./lugares";
import { flor, ramo, type Ramo } from "./ramos";

const { sin, cos, PI, max } = Math;
const nogal = 0x572c23, roble = 0x99502c, fierro = 0x1d3741, verde = 0x115957, celeste = 0x9cc9cf, blanco = 0xf7efdc;
const marfil = turno(emite(C.crema, 0.25), emite(C.crema, 0.85));
/** La casa: de x = −4,5 a 2,6 y de z = −4,5 a 1,2; el costado (+X) va abierto y deja ver el living. */
const X0 = -4.5, X1 = 2.6, Z0 = -4.5, Z1 = 1.2, ALTO = 3.3, PARTE = -2.3;
const cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2, ancho = X1 - X0, fondo = Z1 - Z0;

/** La casa de quien compra: living de noche, puerta y antejardín de día. */
export function casa(k: Kit) {
    calle(k, 5.93, 4.9);
    obra(k); techo(k); frente(k); living(k); catalogo(k); antejardin(k);
    k.lampara(-1.5, 2.3, -3.3, 3.4, 0xffc67a, 1.15, 0.22);
    k.lampara(0.9, 1.7, -0.4, 1.7, 0x9fdcff, 0.75, 0);
    k.lampara(-2.7, 2.6, 2.1, 2.6, C.miel, 0.85, 0);
    k.lampara(3.4, 2.4, -2.9, 2.6, 0xfff0cf, 0.55, 0);
}

function obra(k: Kit) {
    k.caja(cx, 0.06, cz, ancho, 0.2, fondo, nogal);
    for (let i = 0; i < 12; i++) k.plano([[PARTE, Z0 + i * 0.475], [X1, Z0 + i * 0.475], [X1, Z0 + i * 0.475 + 0.462], [PARTE, Z0 + i * 0.475 + 0.462]], 0.165, [0xc88a55, 0xbd7d49, 0xd09660][i % 3]);
    k.caja(PARTE - 0.09, ALTO / 2, cz, 0.18, ALTO, fondo, 0xf2d9a6);
    k.caja(X0 + 0.1, ALTO / 2, cz, 0.2, ALTO, fondo, celeste);
    k.caja(cx, ALTO / 2, Z0 + 0.1, ancho, ALTO, 0.2, 0x86b7ae);
    for (const z of [Z0 + 0.14, Z1 - 0.14]) k.caja(X1 - 0.1, ALTO / 2, z, 0.26, ALTO, 0.28, blanco, 0.03);
    k.caja(X1 - 0.06, ALTO - 0.12, cz, 0.24, 0.3, fondo, blanco, 0.03);
    k.caja(cx, ALTO + 0.06, cz, ancho + 0.1, 0.16, fondo + 0.1, roble);
}

/** A dos aguas, de teja, con la cumbrera a lo largo de X y el frontón de tablas hacia el costado abierto. */
function techo(k: Kit) {
    const y0 = ALTO + 0.1, y1 = 5.7, a = 0.55, b = 0.45;
    for (const s of [-1, 1]) {
        const zb = s > 0 ? Z1 + a : Z0 - a, filas = 7, cols = 13;
        for (let j = 0; j < filas; j++) for (let i = 0; i < cols; i++) {
            const t0 = j / filas, t1 = (j + 1.12) / filas, x = X0 - b + (i * (ancho + 2 * b)) / cols, x1 = x + (ancho + 2 * b) / cols - 0.03;
            const en = (t: number, h: number): [number, number] => [y0 - 0.1 + (y1 - y0 + 0.1) * t + h, zb + (cz - zb) * t];
            const [ya, za] = en(t0, 0.09), [yb, zb1] = en(Math.min(1, t1), 0.02);
            k.cara([[x, ya, za], [x1, ya, za], [x1, yb, zb1], [x, yb, zb1]], [0xd45f3f, 0xc65334, 0xdd6d49][(i * 5 + j * 3) % 3], [0, 0.72, s * 0.69]);
        }
        k.viga([X0 - b, y0 - 0.08, zb], [X1 + b, y0 - 0.08, zb], 0.12, 0.16, blanco);
        k.viga([X1 + b - 0.04, y0 - 0.08, zb], [X1 + b - 0.04, y1, cz], 0.1, 0.22, blanco);
    }
    k.viga([X0 - b, y1 + 0.06, cz], [X1 + b, y1 + 0.06, cz], 0.28, 0.14, 0xb5452b);
    // Bajo las tejas y tras las tablas del frontón, un fondo del mismo tono: por las rendijas no se ve el cielo.
    for (const s of [-1, 1]) k.cara([[X0 - b, y0 - 0.12, s > 0 ? Z1 + a : Z0 - a], [X1 + b, y0 - 0.12, s > 0 ? Z1 + a : Z0 - a], [X1 + b, y1 - 0.06, cz], [X0 - b, y1 - 0.06, cz]], 0xa6432b, [0, 0.72, s * 0.69]);
    k.cara([[X1 - 0.02, y0, Z0], [X1 - 0.02, y0, Z1], [X1 - 0.02, y1 - 0.2, cz]], 0x6f9ea6, [1, 0, 0]);
    const n = 12;
    for (let i = 0; i < n; i++) {
        const z0 = Z0 + (i * fondo) / n, z1 = z0 + fondo / n - 0.03, h = (z: number) => y0 + (y1 - y0 - 0.12) * (1 - Math.abs(z - cz) / (fondo / 2 + 0.2));
        k.cara([[X1 + 0.02, y0, z0], [X1 + 0.02, y0, z1], [X1 + 0.02, h(z1), z1], [X1 + 0.02, h(z0), z0]], i % 2 ? celeste : 0x8fbfc6, [1, 0, 0]);
    }
    k.girar(X1 + 0.05, 4.5, cz, PI / 2, () => { k.tubo([0, 0, 0], [0, 0, 0.08], 0.46, blanco, 16); disco(k, 0, 0, 0.09, 0.36, ventana, 16); k.caja(0, 0, 0.1, 0.05, 0.72, 0.03, blanco); k.caja(0, 0, 0.1, 0.72, 0.05, 0.03, blanco); });
    k.caja(-3.2, 5.5, -3, 0.8, 1.9, 0.72, 0xb75d3e, 0.03); k.caja(-3.2, 6.5, -3, 0.98, 0.16, 0.9, C.piedra, 0.03); k.cil(-3.2, 6.75, -3, 0.17, 0.4, fierro, 8);
}

function frente(k: Kit) {
    for (const [x, w] of [[-4.05, 0.9], [-1.35, 0.9], [2.2, 0.8]]) k.caja(x, ALTO / 2, Z1 - 0.1, w, ALTO, 0.24, celeste);
    k.caja(cx, ALTO - 0.22, Z1 - 0.1, ancho, 0.5, 0.24, celeste); k.caja(0.4, 0.55, Z1 - 0.1, 2.9, 0.95, 0.24, celeste);
    for (let i = 0; i < 12; i++) k.sinSombra(() => k.caja(cx, 0.32 + i * 0.26, Z1 + 0.03, ancho, 0.02, 0.02, 0x7fb1b8));
    k.caja(cx, 0.2, Z1 + 0.05, ancho + 0.08, 0.4, 0.14, C.cemento, 0.03);
    // Ventanal del living con cortinas.
    k.paño(0.42, 1.95, Z1 + 0.04, 2.6, 1.78, interior);
    for (const x of [-0.88, 0.42, 1.72]) k.caja(x, 1.95, Z1 + 0.09, 0.09, 1.9, 0.1, blanco);
    for (const y of [1.02, 2.88]) k.caja(0.42, y, Z1 + 0.1, 2.84, 0.12, 0.16, blanco, 0.02);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.paño(0.42 + s * (1.16 - i * 0.16), 1.95, Z1 + 0.055 + 0.01 * (i % 2), 0.15, 1.74, turno(emite(0xf0c9b4, 0.2), emite(0xf6b98f, 0.75)));
    k.caja(0.42, 0.78, Z1 + 0.3, 2.7, 0.3, 0.36, roble, 0.03);
    for (let i = 0; i < 9; i++) { const x = -0.75 + i * 0.29; k.bola(x, 1.02, Z1 + 0.32, 0.18, 0.15, 0.17, i % 2 ? C.hoja : C.hojaClara, 6, 3, 0.35); if (i % 2) flor(k, 1, x, 1.18, Z1 + 0.38, 0.1, 0); }
    // Puerta: se abre hacia adentro.
    const px = -2.7, bis: V3 = [px - 0.58, 1.5, Z1 - 0.02];
    k.paño(px, 1.55, Z1 - 0.3, 1.5, 2.8, interior); k.caja(px, 0.2, Z1 - 0.2, 1.5, 0.1, 0.5, roble);
    for (const s of [-1, 1]) k.caja(px + s * 0.72, 1.62, Z1, 0.2, 2.9, 0.34, blanco, 0.02);
    k.caja(px, 3.02, Z1, 1.72, 0.22, 0.36, blanco, 0.03);
    k.pieza("puerta", () => {
        k.caja(px, 1.55, Z1 - 0.02, 1.22, 2.7, 0.12, 0xd8583f, 0.03);
        for (const y of [0.95, 2.05]) k.caja(px, y, Z1 + 0.05, 0.9, y > 1.5 ? 1.1 : 0.72, 0.05, 0xc24a33, 0.03);
        k.cil(px + 0.46, 1.5, Z1 + 0.12, 0.05, 0.05, 0xe3a84d, 8); aro(k, px, 2.2, Z1 + 0.09, 0.2, 0.07, C.hojaClara, 14);
    }, { mueve: (p, f) => p.gira("y", 1.75 * suave(f), bis) });
    k.caja(px, 0.1, Z1 + 0.55, 1.9, 0.2, 0.9, C.piedra, 0.04);
    k.cara([[px - 1.1, 3.35, Z1 + 0.02], [px + 1.1, 3.35, Z1 + 0.02], [px + 1.1, 3.05, Z1 + 0.95], [px - 1.1, 3.05, Z1 + 0.95]], 0xc65334);
    k.caja(px, 3.02, Z1 + 0.95, 2.24, 0.09, 0.07, blanco);
    for (const s of [-1, 1]) k.viga([px + s * 0.98, 2.5, Z1 + 0.08], [px + s * 0.98, 3.04, Z1 + 0.86], 0.06, 0.06, blanco);
    k.cil(px + 1.02, 2.3, Z1 + 0.2, 0.1, 0.26, foco(0xffdf91, 0.5), 6); k.cil(px + 1.02, 2.48, Z1 + 0.2, 0.14, 0.08, fierro, 6, 0.03); k.brillo(px + 1.02, 2.3, Z1 + 0.3, 1.2, C.miel, 0.4);
    k.charco(px, Z1 + 1.1, 1.5, 1.2, C.miel, 0.36);
    k.caja(px - 1.02, 2.1, Z1 + 0.05, 0.42, 0.34, 0.05, 0x1b4f78, 0.02); k.rotulo("42", px - 1.02, 2.11, Z1 + 0.09, 0.28, 0.18, marfil);
    // El timbre, y su sonido dibujado.
    const tim: V3 = [px - 1.02, 1.62, Z1 + 0.1];
    k.pieza("boton", () => { k.caja(tim[0], tim[1], tim[2] - 0.03, 0.2, 0.3, 0.06, fierro, 0.02); k.tubo([tim[0], tim[1], tim[2]], [tim[0], tim[1], tim[2] + 0.04], 0.07, foco(0xffd36b, 0.6), 10); }, { toca: "Tocar el timbre" });
    k.pieza("timbre", () => k.sinSombra(() => { for (const r of [0.26, 0.42]) for (let i = 0; i < 16; i++) { if (i % 8 === 3 || i % 8 === 4) continue; const a = (i * PI) / 8, b = a + PI / 8, en = (t: number, q: number): V3 => [tim[0] + cos(t) * q, tim[1] + sin(t) * q, tim[2] + 0.08]; k.cara([en(a, r), en(a, r + 0.05), en(b, r + 0.05), en(b, r)], emite(0xffb52e, 0.8), [0, 0, 1]); } }), {
        mueve: (p, f) => { const u = (f * 2) % 1; p.escala(f > 0 && f < 1 ? 0.45 + 0.95 * u : 0.001, tim).gira("z", 0.2 * sin(f * 60), tim); } });
}

function living(k: Kit) {
    const y = 0.17;
    // Alfombra, sofá, persona con el teléfono.
    k.tubo([0.75, y, -1.1], [0.75, y + 0.03, -1.1], 1.62, 0xb8433a, 22); k.tubo([0.75, y + 0.01, -1.1], [0.75, y + 0.04, -1.1], 1.4, 0xf0dcb6, 22); k.tubo([0.75, y + 0.02, -1.1], [0.75, y + 0.05, -1.1], 0.9, 0x1d7a70, 20);
    k.girar(-0.95, y, -0.55, PI / 2, () => {
        const tela = 0x2d8278, tela2 = 0x36948a;
        k.sombra(0, 0.1, 1.7, 0.8, 0.6, 0.01, 1);
        k.caja(0, 0.3, 0, 2.7, 0.36, 1.05, tela, 0.07); k.caja(0, 0.86, -0.44, 2.7, 0.95, 0.3, tela, 0.1);
        for (const s of [-1, 1]) { k.caja(s * 1.38, 0.52, 0.02, 0.32, 0.72, 1.1, tela, 0.1); k.caja(s * 0.6, 0.53, 0.06, 1.14, 0.2, 0.9, tela2, 0.07); k.caja(s * 0.6, 0.96, -0.24, 1.1, 0.7, 0.2, tela2, 0.08); }
        k.caja(0.86, 0.86, 0, 0.5, 0.48, 0.18, C.ocre, 0.07);
        for (const x of [-1.2, 1.2]) for (const z of [-0.4, 0.4]) k.cil(x, 0.07, z, 0.05, 0.14, nogal, 6);
    });
    k.pieza("quien-pide", () => k.girar(-0.82, 0.34, -0.35, PI / 2, () => {
        vecino(k, { ropa: 0xe58a3c, pelo: 0x2f2019, sentada: true, pantalon: 0x3b5877, manos: [[-0.13, 1.18, 0.98], [0.15, 1.12, 0.94]], pies: [[-0.17, -0.06, 0.92], [0.17, -0.06, 0.86]] });
        k.bola(0, 1.36, -0.2, 0.17, 0.2, 0.16, 0x2f2019, 7, 4);
    }), { mueve: (p, f, t) => p.mueve(0, t ? 0.008 * sin(t * 1.7) : 0, 0).escala(max(0.001, 1 - f), [-0.8, 0.4, -0.35]) });
    k.pieza("telefono", () => k.girar(TELEFONO[0], TELEFONO[1], TELEFONO[2], PI / 2, () => k.local([0, 0, 0], [1, 0, 0], [0, 0.9, -0.43], [0, 0.43, 0.9], () => {
        k.caja(0, 0, 0, 0.3, 0.54, 0.05, C.negro, 0.02); k.paño(0, 0, -0.03, 0.26, 0.48, emite(0xbfe9ff, 1));
        k.paño(0, 0, 0.03, 0.26, 0.48, 0x22313f); disco(k, 0.08, 0.18, 0.035, 0.03, C.menta, 8);
    })), { mueve: (p, f) => p.escala(max(0.001, 1 - f), TELEFONO) });
    k.brillo(TELEFONO[0] - 0.12, TELEFONO[1], TELEFONO[2], 0.9, 0x9fdcff, 0.5);
    // El gato duerme en el sofá: se estira si lo tocan.
    const gato: V3 = [-0.7, 0.88, -1.4];
    k.pieza("gato", () => {
        k.bola(...gato, 0.27, 0.2, 0.36, 0xe28a3a, 9, 5); k.bola(gato[0] + 0.12, gato[1] + 0.1, gato[2] + 0.32, 0.17, 0.155, 0.155, 0xe9954a, 8, 5);
        for (const s of [-1, 1]) k.cara([[gato[0] + 0.12 + s * 0.05, gato[1] + 0.21, gato[2] + 0.3 + s * 0.05], [gato[0] + 0.12 + s * 0.14, gato[1] + 0.19, gato[2] + 0.3 + s * 0.09], [gato[0] + 0.12 + s * 0.11, gato[1] + 0.35, gato[2] + 0.3 + s * 0.08]], 0xd67a2c);
        k.tubo([gato[0], gato[1] - 0.08, gato[2] - 0.32], [gato[0] + 0.25, gato[1] - 0.1, gato[2] - 0.1], 0.055, 0xd67a2c, 6, 0.04);
        for (let i = 0; i < 3; i++) k.caja(gato[0], gato[1] + 0.17, gato[2] - 0.14 + i * 0.11, 0.3, 0.05, 0.035, 0xc56a22, 0.02);
    }, { toca: "Despertar al gato", dura: 1.3, mueve: (p, f, t) => { const s = sin(f * PI); p.alto(1 + 0.45 * s + (t ? 0.03 * sin(t * 1.9) : 0), gato[1] - 0.19).gira("y", 0.5 * s * sin(f * 9), gato); } });
    // Mesa de centro, lámpara de pie, planta, cuadros, estante.
    k.cil(1.35, y + 0.46, -1.3, 0.56, 0.07, C.maderaClara, 14); for (let i = 0; i < 3; i++) k.viga([1.35 + cos(i * 2.1) * 0.36, y, -1.3 + sin(i * 2.1) * 0.36], [1.35 + cos(i * 2.1) * 0.2, y + 0.44, -1.3 + sin(i * 2.1) * 0.2], 0.05, 0.05, nogal);
    k.cil(1.5, y + 0.59, -1.12, 0.09, 0.18, C.rojo, 9); aro(k, 1.61, y + 0.6, -1.12, 0.06, 0.02, C.rojo, 8); k.caja(1.2, y + 0.53, -1.5, 0.42, 0.07, 0.3, 0x2b5c8a, 0.01); k.caja(1.23, y + 0.59, -1.49, 0.38, 0.05, 0.28, C.ocre, 0.01);
    const lz = -3.55;
    k.pieza("lampara", () => {
        k.cil(-1.5, y + 0.04, lz, 0.26, 0.08, fierro, 12); k.cil(-1.5, y + 0.95, lz, 0.028, 1.8, fierro, 6);
        k.tubo([-1.5, y + 1.72, lz], [-1.5, y + 2.24, lz], 0.42, turno(emite(0xf7d9a0, 0.4), emite(0xffcf7d, 1)), 14, 0.25);
    }, { toca: "Apagar la lámpara", modo: "alterna", mueve: (p, f) => p.enciende(-1.1 * suave(f)) });
    k.brillo(-1.5, y + 1.95, lz, 1.7, C.miel, 0.38, false);
    cardenales(k, -1.55, y, 0.72, 0.36, 0xf43e4b);
    k.girar(PARTE + 0.02, 0, 0, PI / 2, () => {
        for (const [x, h, w, a, c] of [[0.2, 2.35, 1, 0.76, 0x1b5f86], [1.35, 2.5, 0.6, 0.76, 0xe5a13e], [1.35, 1.7, 0.6, 0.5, 0x7b9b52]]) { k.caja(x, h, 0.04, w + 0.12, a + 0.12, 0.07, nogal, 0.015); k.paño(x, h, 0.085, w, a, c); }
        // El cuadro grande: los cerros y el mar.
        k.cara([[-0.3, 2.0, 0.09], [0.7, 2.0, 0.09], [0.7, 2.28, 0.09], [0.45, 2.5, 0.09], [0.2, 2.3, 0.09], [-0.02, 2.56, 0.09], [-0.3, 2.24, 0.09]], 0x2f7a6d, [0, 0, 1]); disco(k, 0.48, 2.58, 0.092, 0.09, C.oro, 12);
        for (const h of [1.35, 2.05]) { k.caja(3.05, h, 0.2, 1.5, 0.06, 0.4, roble); for (let i = 0; i < 8; i++) k.caja(2.48 + i * 0.15, h + 0.2 + 0.03 * (i % 3), 0.2, 0.11, 0.34 + 0.06 * (i % 3), 0.28, [C.rojo, C.zinc, C.ocre, verde, C.crema][i % 5]); }
        flor(k, 2, 3.65, 2.35, 0.24, 0.16, 0);
    });
}

/** Lo que muestra el teléfono, en grande: la tienda, con los tres ramos para elegir. */
function catalogo(k: Kit) {
    const cy = 2.42, cz0 = -2.95, frentex = 3.35, centro: V3 = [frentex, cy, cz0], w = 3.3, h = 2.5;
    /** Nace en el teléfono y crece hasta su lugar. */
    const nace = (f: number) => max(0.001, f * f * (3 - 2 * f));
    const aqui = (fn: () => void) => k.girar(frentex, cy, cz0, PI / 2, () => k.sinSombra(fn));
    const mover = (f: number, extra = 0): ((p: Pose) => void) => (p) => { const s = nace(f); p.escala(s * (1 + extra), centro).mueve((1 - s) * (TELEFONO[0] - centro[0]), (1 - s) * (TELEFONO[1] - centro[1]), (1 - s) * (TELEFONO[2] - centro[2])); };
    k.pieza("catalogo", () => aqui(() => {
        k.caja(0, 0, -0.06, w + 0.2, h + 0.2, 0.12, 0x16202c, 0.05); k.paño(0, 0, 0.01, w, h, emite(0xfbf6ea, 0.94));
        k.paño(0, h / 2 - 0.2, 0.02, w, 0.4, emite(0x127468, 0.95)); k.rotulo("Las Camelias", -0.42, h / 2 - 0.2, 0.03, 1.9, 0.22, emite(C.crema, 1));
        for (let i = 0; i < 3; i++) k.paño(1.3, h / 2 - 0.13 - i * 0.07, 0.03, 0.24, 0.03, emite(C.crema, 1));
    }), { mueve: (p, f) => mover(f)(p) });
    for (const t of [0, 1, 2] as const) {
        const x = -1.07 + t * 1.07, propio: V3 = [frentex, cy - 0.1, cz0 - x];
        k.pieza(`opcion:${t}`, () => aqui(() => {
            k.paño(x, -0.08, 0.02, 0.98, 1.36, emite([0xffe7ad, 0xffd4d2, 0xfde0ef][t], 0.94));
            k.girar(x, -0.66, 0.24, -0.62, () => ramo(k, t as Ramo, 0, 0, 0, 0.88));
            k.rotulo(["Girasoles", "Rosas", "Lirios"][t], x, -0.93, 0.03, 0.82, 0.15, emite(0x1c2c3c, 0.6));
        }), { toca: `Pedir ${["girasoles", "rosas", "lirios"][t]}`, mueve: (p, f) => { const elegido = f > 1 ? f - 1 : 0; p.escala(1 + 0.07 * elegido, propio); mover(Math.min(1, f))(p); } });
        k.pieza(`marca:${t}`, () => aqui(() => {
            for (const [ax, ay, aw, ah] of [[0, 0.7, 1.08, 0.055], [0, -0.7, 1.08, 0.055], [-0.515, 0, 0.055, 1.45], [0.515, 0, 0.055, 1.45]]) k.caja(x + ax, -0.08 + ay, 0.03, aw, ah, 0.04, emite(0x127468, 0.9), 0.015);
            k.tubo([x + 0.44, 0.56, 0.02], [x + 0.44, 0.56, 0.09], 0.15, emite(0x127468, 0.95), 14);
            k.viga([x + 0.37, 0.56, 0.1], [x + 0.42, 0.5, 0.1], 0.035, 0.02, emite(0xffffff, 1)); k.viga([x + 0.42, 0.5, 0.1], [x + 0.52, 0.63, 0.1], 0.035, 0.02, emite(0xffffff, 1));
        }), { mueve: (p, f) => mover(f)(p) });
    }
    k.brillo(frentex + 0.4, cy, cz0, 3.2, 0xfff0cf, 0.16);
}

function antejardin(k: Kit) {
    const px = PORTON[0];
    // Pasto a los lados y un sendero hasta el portón.
    for (const [x0, x1] of [[-4.7, px - 0.62], [px + 0.62, 3.1]]) k.plano([[x0, Z1 + 0.14], [x1, Z1 + 0.14], [x1, 4.02], [x0, 4.02]], 0.03, pasto);
    for (let i = 0; i < 4; i++) k.caja(px + (i % 2 ? 0.05 : -0.04), 0.03, 2.35 + i * 0.52, 1 - 0.07 * (i % 2), 0.07, 0.42, C.piedra, 0.03);
    const cerca = (x0: number, x1: number) => {
        const n = Math.round((x1 - x0) / 0.27);
        for (const y of [0.32, 0.68]) k.viga([x0, y, 4.1], [x1, y, 4.1], 0.05, 0.07, blanco);
        for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n; k.caja(x, 0.48, 4.14, 0.13, 0.92, 0.045, blanco, 0.01); k.cara([[x - 0.065, 0.94, 4.16], [x + 0.065, 0.94, 4.16], [x, 1.06, 4.16]], blanco, [0, 0, 1]); }
    };
    cerca(-4.75, px - 0.7); cerca(px + 0.7, 3.15);
    for (const s of [-1, 1]) { k.caja(px + s * 0.66, 0.6, 4.12, 0.18, 1.2, 0.18, blanco, 0.02); k.bola(px + s * 0.66, 1.28, 4.12, 0.12, 0.12, 0.12, blanco, 7, 4); }
    const bis: V3 = [px - 0.58, 0.5, 4.12];
    k.pieza("porton", () => { for (let i = 0; i < 5; i++) k.caja(px - 0.44 + i * 0.22, 0.5, 4.12, 0.12, 0.86, 0.045, C.oro, 0.01); k.viga([px - 0.55, 0.34, 4.09], [px + 0.55, 0.72, 4.09], 0.05, 0.07, C.oro); }, { mueve: (p, f) => p.gira("y", 1.5 * suave(f), bis) });
    // Buzón, arbustos, manguera y un limonero.
    k.cil(px + 1.15, 0.55, 4.45, 0.05, 1.1, nogal, 6); k.caja(px + 1.15, 1.2, 4.45, 0.36, 0.3, 0.52, C.rojo, 0.06); k.caja(px + 1.15, 1.24, 4.72, 0.24, 0.05, 0.02, C.negro);
    for (const [x, z, r] of [[-4.3, 1.9, 0.4], [-4.2, 3.4, 0.36], [2.5, 3.5, 0.42], [-1.1, 1.85, 0.34]]) { k.sombra(x, z, r * 1.4, r * 1.3, 0.5, 0.04); for (let i = 0; i < 5; i++) k.bola(x + cos(i * 1.26) * r * 0.5, r * 0.7, z + sin(i * 1.26) * r * 0.5, r * 0.62, r * 0.62, r * 0.62, [C.hoja, C.hojaClara, 0x3d7a4c][i % 3], 6, 4, 0.3); for (let i = 0; i < 4; i++) flor(k, (i % 3) as Ramo, x + cos(i * 1.6 + 0.4) * r * 0.75, r * 1.2, z + sin(i * 1.6 + 0.4) * r * 0.75, 0.11, 0); }
    k.arbol(1.35, 2.85, 2.3, 0.82); for (let i = 0; i < 7; i++) k.bola(1.35 + cos(i * 2.4) * 0.7, 2.1 + 0.5 * sin(i * 1.7), 2.85 + sin(i * 2.4) * 0.7 + 0.2, 0.085, 0.1, 0.085, papel(0xffd23c), 6, 4);
    // Quien recibe: sale de la puerta y camina al portón.
    k.pieza("vecina", () => k.girar(px, 0.02, PORTON[2] - 0.55, 0, () => { vecino(k, { ropa: 0xe58a3c, pelo: 0x2f2019, pantalon: 0x3b5877, manos: [[-0.3, 1.12, 0.46], [0.3, 1.12, 0.46]] }); k.bola(0, 1.56, -0.17, 0.17, 0.22, 0.16, 0x2f2019, 7, 4); }), {
        mueve: (p, f, t) => { const paso = f > 0 && f < 1 ? Math.abs(sin(f * 13)) * 0.07 : t ? 0.012 * sin(t * 2.2) : 0; p.mueve(0, paso, -(1 - f) * 2.35).escala(f > 0 ? 1 : 0.001, [px, 0, 1]); } });
    // Contenta: tres corazones que suben.
    const co: V3 = [px, 2.35, PORTON[2] - 0.45];
    k.pieza("alegria", () => k.sinSombra(() => { for (const [dx, dy, r, c] of [[0, 0.1, 0.2, 0xff4560], [-0.42, -0.1, 0.13, 0xff8f9b], [0.4, -0.06, 0.15, 0xffb52e]]) { const q: V3 = [co[0] + dx, co[1] + dy, co[2]], tinta = emite(c, 0.45);
        for (const s of [-1, 1]) disco(k, q[0] + s * r * 0.46, q[1] + r * 0.3, q[2], r * 0.56, tinta, 12); k.cara([[q[0] - r * 0.98, q[1] + r * 0.12, q[2] + 0.001], [q[0], q[1] - r, q[2] + 0.001], [q[0] + r * 0.98, q[1] + r * 0.12, q[2] + 0.001], [q[0], q[1] + r * 0.5, q[2] + 0.001]], tinta, [0, 0, 1]); } }), {
        mueve: (p, f) => p.escala(f > 0 && f < 1 ? 0.4 + 0.6 * suave(f * 5) : 0.001, co).mueve(0, 0.9 * f, 0).gira("z", 0.12 * sin(f * 14), co) });
    for (const t of [0, 1, 2] as const) { const b: V3 = [px - 0.16, 0.84, PORTON[2] + 0.04], d = DESDE_EL_CANASTO; k.pieza(`ramo:${t}`, () => ramo(k, t, ...b, 0.62), { mueve: (p, f) => p.escala(f > 0 ? 1 : 0.001, b).mueve((d[0] - b[0]) * (1 - f), (d[1] - b[1]) * (1 - f) + 0.9 * sin(f * PI), (d[2] - b[2]) * (1 - f)) }); }
    k.farola(4.35, 3.9, 3.7, PI * 0.75);
}
