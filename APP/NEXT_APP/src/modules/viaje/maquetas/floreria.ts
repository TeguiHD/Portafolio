import { C, emite, foco, interior, papel, turno, ventana, vidrio, type Kit, type V3 } from "@/modules/barrio/kit";
import { aro, calle, cardenales, disco, fiesta, suave } from "@/modules/barrio/maquetas/local";
import { flor, ramo, type Ramo } from "./ramos";

const { sin, PI } = Math;
const verde = 0x115957, jade = 0x18776e, nogal = 0x572c23, roble = 0x99502c, fierro = 0x1d3741, muro = 0xf0dfc0, rosa = 0xe9b6a4;
const marfil = turno(emite(C.crema, 0.25), emite(C.crema, 0.85));
/** El local: de x = −4,9 a 2,9 y de z = −4,9 a 2. El costado (+X) va abierto, como casa de muñecas. */
const X0 = -4.9, X1 = 2.9, Z0 = -4.9, Z1 = 2, ALTO = 3.95;
const cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2, ancho = X1 - X0, fondo = Z1 - Z0;

/** Florería Las Camelias por fuera y por dentro: la misma de la esquina de la portada, abierta para ver qué pasa adentro. */
export function floreria(k: Kit) {
    calle(k, 5.93, 4.9);
    obra(k); frente(k); altos(k); adentro(k); meson(k); vereda(k);
    k.lampara(-0.6, 3.1, -2.4, 4.2, 0xffd696, 1.05, 0.3);
    k.lampara(1.5, 2.3, -0.4, 2.8, 0xffcf8a, 0.55, 0.2);
    k.lampara(-1.4, 2.4, 3.5, 3.3, C.miel, 0.6, 0);
    k.lampara(-1, 5.1, 2.6, 2.4, C.menta, 0.55, 0);
    k.lampara(1.7, 1.7, -2.2, 1.5, C.menta, 0.9, 0.2); // la tableta, cuando entra el pedido
}

function obra(k: Kit) {
    k.caja(cx, 0.03, cz, ancho, 0.14, fondo, nogal);
    const L = 0.65;
    for (let i = 0; i < ancho / L; i++) for (let j = 0; j < fondo / L; j++) {
        const x = X0 + i * L, z = Z0 + j * L, x1 = Math.min(x + L - 0.012, X1), z1 = Math.min(z + L - 0.012, Z1);
        k.plano([[x, z], [x1, z], [x1, z1], [x, z1]], 0.105, (i + j) % 2 ? 0xf1e4c9 : 0x6fa39a);
    }
    // Muros del fondo: zócalo de listones verdes y papel claro arriba.
    k.caja(X0 + 0.12, ALTO / 2, cz, 0.24, ALTO, fondo, muro);
    k.caja(cx, ALTO / 2, Z0 + 0.12, ancho, ALTO, 0.24, rosa);
    k.girar(cx, 0, Z0 + 0.24, 0, () => { for (let i = 0; i < 18; i++) k.caja(-ancho / 2 + 0.22 + i * 0.433, 0.62, 0.03, 0.4, 1.05, 0.06, i % 2 ? jade : verde, 0.012); k.caja(0, 1.18, 0.06, ancho, 0.09, 0.12, C.crema); });
    // Vigas y losa de arriba; por el costado abierto se ve el canto.
    k.caja(cx, ALTO + 0.13, cz, ancho + 0.1, 0.28, fondo + 0.1, C.piedra);
    k.caja(X1 - 0.12, ALTO / 2, Z0 + 0.16, 0.3, ALTO, 0.32, 0xb75d3e, 0.03);
    k.caja(X1 - 0.12, ALTO / 2, Z1 - 0.16, 0.3, ALTO, 0.32, 0xb75d3e, 0.03);
    k.caja(X1 - 0.08, ALTO - 0.16, cz, 0.24, 0.34, fondo, nogal, 0.03);
    for (let i = 0; i < 4; i++) k.caja(cx, ALTO - 0.1, Z0 + 1.2 + i * 1.6, ancho - 0.4, 0.2, 0.17, roble);
}

/** La fachada a la calle: puerta, vitrina, toldo a rayas, letrero y la cortina metálica que baja al cerrar. */
function frente(k: Kit) {
    const pilar = (x: number, w: number) => { k.caja(x, ALTO / 2, Z1 - 0.13, w, ALTO, 0.34, muro, 0.02); k.caja(x, 0.36, Z1 + 0.02, w + 0.05, 0.72, 0.14, C.cemento, 0.03); };
    pilar(-4.67, 0.46); pilar(-2.35, 0.42); pilar(2.67, 0.46);
    k.caja(cx, 3.55, Z1 - 0.1, ancho, 0.82, 0.36, muro);
    // Vitrina con zócalo de madera y las flores de adentro.
    k.caja(0.16, 0.5, Z1 - 0.06, 4.6, 0.8, 0.3, verde, 0.02);
    for (let i = 0; i < 4; i++) k.caja(-1.55 + i * 1.14, 0.5, Z1 + 0.1, 0.98, 0.56, 0.05, jade, 0.025);
    k.caja(0.16, 0.93, Z1 + 0.06, 4.72, 0.1, 0.46, C.piedra, 0.02);
    k.paño(0.16, 2.06, Z1 + 0.02, 4.5, 2.16, interior);
    for (const x of [-2.12, -0.6, 0.92, 2.42]) k.caja(x, 2.06, Z1 + 0.07, 0.09, 2.2, 0.1, verde);
    k.caja(0.16, 3.14, Z1 + 0.07, 4.66, 0.1, 0.12, verde);
    for (const [x, t] of [[-1.72, 1], [-1.05, 0], [-0.1, 2], [0.5, 1], [1.35, 0], [1.98, 2]] as [number, Ramo][]) ramo(k, t, x, 0.97, Z1 + 0.27, 0.78 + 0.12 * k.azar(), 0);
    // Puerta con vidrio y su cartel.
    k.caja(-3.5, 1.65, Z1 - 0.08, 1.86, 3.1, 0.16, nogal);
    k.caja(-3.5, 1.6, Z1 + 0.02, 1.6, 2.94, 0.12, jade, 0.03);
    k.paño(-3.5, 2.02, Z1 + 0.09, 1.18, 1.86, interior);
    k.caja(-3.5, 0.6, Z1 + 0.09, 1.2, 0.62, 0.05, verde, 0.02);
    k.cil(-2.86, 1.42, Z1 + 0.18, 0.045, 0.5, 0xe3a84d, 6);
    k.caja(-3.5, 0.07, Z1 + 0.42, 2.1, 0.14, 0.86, C.piedra, 0.03);
    const eje: V3 = [-3.5, 2.2, Z1 + 0.16];
    k.pieza("cartel", () => {
        k.caja(-3.5, 2.2, Z1 + 0.16, 0.92, 0.44, 0.04, C.crema, 0.012);
        k.rotulo("Abierto", -3.5, 2.21, Z1 + 0.19, 0.76, 0.2, 0x0f6a55);
        k.girar(-3.5, 2.2, Z1 + 0.16, PI, () => k.rotulo("Cerrado", 0, 0.01, 0.03, 0.76, 0.2, 0xb3261e));
    }, { mueve: (p, f) => p.gira("y", PI * f, eje) });
    // La cortina: baja desde el dintel hasta la vereda.
    k.pieza("cortina", () => k.sinSombra(() => {
        for (let i = 0; i < 17; i++) k.caja(-0.96, 0.26 + i * 0.178, Z1 + 0.68, 7.2, 0.165, 0.055, i % 2 ? 0x8fa3ab : 0xa9bbc0, 0.02);
        k.caja(-0.96, 0.17, Z1 + 0.69, 7.26, 0.11, 0.1, fierro, 0.02);
        k.rotulo("Volvemos a las 8", -0.96, 1.66, Z1 + 0.73, 4.9, 0.44, 0x1d4a55);
    }), { mueve: (p, f) => p.alto(0.02 + 0.98 * f, 3.2) });
    for (const x of [-4.6, 2.66]) k.caja(x, 1.66, Z1 + 0.68, 0.1, 3.14, 0.13, fierro);
    k.caja(-0.96, 3.24, Z1 + 0.62, 7.3, 0.28, 0.4, fierro, 0.05);
    // Toldo a rayas.
    const n = 14, w = 7.5 / n;
    for (let i = 0; i < n; i++) {
        const x = -4.72 + i * w, c = i % 2 ? 0xf6ead0 : 0x1a7a6d;
        k.cara([[x, 3.62, Z1 + 0.36], [x + w, 3.62, Z1 + 0.36], [x + w, 2.92, Z1 + 1.72], [x, 2.92, Z1 + 1.72]], c);
        k.cara([[x, 2.92, Z1 + 1.72], [x + w, 2.92, Z1 + 1.72], [x + w, 2.68, Z1 + 1.73], [x + w / 2, 2.58, Z1 + 1.73], [x, 2.68, Z1 + 1.73]], c, [0, 0, 1]);
    }
    k.caja(-0.97, 2.92, Z1 + 1.71, 7.54, 0.05, 0.05, C.oro);
    // Letrero.
    k.pieza("letrero", () => {
        k.caja(-0.98, 4.42, Z1 + 0.12, 7.4, 0.96, 0.3, verde, 0.05);
        k.caja(-0.98, 4.42, Z1 + 0.28, 7.12, 0.72, 0.03, 0x0d4846);
        k.rotulo("Las Camelias", -0.62, 4.43, Z1 + 0.31, 4.9, 0.5, marfil);
        for (const x of [-4.02, 2.06]) flor(k, 1, x, 4.42, Z1 + 0.33, 0.32);
    }, { toca: "Prender el letrero", dura: 1.4, mueve: (p, f, t) => p.enciende(Math.max(sin(f * PI), t ? 0.06 + 0.05 * sin(t * 2.1) : 0)) });
    k.brillo(-1, 4.45, Z1 + 0.5, 3.4, C.menta, 0.2);
    k.girar(-0.98, 4.98, Z1 + 0.2, 0, () => fiesta(k, 7));
    k.charco(-1, 4.1, 4.4, 1.5, C.miel, 0.34);
}

/** El segundo piso, más atrás, con su terraza de macetas. */
function altos(k: Kit) {
    const y = ALTO + 0.27, x0 = X0 + 0.1, x1 = 0.7, z0 = Z0 + 0.1, z1 = 0.5, h = 2.7, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
    k.plano([[X0, Z0], [X1, Z0], [X1, Z1], [X0, Z1]], y + 0.01, 0x9a7a62);
    k.caja(mx, y + h / 2, mz, x1 - x0, h, z1 - z0, 0xcf6f4c);
    for (let i = 0; i < 10; i++) k.caja(mx, y + 0.18 + i * 0.27, mz, x1 - x0 + 0.03, 0.025, z1 - z0 + 0.03, 0xb95c3c);
    k.caja(mx, y + h + 0.1, mz, x1 - x0 + 0.5, 0.2, z1 - z0 + 0.5, C.piedra, 0.04);
    k.caja(mx, y + h + 0.26, mz, x1 - x0 + 0.2, 0.14, z1 - z0 + 0.2, C.zinc);
    for (let i = 0; i < 9; i++) k.caja(x0 + 0.3 + i * 0.62, y + h + 0.36, mz, 0.05, 0.07, z1 - z0 + 0.1, C.zincClaro);
    const hueco = (w: number, alto: number, luz: boolean) => { k.caja(0, 0, 0.02, w + 0.26, alto + 0.24, 0.1, C.crema, 0.02); k.paño(0, 0, 0.08, w, alto, luz ? ventana : vidrio); k.caja(0, 0, 0.1, 0.06, alto, 0.04, C.crema); k.caja(0, 0.12, 0.1, w, 0.06, 0.04, C.crema); k.caja(0, -alto / 2 - 0.16, 0.12, w + 0.4, 0.1, 0.26, C.piedra, 0.02); };
    for (const [x, luz] of [[-3.9, true], [-2.1, false], [-0.35, true]] as [number, boolean][]) k.girar(x, y + 1.42, z1, 0, () => { hueco(1.02, 1.3, luz); for (let i = 0; i < 4; i++) k.bola(-0.42 + i * 0.28, -0.72, 0.24, 0.17, 0.14, 0.13, i % 2 ? C.hoja : C.hojaClara, 6, 3, 0.3); for (let i = 0; i < 3; i++) k.bola(-0.3 + i * 0.3, -0.6, 0.29, 0.07, 0.07, 0.07, papel([0xff6a78, C.oro, 0xf7a2cf][i]), 5, 3); });
    for (const [z, luz] of [[-3.7, false], [-1.7, true]] as [number, boolean][]) k.girar(x1, y + 1.42, z, PI / 2, () => hueco(1.1, 1.3, luz));
    // Baranda y macetas de la terraza.
    for (const [a, b] of [[[X1 - 0.1, y, Z0 + 0.1], [X1 - 0.1, y, Z1 - 0.1]], [[X0 + 0.1, y, Z1 - 0.1], [X1 - 0.1, y, Z1 - 0.1]]] as [V3, V3][]) {
        for (const h1 of [0.42, 0.82]) k.viga([a[0], a[1] + h1, a[2]], [b[0], b[1] + h1, b[2]], 0.05, 0.05, fierro);
        for (let i = 0; i <= 9; i++) { const t = i / 9; k.viga([a[0] + (b[0] - a[0]) * t, y, a[2] + (b[2] - a[2]) * t], [a[0] + (b[0] - a[0]) * t, y + 0.84, a[2] + (b[2] - a[2]) * t], 0.04, 0.04, fierro); }
    }
    for (const [x, z, r] of [[1.6, -4.1, 0.4], [2.25, -3.2, 0.3], [2.2, 1.2, 0.34], [-4.2, 1.3, 0.3]]) cardenales(k, x, y, z, r, [0xf43e4b, 0xf2bc49, 0xf59bd0][Math.floor(k.azar() * 3)]);
    // Mesa y sillas de la terraza, y el estanque de agua en el techo.
    k.cil(1.75, y + 0.62, -1, 0.5, 0.06, C.crema, 12); k.cil(1.75, y + 0.31, -1, 0.05, 0.62, fierro, 6);
    for (const s of [-1, 1]) { k.caja(1.75, y + 0.38, -1 + s * 0.82, 0.44, 0.06, 0.42, C.teja); k.caja(1.75, y + 0.68, -1 + s * 1.02, 0.44, 0.5, 0.05, C.teja); }
    k.cil(-3.6, y + h + 0.95, -3.4, 0.72, 1.2, 0x2f4a63, 12); k.cil(-3.6, y + h + 1.6, -3.4, 0.76, 0.12, 0x3f5f7c, 12, 0.4);
    k.caja(-1, y + h + 0.6, -3.6, 0.9, 0.6, 0.8, 0x9fb1b8, 0.05); aro(k, -1, y + h + 0.62, -3.18, 0.24, 0.05, C.hierro, 12);
}

function adentro(k: Kit) {
    // Estantería del fondo, mirando al costado abierto.
    k.girar(X0 + 0.26, 0, cz, PI / 2, () => {
        const w = 6;
        for (const h of [0.55, 1.5, 2.45]) k.caja(0, h, 0.32, w, 0.08, 0.62, roble);
        for (const x of [-w / 2, -1, 1, w / 2]) k.caja(x, 1.5, 0.3, 0.09, 2.9, 0.6, nogal);
        for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) {
            const x = -2.5 + i, y = 0.59 + j * 0.95, t = ((i + j) % 3) as Ramo;
            k.cil(x, y + 0.17, 0.36, 0.2, 0.34, [0x3b8f97, C.zincClaro, C.teja][(i * 2 + j) % 3], 8, 0.24);
            for (let q = 0; q < 3; q++) k.bola(x - 0.14 + q * 0.14, y + 0.44, 0.36, 0.13, 0.12, 0.13, q % 2 ? C.hoja : C.hojaClara, 5, 3, 0.3);
            for (const [u, v] of [[-0.13, 0.58], [0.14, 0.6], [0, 0.72]]) flor(k, t, x + u, y + v, 0.44, 0.14, 0);
        }
    });
    // Muro del costado: un cuadro, el reloj y repisas.
    k.girar(0, 0, Z0 + 0.24, 0, () => {
        k.caja(-2.6, 2.5, 0.05, 1.3, 1, 0.08, nogal, 0.02); k.paño(-2.6, 2.5, 0.1, 1.12, 0.82, 0xf4ead2); flor(k, 1, -2.6, 2.5, 0.14, 0.32);
        k.tubo([1.1, 2.72, 0], [1.1, 2.72, 0.1], 0.46, nogal, 18); disco(k, 1.1, 2.72, 0.11, 0.39, C.crema, 18);
        for (let i = 0; i < 12; i++) { const a = (i * PI) / 6; k.bola(1.1 + sin(a) * 0.32, 2.72 + Math.cos(a) * 0.32, 0.12, 0.022, 0.022, 0.01, C.tinta, 4, 2); }
        k.pieza("horario", () => k.viga([1.1, 2.72, 0.14], [1.1, 2.92, 0.14], 0.045, 0.02, C.tinta), { mueve: (p, f) => p.gira("z", -2 * PI * ((22.78 + f * 9.25) / 12), [1.1, 2.72, Z0 + 0.24]) });
        k.pieza("minutero", () => k.viga([1.1, 2.72, 0.16], [1.1, 3.02, 0.16], 0.03, 0.02, 0xb3261e), { mueve: (p, f) => p.gira("z", -2 * PI * (22.78 + f * 9.25), [1.1, 2.72, Z0 + 0.24]) });
    });
    // Lámparas que cuelgan sobre el mesón.
    for (const z of [-3.1, -1.5, 0.1]) {
        k.sinSombra(() => k.tubo([0.9, ALTO - 0.1, z], [0.9, 3.05, z], 0.02, C.negro, 4));
        k.cil(0.9, 2.95, z, 0.3, 0.24, verde, 12, 0.08); k.bola(0.9, 2.8, z, 0.11, 0.12, 0.11, foco(0xffdf9b, 0.7), 8, 5); k.brillo(0.9, 2.8, z, 0.95, C.miel, 0.32, false);
    }
    // Baldes en el piso.
    for (const [x, z, t] of [[-2.6, 1.2, 0], [-1.7, 1.35, 2], [-0.8, 1.2, 1], [-3.6, 1.3, 1]] as [number, number, Ramo][]) {
        k.sombra(x, z, 0.5, 0.45, 0.6, 0.115); k.cil(x, 0.37, z, 0.24, 0.54, C.zincClaro, 10, 0.31);
        for (let q = 0; q < 5; q++) { const a = q * 1.26; k.bola(x + Math.cos(a) * 0.16, 0.74, z + sin(a) * 0.16, 0.15, 0.16, 0.15, q % 2 ? C.hoja : C.hojaClara, 5, 3, 0.3); flor(k, t, x + Math.cos(a) * 0.18, 0.95 + 0.1 * (q % 2), z + sin(a) * 0.18, 0.16, 0); }
    }
}

/** El mesón: aquí llega el pedido (la tableta), sale la etiqueta y se arma el ramo. */
function meson(k: Kit) {
    const x = 1.05, z = -1.5, y = 1.16;
    k.sombra(x, z, 1.1, 2.6, 0.6, 0.115, 1);
    k.caja(x, 0.58, z, 0.96, 1, 4.3, verde, 0.03);
    k.girar(x + 0.48, 0.58, z, PI / 2, () => { for (let i = 0; i < 5; i++) k.caja(-1.68 + i * 0.84, 0, 0.02, 0.72, 0.74, 0.05, jade, 0.025); });
    k.caja(x, y - 0.05, z, 1.2, 0.1, 4.56, C.maderaClara, 0.03);
    // Rollo de papel, tijera, cintas.
    k.tubo([x - 0.32, y + 0.16, z + 1.35], [x - 0.32, y + 0.16, z + 2.05], 0.15, 0xe3b981, 10); k.caja(x + 0.08, y + 0.005, z + 1.7, 0.74, 0.012, 0.68, 0xecc792);
    for (let i = 0; i < 3; i++) k.tubo([x + 0.4, y + 0.08, z + 0.5 + i * 0.1], [x + 0.4, y + 0.08, z + 0.58 + i * 0.1], 0.09, [0x1b6d68, 0xd8344b, 0x7d4bb0][i], 10);
    // La tableta en su atril.
    const pz = z - 0.72;
    k.girar(x + 0.24, y, pz, PI / 2, () => {
        k.caja(0, 0.06, -0.14, 0.5, 0.1, 0.34, fierro, 0.02);
        k.local([0, 0.46, 0], [1, 0, 0], [0, 0.94, -0.34], [0, 0.34, 0.94], () => { k.caja(0, 0, 0, 1.22, 0.86, 0.07, 0x18222e, 0.025); k.paño(0, 0, 0.04, 1.1, 0.74, turno(emite(0x27404f, 0.1), emite(0x1b2f3c, 0.3))); });
    });
    const pantalla = (fn: () => void) => k.girar(x + 0.24, y, pz, PI / 2, () => k.local([0, 0.46, 0.02], [1, 0, 0], [0, 0.94, -0.34], [0, 0.34, 0.94], () => k.sinSombra(fn)));
    k.pieza("pedido", () => pantalla(() => {
        k.paño(0, 0, 0.032, 1.1, 0.74, emite(0xf6f3e8, 0.95)); k.paño(0, 0.28, 0.036, 1.1, 0.18, emite(0x127468, 0.95)); k.rotulo("Pedido 1", -0.2, 0.28, 0.04, 0.52, 0.1, emite(C.crema, 1));
        for (const [w, h] of [[0.52, 0.08], [0.42, -0.04], [0.48, -0.16]]) k.paño(-0.5 + w / 2, h, 0.036, w, 0.05, emite(0x8b98a5, 0.9));
    }), { mueve: (p, f) => p.escala(Math.max(0.001, suave(f)), [x + 0.3, y + 0.46, pz]) });
    k.pieza("listo", () => pantalla(() => { disco(k, 0.33, -0.06, 0.045, 0.17, emite(0x1fae7a, 1), 16); k.viga([0.25, -0.06, 0.06], [0.31, -0.13, 0.06], 0.035, 0.02, emite(0xffffff, 1)); k.viga([0.31, -0.13, 0.06], [0.42, 0.02, 0.06], 0.035, 0.02, emite(0xffffff, 1)); }), {
        mueve: (p, f) => p.escala(Math.max(0.001, f < 1 ? suave(f) * (1 + 0.35 * sin(f * PI)) : 1), [x + 0.32, y + 0.42, pz - 0.33]) });
    // La impresora de etiquetas.
    const iz = z - 1.72;
    k.caja(x + 0.1, y + 0.2, iz, 0.6, 0.4, 0.72, 0x263442, 0.05); k.caja(x + 0.41, y + 0.24, iz, 0.03, 0.05, 0.5, C.negro); k.caja(x + 0.1, y + 0.42, iz, 0.4, 0.05, 0.5, 0x3d5063, 0.02);
    k.bola(x + 0.41, y + 0.34, iz + 0.24, 0.03, 0.03, 0.03, foco(C.menta, 0.8), 5, 3);
    k.pieza("etiqueta", () => k.sinSombra(() => k.girar(x + 0.42, y + 0.24, iz, PI / 2, () => k.local([0, 0, 0], [1, 0, 0], [0, -0.42, 0.91], [0, 0.91, 0.42], () => {
        k.paño(0, 0.26, 0, 0.46, 0.54, papel(0xfffdf4)); for (const [w, h] of [[0.3, 0.42], [0.34, 0.34], [0.22, 0.26]]) k.paño(-0.17 + w / 2, h, 0.006, w, 0.035, C.tinta); for (let i = 0; i < 9; i++) k.paño(-0.17 + i * 0.042, 0.12, 0.006, 0.018 + 0.012 * (i % 2), 0.13, C.negro);
    }))), { mueve: (p, f) => p.escala(Math.max(0.001, suave(f)), [x + 0.42, y + 0.24, iz]) });
    // Quien atiende, detrás del mesón, con delantal; y el ramo que arma.
    const gz = z + 0.5;
    k.pieza("florista", () => {
        k.persona(x - 1.05, gz, PI / 2, { escala: 1.42, ropa: 0xd8586b, pelo: 0x40261b, brazos: [0.75, 0.75], y: 0.1 });
        k.girar(x - 1.05, 0.1, gz, PI / 2, () => { k.cil(0, 1.02, 0.02, 0.29, 0.62, 0x1b6d68, 9, 0.24); k.caja(0, 1.42, 0.22, 0.36, 0.5, 0.06, 0x1b6d68, 0.02); flor(k, 1, 0.12, 1.62, 0.26, 0.08); k.bola(0, 2.26, -0.18, 0.15, 0.15, 0.14, 0x40261b, 7, 4); });
    }, { mueve: (p, f, t) => p.mueve(0, t ? 0.018 * sin(t * 2.4) : 0, 0).escala(Math.max(0.001, suave(f)), [x - 1.05, 0.1, gz]) });
    const base: V3 = [x + 0.12, y + 0.02, z + 1.45];
    for (const t of [0, 1, 2] as const) k.pieza(`ramo:${t}`, () => { k.sombra(base[0], base[2], 0.4, 0.4, 0.5, y + 0.01); ramo(k, t, ...base, 1.32); }, { mueve: (p, f) => p.escala(Math.max(0.001, f), base) });
}

function vereda(k: Kit) {
    // Escalones de flores a los lados de la vitrina y un pizarrón.
    for (const [x, z, r, c] of [[2.3, 3.3, 0.36, 0xf2bc49], [-2.35, 3.05, 0.34, 0xf43e4b], [3.7, 1.9, 0.42, 0xf59bd0], [3.75, 0.4, 0.34, 0xf43e4b]]) cardenales(k, x, 0, z, r, c);
    k.girar(0.55, 0, 3.75, 0.22, () => {
        k.sombra(0, 0, 0.7, 0.5, 0.6); for (const s of [-1, 1]) k.local([0, 0.62, s * 0.17], [1, 0, 0], [0, 0.96, -s * 0.27], [0, s * 0.27, 0.96], () => { k.caja(0, 0, 0, 1.02, 1.26, 0.06, nogal, 0.02); if (s > 0) { k.paño(0, 0.03, 0.04, 0.86, 1.04, 0x20343a); k.rotulo("Ramos", 0, 0.26, 0.05, 0.66, 0.2, marfil); k.rotulo("de hoy", 0, 0, 0.05, 0.6, 0.17, marfil); flor(k, 0, 0, -0.29, 0.06, 0.15, 0); } });
    });
    k.arbol(-4.15, 4.2, 2.7, 0.98); k.farola(4.35, 3.6, 3.7, PI * 0.75);
}
