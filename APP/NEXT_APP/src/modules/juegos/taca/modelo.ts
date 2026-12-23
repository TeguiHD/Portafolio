import { Taller } from "../comun/taller";
import type { V3 } from "../comun/tresd";
import { ARCO, BARRAS, GOLES_GANA, ladoDe, MX, MY, PIE, R } from "./motor";

/**
 * Las piezas del taca-taca, modeladas por código en metros: la mesa, las barras con sus manillas, un mono (se repite 22 veces)
 * y la bola. Ocho números por vértice: posición, normal, material y a qué pieza que se mueve pertenece.
 */
/** Materiales, en el orden en que los pinta el sombreador. */
export const M = { polera: 0, short: 1, piel: 2, pelo: 3, zapato: 4, cromo: 5, manilla: 6, goma: 7, aro: 8, bola: 9, cancha: 10, muro: 11, madera: 12, hueco: 13, piso: 14, pata: 15, cuenta: 16 } as const;
/** Piezas que se mueven: 0 a 7 las barras, 8 la bola, 9 lo fijo y desde 10 las cuentas del marcador. */
export const FIJO = 9, BOLA = 8, CUENTA = 10;
export const EJE = 0.0795, MURO = 0.05, FONDO_MESA = 0.105;
const mm = (v: number) => v / 1000;

/** El mono, colgado de su barra (el origen) y mirando hacia +x. */
export function mono(): Float32Array {
    const t = new Taller();
    const a = mm(PIE.ancho);
    t.torno([
        { z: -0.0755, rx: 0.0098, ry: a - 0.0012, m: M.zapato, x: 0.0015, filo: true }, { z: -0.0735, rx: 0.0118, ry: a, m: M.zapato, x: 0.0015 }, { z: -0.066, rx: 0.0112, ry: a, m: M.zapato, x: 0.001 }, { z: -0.0635, rx: 0.0082, ry: a - 0.0016, m: M.polera, filo: true },
        { z: -0.047, rx: 0.0082, ry: a - 0.0012, m: M.piel, filo: true }, { z: -0.034, rx: 0.0092, ry: a, m: M.short, filo: true }, { z: -0.0338, rx: 0.0122, ry: 0.0148, m: M.short, filo: true }, { z: -0.014, rx: 0.0126, ry: 0.0152, m: M.polera, filo: true },
        { z: -0.0135, rx: 0.0134, ry: 0.0158, m: M.polera, filo: true }, { z: 0.004, rx: 0.0132, ry: 0.0162, m: M.polera }, { z: 0.02, rx: 0.0125, ry: 0.0192, m: M.polera }, { z: 0.0285, rx: 0.0096, ry: 0.0168, m: M.polera }, { z: 0.0325, rx: 0.006, ry: 0.0078, m: M.piel, filo: true }, { z: 0.039, rx: 0.0054, ry: 0.0054, m: M.piel },
    ], 18, true, 0.82);
    for (const s of [-1, 1]) {
        t.torno([{ z: 0.006, rx: 0.0052, ry: 0.0046, m: M.polera, y: s * 0.0202, filo: true }, { z: 0.018, rx: 0.0062, ry: 0.0058, m: M.polera, y: s * 0.0186 }, { z: 0.0252, rx: 0.0042, ry: 0.0048, m: M.polera, y: s * 0.0162 }], 9);
        t.torno([{ z: -0.0135, rx: 0.0036, ry: 0.0034, m: M.piel, x: 0.003, y: s * 0.0205 }, { z: -0.0085, rx: 0.0044, ry: 0.004, m: M.piel, x: 0.0022, y: s * 0.0207 }, { z: 0.007, rx: 0.0042, ry: 0.0038, m: M.piel, y: s * 0.0202 }], 9);
    }
    t.esfera([0.0008, 0, 0.0508], [0.0122, 0.0112, 0.0142], M.piel, 16, 11);
    t.esfera([-0.0022, 0, 0.0545], [0.0126, 0.0122, 0.0128], M.pelo, 16, 9);
    return new Float32Array(t.d);
}

/** Las ocho barras, cada una con su manilla del lado de su equipo, y las cuentas del marcador. */
export function moviles(): Float32Array {
    const t = new Taller(FIJO);
    BARRAS.forEach((b, i) => {
        t.pieza = i;
        const s = -ladoDe(b.equipo), corre = mm(b.corre), cerca = mm(MY) + 0.052 + corre, lejos = mm(MY) + 0.05 + corre, tope = mm(Math.max(...b.monos)) + 0.026, r = 0.0068;
        t.tubo(0, 0, [[-s * lejos, 0, M.goma], [-s * lejos, 0.0092, M.goma], [-s * (lejos - 0.013), 0.0092, M.goma], [-s * (lejos - 0.013), r, M.cromo], [s * cerca, r, M.cromo]], 14);
        const m = (d: number, q: number, mat: number): [number, number, number] => [s * (cerca + d), q, mat];
        t.tubo(0, 0, [m(0, 0.007, M.aro), m(0.001, 0.0135, M.aro), m(0.011, 0.0135, M.aro), m(0.012, 0.0145, M.manilla), m(0.024, 0.0182, M.manilla), m(0.06, 0.0152, M.manilla), m(0.096, 0.0186, M.manilla), m(0.108, 0.0172, M.manilla), m(0.114, 0.0105, M.manilla), m(0.115, 0, M.manilla)], 18);
        for (const q of [-1, 1]) t.tubo(0, 0, [[q * tope, r, M.goma], [q * tope, 0.0118, M.goma], [q * (tope + 0.012), 0.0118, M.goma], [q * (tope + 0.012), r, M.goma]], 14);
    });
    for (let k = 0; k < GOLES_GANA * 2; k++) { t.pieza = CUENTA + k; const x = (k < GOLES_GANA ? 1 : -1) * (mm(MX) + 0.058); t.tubo(x, MURO + 0.026, [[-0.0105, 0.006, M.cuenta], [-0.0095, 0.0128, M.cuenta], [0.0095, 0.0128, M.cuenta], [0.0105, 0.006, M.cuenta]], 16); }
    t.pieza = BOLA; t.esfera([0, 0, 0], [mm(R), mm(R), mm(R)], M.bola, 28, 18);
    return new Float32Array(t.d);
}
/** Dónde va cada cuenta: las del que mete gol pasan al otro lado del alambre. */
export const cuentaEn = (k: number, goles: readonly [number, number]) => { const e = k < GOLES_GANA ? 0 : 1, i = k % GOLES_GANA, s = ladoDe(e as 0 | 1), n = goles[e]; return s * (i < n ? 0.215 - i * 0.0245 : -0.215 + (GOLES_GANA - 1 - i) * 0.0245); };

/** La mesa: cancha, muros, arcos, cajón, patas y piso. */
export function mesa(): Float32Array {
    const t = new Taller(FIJO), X = mm(MX), Y = mm(MY), A = mm(ARCO), g = 0.036, G = FONDO_MESA, B = -0.17, UP: V3 = [0, 0, 1];
    t.cuad([-X - G, -Y, 0], [X + G, -Y, 0], [X + G, Y, 0], [-X - G, Y, 0], M.cancha, UP);
    for (const s of [-1, 1]) {
        // Los costados, con un buje por barra.
        t.caja(-X - G, X + G, s < 0 ? -Y - g : Y, s < 0 ? -Y : Y + g, B, MURO, M.madera, 0.004);
        t.cuad([-X, s * (Y - 0.0004), 0], [X, s * (Y - 0.0004), 0], [X, s * (Y - 0.0004), MURO - 0.004], [-X, s * (Y - 0.0004), MURO - 0.004], M.muro, [0, -s, 0]);
        for (const b of BARRAS) t.caja(mm(b.x) - 0.019, mm(b.x) + 0.019, s * (Y + g / 2) - 0.0145, s * (Y + g / 2) + 0.0145, MURO - 0.002, EJE + 0.015, M.goma, 0.005);
        // El fondo: dos tramos de muro y el dintel del arco, que tapa el cajón donde cae la bola.
        const z = MURO - 0.004;
        for (const q of [-1, 1]) t.cuad([s * (X - 0.0004), q * A, 0], [s * (X - 0.0004), q * Y, 0], [s * (X - 0.0004), q * Y, z], [s * (X - 0.0004), q * A, z], M.muro, [-s, 0, 0]);
        t.caja(s < 0 ? -X - G : X, s < 0 ? -X : X + G, -Y, Y, MURO - 0.009, MURO, M.madera, 0.004);
        t.cuad([s * (X - 0.0006), -A, 0.041], [s * (X - 0.0006), A, 0.041], [s * (X - 0.0006), A, MURO - 0.003], [s * (X - 0.0006), -A, MURO - 0.003], M.aro, [-s, 0, 0]);
        t.cuad([s * (X + G - 0.004), -A, 0], [s * (X + G - 0.004), A, 0], [s * (X + G - 0.004), A, MURO], [s * (X + G - 0.004), -A, MURO], M.hueco, [-s, 0, 0]);
        for (const q of [-1, 1]) { t.cuad([s * X, q * A, 0], [s * (X + G), q * A, 0], [s * (X + G), q * A, MURO], [s * X, q * A, MURO], M.hueco, [0, -q, 0]); t.torno([{ z: 0, rx: 0.005, ry: 0.005, m: M.cromo, x: s * X, y: q * A }, { z: MURO - 0.002, rx: 0.005, ry: 0.005, m: M.cromo, x: s * X, y: q * A }], 10); }
        t.caja(s < 0 ? -X - G - 0.03 : X + G, s < 0 ? -X - G : X + G + 0.03, -Y - g, Y + g, B, MURO, M.madera, 0.004);
        // El alambre de las cuentas.
        const xs = s * (X + 0.058); t.tubo(xs, MURO + 0.026, [[-0.245, 0.0024, M.cromo], [0.245, 0.0024, M.cromo]], 8);
        for (const q of [-1, 1]) t.caja(xs - 0.006, xs + 0.006, q * 0.245 - 0.006, q * 0.245 + 0.006, MURO - 0.002, MURO + 0.034, M.goma, 0.003);
        for (const q of [-1, 1]) t.caja(s * (X + 0.05) - 0.045, s * (X + 0.05) + 0.045, q * (Y - 0.02) - 0.045, q * (Y - 0.02) + 0.045, -0.86, B, M.pata);
    }
    t.cuad([-7, -7, -0.86], [7, -7, -0.86], [7, 7, -0.86], [-7, 7, -0.86], M.piso, UP);
    return new Float32Array(t.d);
}
