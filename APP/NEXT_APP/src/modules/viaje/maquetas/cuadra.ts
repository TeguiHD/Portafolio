import { C, asfalto, emite, foco, pasto, turno, ventana, type Kit, type V3 } from "@/modules/barrio/kit";
import { jardin } from "@/modules/barrio/maquetas/calle";
import { PASO } from "./lugares";

const y = -0.2;
/** Las manzanas vecinas. Donde pasa la cámara van plazas bajas; las casas, solo atrás. */
const PLAZAS = [[-1, 1], [0, 1], [1, 1], [2, 1], [2, 0]], CASAS = [[2, -1], [-2, 0], [-2, -1], [-1, -2], [1, -2], [2, -2], [-2, -2]];

function manzana(k: Kit, x: number, z: number, conCasas: boolean) {
    const m = 5.3, n = Math.abs(Math.round(x + z * 3));
    k.sinSombra(() => { k.caja(x, y + 0.09, z, m * 2, 0.18, m * 2, C.piedra, 0.05); k.plano([[x - m + 1, z - m + 1], [x + m - 1, z - m + 1], [x + m - 1, z + m - 1], [x - m + 1, z + m - 1]], 0, pasto); });
    if (!conCasas) {
        // Un sendero en cruz y flores al ras.
        k.sinSombra(() => { k.caja(x, 0, z, 1.1, 0.03, m * 2 - 2, C.piedra); k.caja(x, 0, z, m * 2 - 2, 0.03, 1.1, C.piedra); k.cil(x, 0.02, z, 1.5, 0.04, C.piedra, 16); });
        for (const [a, b] of [[-1, -1], [1, 1], [1, -1], [-1, 1]]) jardin(k, x + a * 2.3, z + b * 2.4, 0.6);
        return;
    }
    const muros = [0xe9c58f, 0x8fbfc6, 0xd98c6a, 0xb9c79a], techos = [0xb5452b, 0x2f5f6e, 0xc65334, 0x5a4a63];
    for (const s of [-1, 1]) {
        const i = (n + (s > 0 ? 1 : 0)) % 4, cx = x + s * 2.1, w = 1.75, f = 1.55, h = 2.1 + 0.3 * (n % 2), cz = z - 0.6;
        k.sombra(cx, cz, 2.2, 2, 0.6, 0.02, 1);
        k.caja(cx, h / 2, cz, w * 2, h, f * 2, muros[i]);
        for (const d of [-1, 1]) k.cara([[cx - w - 0.2, h - 0.12, cz + d * (f + 0.3)], [cx + w + 0.2, h - 0.12, cz + d * (f + 0.3)], [cx + w + 0.2, h + 1.25, cz], [cx - w - 0.2, h + 1.25, cz]], techos[i], [0, 0.75, d * 0.66]);
        for (const d of [-1, 1]) k.cara([[cx + d * w, h, cz - f], [cx + d * w, h, cz + f], [cx + d * w, h + 1.12, cz]], muros[i], [d, 0, 0]);
        k.paño(cx - 0.75, h * 0.56, cz + f + 0.02, 0.8, 0.8, ventana); k.caja(cx + 0.7, 0.8, cz + f + 0.02, 0.75, 1.6, 0.06, techos[(i + 1) % 4]);
        k.girar(cx + w + 0.02, h * 0.56, cz, Math.PI / 2, () => k.paño(0, 0, 0, 0.9, 0.8, ventana));
    }
    k.arbol(x + 0.1, z + 2.7, 2.2, 0.9); k.arbol(x - 3.6, z + 3, 1.8, 0.7);
}

/** La calle que une los lugares: el pavimento, las líneas, los postes con sus cables y lo que está estacionado. */
export function cuadra(k: Kit) {
    k.sinSombra(() => {
        k.plano([[-95, -95], [95, -95], [95, 95], [-95, 95]], y, asfalto);
        // Pasos de cebra en los cruces, entre un lugar y otro.
        for (const [cx, cz] of [[0.5, 0.5], [-0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]]) for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
            k.caja(cx * PASO + s * 2.4, y + 0.012, cz * PASO - 0.78 + i * 0.39, 1.1, 0.02, 0.2, C.piedra);
            k.caja(cx * PASO - 0.78 + i * 0.39, y + 0.012, cz * PASO + s * 2.4, 0.2, 0.02, 1.1, C.piedra);
        }
    });
    for (const [i, j] of PLAZAS) manzana(k, i * PASO, j * PASO, false);
    for (const [i, j] of CASAS) manzana(k, i * PASO, j * PASO, true);
    const poste = 0x4a3a30, puntas: V3[] = [];
    for (let i = -1; i <= 3; i++) {
        const x = (i - 0.5) * PASO + 1.05, z = PASO / 2 + 1.75, h = 6.6;
        k.sinSombra(() => {
            k.tubo([x, y, z], [x, h, z], 0.15, poste, 8, 0.1); k.caja(x, h - 0.5, z, 0.12, 0.14, 2, poste); k.caja(x, h - 1.15, z, 0.1, 0.12, 1.4, poste);
            for (const d of [-0.85, -0.3, 0.3, 0.85]) k.cil(x, h - 0.34, z + d, 0.05, 0.16, 0x7fb6b0, 6);
            k.cil(x, h - 1.9, z + 0.3, 0.2, 0.62, 0x7e8b94, 9);
        });
        k.sombra(x, z, 0.4, 0.36, 0.6, y + 0.012); puntas.push([x, h - 0.26, z]);
    }
    for (let i = 1; i < puntas.length; i++) for (const d of [-0.85, -0.3, 0.3, 0.85]) k.cable([puntas[i - 1][0], puntas[i - 1][1], puntas[i - 1][2] + d], [puntas[i][0], puntas[i][1], puntas[i][2] + d], 0.75 + 0.12 * Math.abs(d), 0.022);
    // Dos pájaros en el cable.
    for (const x of [6.4, 6.9]) k.sinSombra(() => { k.bola(x, 5.62, PASO / 2 + 1.45, 0.12, 0.1, 0.09, C.tinta, 6, 4); k.bola(x + 0.1, 5.72, PASO / 2 + 1.45, 0.065, 0.065, 0.065, C.tinta, 6, 4); });
    // Un colectivo estacionado frente a la florería.
    k.girar(-9.2, y, PASO / 2 - 0.2, 0, () => {
        const lata = 0x1c2430, claro = 0xf3b73a;
        k.sombra(0, 0, 2, 0.95, 0.75, 0.015, 1);
        k.caja(0, 0.62, 0, 3.7, 0.62, 1.55, lata, 0.14); k.caja(-0.1, 1.16, 0, 2.05, 0.62, 1.4, lata, 0.16); k.caja(-0.1, 1.5, 0, 1.75, 0.06, 1.24, lata, 0.03);
        for (const s of [-1, 1]) { k.paño(-0.1, 1.17, s * 0.71, 1.7, 0.4, turno(0x7fb0c6, emite(0x35516a, 0.2))); for (const x of [-1.15, 1.15]) { k.tubo([x, 0.34, s * 0.62], [x, 0.34, s * 0.82], 0.34, C.negro, 12); k.tubo([x, 0.34, s * 0.8], [x, 0.34, s * 0.84], 0.17, 0xaab6bd, 10); } k.caja(1.86, 0.68, s * 0.52, 0.06, 0.16, 0.3, foco(0xfff0c0, 0.4)); }
        k.caja(-0.1, 1.66, 0, 0.72, 0.26, 0.4, claro, 0.03); k.girar(-0.1, 1.66, 0.21, 0, () => k.rotulo("24", 0, 0, 0, 0.3, 0.16, C.tinta));
    });
}
