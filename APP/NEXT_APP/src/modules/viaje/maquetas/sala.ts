import { C, emite, turno, vidrio, type Kit, type Pose, type V3 } from "@/modules/barrio/kit";
import { aro, calle, cardenales, disco, fiesta, suave } from "@/modules/barrio/maquetas/local";
import { ALTO, X0, Z0, Z1, ancho, casco, cx, cz, fondo, pantalla } from "./casco";
import { BAJADA, EQUIPOS, alturaEquipo as altura } from "./lugares";

const { sin, cos, PI, max, min, floor } = Math;
const acero = 0x33475a, negro = 0x18222e, hondo = 0x20384a, lama = 0x2b4a5e, verde = 0x2fe08f, rojo = 0xff4a3d, claro = turno(emite(0xeaf6f4, 0.25), emite(0xeaf6f4, 0.9));
/** El mueble de los equipos: su cara mira al costado abierto. El vigilante corre por un riel, justo por delante. */
const FX = 0.55, RZ = -0.7, RIEL: V3 = [1.2, 3.62, 1.3];

/** La sala de servidores: lo que sostiene a los demás locales, y lo que pasa cuando uno de sus equipos falla de madrugada. */
export function sala(k: Kit) {
    calle(k, 5.93, 4.9);
    const y = casco(k, { piso: (i, j) => ((i * 3 + j) % 5 === 0 ? turno(emite(0x7fb9cf, 0.15), emite(0x58d3e6, 0.5)) : (i + j) % 2 ? 0xcfdbe0 : 0xbfced6), junta: 0x7d93a1, atras: hondo, lado: lama, canto: 0xa3b7c1, techo: 0x73838d, viga: acero });
    k.lampara(0.8, 3.3, -0.4, 4.4, 0xbfe9ff, 0.85, 0.3);
    k.lampara(1.5, 1.7, RZ, 2.4, verde, 0.42, 0.12);
    k.lampara(1.7, 1.9, RZ, 3.4, rojo, 1.15, 0.7); // solo mientras hay un equipo caído
    k.lampara(-1.9, 2.4, 3.4, 3.2, 0x9fe4ff, 0.6, 0);
    fila(k); equipos(k); vigilante(k); aviso(k); frente(k); azotea(k, y);
}

/** Los muebles del fondo, cerrados, con sus luces. */
function fila(k: Kit) {
    k.girar(X0 + 0.24, 0, cz, PI / 2, () => {
        for (let r = 0; r < 6; r++) {
            const x = -2.75 + r * 1.1; k.sombra(x, 0.6, 0.6, 0.6, 0.6, 0.115, 1);
            k.caja(x, 1.5, 0.45, 1.04, 2.78, 0.9, negro, 0.03); k.paño(x, 1.5, 0.905, 0.9, 2.6, 0x0f1822);
            for (let j = 0; j < 9; j++) {
                const h = 0.4 + j * 0.28; k.caja(x, h, 0.91, 0.84, 0.22, 0.03, j % 3 ? 0x243444 : 0x2c4053);
                for (let i = 0; i < 4; i++) k.paño(x - 0.32 + i * 0.09, h, 0.93, 0.05, 0.05, emite([verde, C.menta, 0x54b7ff, C.miel][floor(k.azar() * 3.4)], 0.55 + 0.4 * k.azar()));
                k.paño(x + 0.2, h, 0.93, 0.3, 0.03, 0x4a6074);
            }
        }
    });
    // Bandejas de cables bajo el techo.
    for (const z of [-3.6, -0.7, 1.2]) { k.caja(-1.4, 3.6, z, 5, 0.05, 0.42, 0x8ba0ac); for (let i = 0; i < 4; i++) k.sinSombra(() => k.tubo([-3.8, 3.66, z - 0.14 + i * 0.09], [1, 3.66, z - 0.14 + i * 0.09], 0.035, [0x2f7fd1, C.ocre, 0x2f7fd1, C.menta][i], 5)); }
}

/** El mueble abierto de adelante, con un equipo por trabajo. Cada uno se puede botar. */
function equipos(k: Kit) {
    const w = 2.36, arriba = altura(0) + 0.42, marco = (fn: () => void) => k.girar(FX, 0, RZ, PI / 2, fn);
    k.sombra(FX - 0.5, RZ, 0.9, 1.4, 0.65, 0.115, 1);
    marco(() => {
        for (const s of [-1, 1]) for (const z of [-0.04, -1.02]) k.caja(s * (w / 2 + 0.05), arriba / 2 + 0.1, z, 0.12, arriba, 0.12, acero, 0.02);
        k.caja(0, arriba + 0.12, -0.53, w + 0.3, 0.12, 1.16, acero, 0.03); k.caja(0, 0.2, -0.53, w + 0.3, 0.18, 1.16, acero, 0.03); k.paño(0, arriba / 2 + 0.1, -1, w, arriba, 0x101924);
        for (let i = 0; i < EQUIPOS.length; i++) for (const s of [-1, 1]) k.caja(s * (w / 2 - 0.03), altura(i) - 0.24, -0.5, 0.08, 0.04, 1, 0x6d8494);
    });
    // Los cables suben del mueble a la bandeja.
    for (let i = 0; i < 5; i++) k.cable([FX - 0.95, arriba + 0.15, RZ - 0.6 + i * 0.3], [FX - 1.2, 3.6, RZ - 0.14 + i * 0.07], 0.12, 0.03, [0x2f7fd1, C.ocre, C.menta, 0x2f7fd1, C.rojo][i], 6);
    for (const [i, nombre] of EQUIPOS.entries()) {
        const y = altura(i), eje: V3 = [FX - 0.9, y, RZ];
        /** Al caer se corre hacia afuera, queda chueco y tirita; al volver entra derecho. */
        const cae = (p: Pose, f: number, t: number) => { const e = suave(f); p.gira("z", -0.13 * e, eje).gira("x", 0.05 * e + (f > 0.98 ? 0.012 * sin(t * 31) : 0), eje).mueve(0.46 * e, 0, 0); };
        const cara = (fn: () => void) => k.girar(FX, y, RZ, PI / 2, fn);
        k.pieza(`equipo:${i}`, () => cara(() => {
            k.caja(0, 0, -0.5, w - 0.2, 0.46, 0.98, 0x3b5064, 0.03); k.caja(0, 0, 0.01, w - 0.12, 0.47, 0.05, 0x4a6379, 0.02);
            k.rotulo(nombre, -0.5, 0.005, 0.045, 0.98, 0.23, claro);
            k.sinSombra(() => { k.paño(0.6, 0.06, 0.04, 0.84, 0.17, 0x101a24); for (let j = 0; j < 9; j++) k.paño(0.24 + j * 0.09, -0.13, 0.04, 0.05, 0.08, 0x22313f); });
            for (const s of [-1, 1]) k.tubo([s * 1.06, -0.14, 0.08], [s * 1.06, 0.14, 0.08], 0.022, C.zincClaro, 5);
        }), { toca: `Botar el equipo «${nombre}»`, mueve: cae });
        const luces = (id: string, c: number) => k.pieza(`${id}:${i}`, () => k.sinSombra(() => cara(() => { for (let j = 0; j < 7; j++) k.paño(0.27 + j * 0.11, 0.06, 0.05, 0.075, 0.1, emite(c, 1)); })), {
            mueve: (p, f, t) => { p.enciende(t ? 0.12 * sin(t * (3 + i) + i * 2) : 0).escala(f > 0 ? min(1, 0.2 + f) : 0.001, eje); if (id === "roja") cae(p, f, t); } });
        luces("verde", verde); luces("roja", rojo);
    }
}

/** El vigilante: una lámpara que corre por el riel. Al notar la falla llega, baja y devuelve el equipo a su lugar. */
function vigilante(k: Kit) {
    const [x, y, z] = RIEL, colgado = 0.3, ojo: V3 = [x, 3.1, z];
    k.caja(x, y + 0.08, cz, 0.14, 0.08, fondo - 0.5, 0xc9d6dc); for (let i = 0; i < 4; i++) k.caja(x, ALTO - 0.12, Z0 + 1 + i * 1.7, 0.07, 0.34, 0.07, 0x8ba0ac);
    /** `f`: de 0 a 1 corre hasta el mueble; de ahí en adelante, lo que baja. */
    const corre = (f: number) => (RZ - z) * suave(f), baja = (f: number) => max(0, f - 1) * BAJADA;
    k.pieza("carro", () => k.caja(x, y, z, 0.3, 0.16, 0.5, C.oro, 0.04), { mueve: (p, f) => p.mueve(0, 0, corre(f)) });
    k.pieza("cuerda", () => k.sinSombra(() => k.tubo([x, y - 0.06 - colgado, z], [x, y - 0.06, z], 0.03, 0xdfe9ec, 6)), { mueve: (p, f) => p.alto(1 + baja(f) / colgado, y - 0.06).mueve(0, 0, corre(f)) });
    k.pieza("ojo", () => {
        k.bola(...ojo, 0.25, 0.23, 0.25, 0xf3f6f5, 12, 7); k.cil(x, 3.31, z, 0.12, 0.1, C.oro, 10);
        k.girar(x, 3.09, z, PI / 2 - 0.24, () => { k.tubo([0, 0, 0.17], [0, 0, 0.25], 0.155, negro, 16); disco(k, 0, 0, 0.252, 0.12, emite(0x7df0ff, 1), 16); disco(k, 0.035, 0.035, 0.256, 0.035, emite(0xffffff, 1), 8); });
        for (const s of [-1, 1]) { k.tubo([x, 3, z + s * 0.2], [x - 0.16, 2.88, z + s * 0.32], 0.035, 0xb9c9d0, 6); k.bola(x - 0.18, 2.87, z + s * 0.32, 0.06, 0.06, 0.06, C.oro, 6, 4); }
    }, { mueve: (p, f, t) => p.gira("y", f > 0 && f < 1 ? 0 : t ? 0.35 * sin(t * 0.9) * (f > 0 ? 0.2 : 1) : 0, ojo).mueve(0, -baja(f) + (t ? 0.02 * sin(t * 2.1) : 0), corre(f)) });
}

/** El latido, a la altura x (de −1 a 1): plano, con dos golpes. */
const latido = (x: number) => { const u = (((x + 1) * 1.5) % 1 + 1) % 1; return u < 0.36 || u > 0.72 ? 0 : u < 0.42 ? (u - 0.36) * 1.6 : u < 0.5 ? 0.096 + (u - 0.42) * 5.2 : u < 0.58 ? 0.512 - (u - 0.5) * 9.6 : u < 0.64 ? -0.256 + (u - 0.58) * 5.2 : (0.72 - u) * 0.7; };

/** El monitor: late mientras todo responde y anota lo que pasó. */
function aviso(k: Kit) {
    const o: V3 = [0.3, 2.42, -3.42], w = 2.3, h = 1.5, aqui = (fn: () => void) => k.girar(...o, PI / 2, () => k.sinSombra(fn));
    pantalla(k, o, w, h, emite(0x0f2230, 0.8), () => {
        for (let i = 0; i < 9; i++) k.paño(-1 + i * 0.25, 0.14, 0.004, 0.008, 0.62, emite(0x24475a, 0.7)); for (let i = 0; i < 4; i++) k.paño(0, -0.1 + i * 0.16, 0.004, w - 0.2, 0.008, emite(0x24475a, 0.7));
    });
    // El escritorio de abajo, con su teclado, una taza y la silla vacía: a esta hora no hay nadie.
    k.sombra(0.5, o[2], 0.8, 1.4, 0.6, 0.115, 1); k.caja(0.5, 1.02, o[2], 0.96, 0.09, 2.5, C.maderaClara, 0.03);
    for (const s of [-1, 1]) k.caja(0.5, 0.55, o[2] + s * 1.12, 0.8, 0.88, 0.09, acero, 0.02);
    k.caja(0.2, 1.36, o[2], 0.1, 0.62, 0.16, negro); k.caja(0.75, 1.09, o[2] - 0.1, 0.32, 0.05, 0.86, 0xdfe6e8, 0.02); k.cil(0.7, 1.16, o[2] + 0.72, 0.09, 0.19, C.ocre, 10); aro(k, 0.7, 1.16, o[2] + 0.83, 0.06, 0.02, C.ocre, 8);
    k.girar(1.75, 0.1, o[2] - 0.35, -PI / 2 + 0.5, () => { k.sombra(0, 0, 0.5, 0.5, 0.6, 0.01); for (let i = 0; i < 5; i++) k.viga([0, 0.1, 0], [cos(i * 1.257) * 0.36, 0.06, sin(i * 1.257) * 0.36], 0.05, 0.05, negro); k.cil(0, 0.3, 0, 0.04, 0.42, C.zincClaro, 6); k.caja(0, 0.55, 0, 0.58, 0.11, 0.56, 0x1f7f77, 0.05); k.caja(0, 0.98, -0.28, 0.54, 0.7, 0.1, 0x1f7f77, 0.05); });
    const trazo = (c: number, y: (x: number) => number) => { const n = 72; for (let i = 0; i < n; i++) { const a = -1 + (2 * i) / n, b = a + 2 / n; k.viga([a, 0.04 + y(a), 0.02], [b + 0.004, 0.04 + y(b), 0.02], 0.012, 0.036, emite(c, 1)); } };
    const hay = (p: Pose, f: number) => p.escala(f > 0 ? min(1, f) : 0.001, o);
    k.pieza("pulso", () => aqui(() => { trazo(verde, latido); k.rotulo("Todo responde", -0.3, 0.6, 0.02, 1.44, 0.18, emite(verde, 1)); }), { mueve: hay });
    k.pieza("plano", () => aqui(() => { trazo(rojo, () => 0); k.rotulo("No responde", -0.4, 0.6, 0.02, 1.24, 0.18, emite(rojo, 1)); }), { mueve: hay });
    k.pieza("punto", () => aqui(() => k.bola(-1, 0.04, 0.04, 0.045, 0.045, 0.02, emite(0xffffff, 1), 8, 4)), { mueve: (p, f, t) => { const u = (t * 0.42) % 1; hay(p, f); p.mueve(0, latido(-1 + 2 * u), -2 * u); } });
    for (const [i, texto] of ["03:12 dejó de responder", "03:13 volvió al reiniciar", "Falta buscar la causa"].entries()) k.pieza(`nota:${i}`, () => aqui(() => { const a = [1.86, 1.94, 1.7][i]; k.rotulo(texto, -1.04 + a / 2, -0.3 - i * 0.165, 0.02, a, 0.115, emite([0xffa59c, 0x8ff0bf, 0xffd27a][i], 1)); }), { mueve: hay });
}

function frente(k: Kit) {
    // Fachada de lamas, sin vitrina: una puerta de acero, una ventana alta y el nombre.
    k.caja(cx, ALTO / 2, Z1 - 0.1, ancho, ALTO, 0.26, hondo);
    for (let i = 0; i < 25; i++) { const x = X0 + 0.3 + i * 0.3; if (x < -2.55 || x > -0.65) k.caja(x, 1.62, Z1 + 0.07, 0.19, 2.8, 0.09, i % 2 ? 0x3a5f75 : 0x33566b, 0.015); }
    k.caja(cx, 0.24, Z1 + 0.06, ancho + 0.06, 0.48, 0.14, C.cemento, 0.03);
    k.caja(-1.6, 1.62, Z1 + 0.05, 1.8, 3.1, 0.2, 0xdfe5e6, 0.03); k.caja(-1.6, 1.55, Z1 + 0.14, 1.44, 2.8, 0.08, 0x8fa5b1, 0.03);
    k.tubo([-1.6, 2.15, Z1 + 0.15], [-1.6, 2.15, Z1 + 0.22], 0.33, acero, 18); k.girar(-1.6, 2.15, Z1 + 0.225, 0, () => disco(k, 0, 0, 0, 0.25, turno(emite(0x3d6f8c, 0.1), emite(0x7fe6f5, 0.95)), 18));
    k.cil(-1.08, 1.42, Z1 + 0.24, 0.04, 0.5, C.zincClaro, 6); k.caja(-1.6, 0.08, Z1 + 0.5, 2, 0.16, 0.8, C.piedra, 0.03);
    k.caja(-0.42, 1.62, Z1 + 0.17, 0.28, 0.42, 0.08, negro, 0.02); for (let i = 0; i < 9; i++) k.paño(-0.5 + (i % 3) * 0.08, 1.7 - floor(i / 3) * 0.08, Z1 + 0.215, 0.05, 0.05, emite(i === 4 ? verde : 0x9fb6c2, 0.7));
    k.caja(1.35, 2.35, Z1 + 0.13, 2.2, 0.7, 0.08, 0xdfe5e6, 0.02); k.paño(1.35, 2.35, Z1 + 0.18, 2, 0.5, turno(vidrio, emite(0x6fdcf0, 0.85))); for (const s of [-1, 0, 1]) k.caja(1.35 + s * 0.5, 2.35, Z1 + 0.19, 0.05, 0.52, 0.04, 0xdfe5e6);
    k.caja(cx, 3.62, Z1 + 0.1, ancho - 0.3, 0.86, 0.24, 0x16303f, 0.05); k.pieza("letrero", () => k.rotulo("Servidores", cx, 3.63, Z1 + 0.23, 4.4, 0.52, turno(emite(0xdaf7fb, 0.3), emite(0x9cf0ff, 1))), { mueve: (p, _f, t) => p.enciende(t ? 0.05 * sin(t * 2.3) : 0) });
    k.brillo(cx, 3.65, Z1 + 0.5, 3, 0x6fdcf0, 0.2); k.charco(-1.4, 3.7, 3.4, 1.4, 0x9fe4ff, 0.3);
    k.girar(cx, ALTO + 0.62, Z1 + 0.12, 0, () => fiesta(k, 7));
    for (const [x, z, r] of [[1.2, 3.1, 0.36], [2.3, 3.25, 0.42], [3.8, 1.2, 0.4]]) cardenales(k, x, 0, z, r, 0xf2bc49);
    k.arbol(-4.1, 4.1, 2.6, 0.95); k.farola(-2.7, 4.35, 3.7, PI / 2, 0x9fe4ff);
}

/** Arriba: el aire que enfría los equipos, los paneles y la antena con su luz. */
function azotea(k: Kit, y: number) {
    for (const [i, x] of [-3.3, -1].entries()) {
        k.sombra(x, -3.2, 1.1, 1, 0.6, y + 0.02, 1); k.caja(x, y + 0.62, -3.2, 1.8, 1.05, 1.6, 0xd5dee1, 0.06); for (let j = 0; j < 6; j++) k.caja(x, y + 0.3 + j * 0.13, -2.39, 1.5, 0.05, 0.04, 0x9db0b9);
        k.cil(x, y + 1.18, -3.2, 0.66, 0.1, 0x8a9ea9, 18); k.cil(x, y + 1.235, -3.2, 0.58, 0.02, negro, 18);
        k.pieza(`aspa:${i}`, () => { for (let j = 0; j < 4; j++) k.viga([x, y + 1.27, -3.2], [x + cos(j * PI / 2) * 0.54, y + 1.27, -3.2 + sin(j * PI / 2) * 0.54], 0.2, 0.03, 0xe9f0f1); k.cil(x, y + 1.29, -3.2, 0.12, 0.08, C.oro, 8); }, { mueve: (p, _f, t) => p.gira("y", t * (5 + i), [x, y + 1.27, -3.2]) });
    }
    for (let i = 0; i < 3; i++) k.local([-3.4 + i * 1.75, y + 0.52, -0.2], [1, 0, 0], [0, 0.86, -0.5], [0, 0.5, 0.86], () => { k.caja(0, 0, 0, 1.6, 1.15, 0.07, 0xc9d6dc, 0.02); k.paño(0, 0, 0.04, 1.5, 1.05, vidrio); for (let j = 1; j < 4; j++) k.paño(-0.75 + j * 0.375, 0, 0.045, 0.02, 1.05, 0x9fc0cf); k.paño(0, 0, 0.045, 1.5, 0.02, 0x9fc0cf); });
    const ax = 1.75, az = -3.4, h = 4.2;
    for (let i = 0; i < 3; i++) { const a = i * 2.09 + 0.4; k.tubo([ax + cos(a) * 0.55, y, az + sin(a) * 0.55], [ax, y + h, az], 0.05, i % 2 ? C.blanco : 0xd9483b, 6, 0.03); }
    for (let j = 1; j < 6; j++) k.cil(ax, y + j * 0.62, az, 0.5 * (1 - j / 7), 0.05, j % 2 ? 0xd9483b : C.blanco, 3);
    k.pieza("baliza", () => k.bola(ax, y + h + 0.12, az, 0.13, 0.15, 0.13, emite(rojo, 0.9), 9, 6), { mueve: (p, _f, t) => p.enciende(t ? -0.5 + 0.5 * sin(t * 2.6) : 0) }); k.brillo(ax, y + h + 0.12, az, 1.1, rojo, 0.4);
    k.local([ax - 0.1, y + 2.5, az + 0.3], [0.8, 0, -0.6], [0, 1, 0], [0.6, 0, 0.8], () => { k.tubo([0, 0, 0], [0, 0, 0.24], 0.1, C.blanco, 14, 0.5); k.tubo([0, 0, 0.2], [0, 0, 0.5], 0.025, C.zincClaro, 5); });
}
