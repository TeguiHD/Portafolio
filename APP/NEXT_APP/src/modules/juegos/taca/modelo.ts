import { ARCO, BARRAS, GOLES_GANA, ladoDe, MX, MY, PIE, R } from "./motor";

/**
 * Las piezas del taca-taca, modeladas por código en metros: la mesa, las barras con sus manillas, un mono (se repite 22 veces)
 * y la bola. Ocho números por vértice: posición, normal, material y a qué pieza que se mueve pertenece.
 */
export type V3 = [number, number, number];
/** Materiales, en el orden en que los pinta el sombreador. */
export const M = { polera: 0, short: 1, piel: 2, pelo: 3, zapato: 4, cromo: 5, manilla: 6, goma: 7, aro: 8, bola: 9, cancha: 10, muro: 11, madera: 12, hueco: 13, piso: 14, pata: 15, cuenta: 16 } as const;
/** Piezas que se mueven: 0 a 7 las barras, 8 la bola, 9 lo fijo y desde 10 las cuentas del marcador. */
export const FIJO = 9, BOLA = 8, CUENTA = 10;
export const EJE = 0.0795, MURO = 0.05, FONDO_MESA = 0.105;
const mm = (v: number) => v / 1000, T = Math.PI * 2;

const resta = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], punto = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cruz = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], uno = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

interface Anillo { z: number; rx: number; ry: number; m: number; x?: number; y?: number; /** Canto vivo: no se suaviza con lo de al lado. */ filo?: boolean }

class Taller {
    readonly d: number[] = []; pieza = FIJO;
    v(p: V3, n: V3, m: number) { this.d.push(p[0], p[1], p[2], n[0], n[1], n[2], m, this.pieza); }
    tri(a: V3, b: V3, c: V3, m: number, hacia: V3) { let n = uno(cruz(resta(b, a), resta(c, a))); if (punto(n, hacia) < 0) { n = [-n[0], -n[1], -n[2]]; [b, c] = [c, b]; } for (const p of [a, b, c]) this.v(p, n, m); }
    cuad(a: V3, b: V3, c: V3, d: V3, m: number, hacia: V3) { this.tri(a, b, c, m, hacia); this.tri(a, c, d, m, hacia); }
    /** Caja con el canto de arriba biselado. */
    caja(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m: number, b = 0) {
        const t = z1 - b;
        this.cuad([x0 + b, y0 + b, z1], [x1 - b, y0 + b, z1], [x1 - b, y1 - b, z1], [x0 + b, y1 - b, z1], m, [0, 0, 1]);
        for (const [a, c, n] of [[[x0, y0], [x1, y0], [0, -1]], [[x0, y1], [x1, y1], [0, 1]], [[x0, y0], [x0, y1], [-1, 0]], [[x1, y0], [x1, y1], [1, 0]]] as [number, number][][]) {
            this.cuad([a[0], a[1], z0], [c[0], c[1], z0], [c[0], c[1], t], [a[0], a[1], t], m, [n[0], n[1], 0]);
            const dentro = (p: number[]): V3 => [p[0] + (p[0] === x0 ? b : -b), p[1] + (p[1] === y0 ? b : -b), z1];
            if (b) this.cuad([a[0], a[1], t], [c[0], c[1], t], dentro(c), dentro(a), m, [n[0], n[1], 1]);
        }
    }
    /** Un sólido por anillos, de abajo hacia arriba. `m` de cada anillo pinta el tramo que parte de él. */
    torno(anillos: Anillo[], lados: number, tapas = true, cuadrado = 1) {
        const f = (v: number) => Math.sign(v) * Math.abs(v) ** cuadrado;
        const en = (a: Anillo, k: number): V3 => { const t = (T * k) / lados; return [(a.x ?? 0) + a.rx * f(Math.cos(t)), (a.y ?? 0) + a.ry * f(Math.sin(t)), a.z]; };
        const cara = (i: number, k: number): V3 => {
            const a = anillos[i], b = anillos[i + 1], g = (T * k) / lados, e = 0.02, q = a.rx + a.ry > b.rx + b.ry ? a : b;
            const tan: V3 = [q.rx * (f(Math.cos(g + e)) - f(Math.cos(g - e))), q.ry * (f(Math.sin(g + e)) - f(Math.sin(g - e))), 0], sube = resta(en(b, k), en(a, k)), n = uno(cruz(tan, sube));
            return punto(n, [Math.cos(g), Math.sin(g), 0]) < -0.001 ? [-n[0], -n[1], -n[2]] : n;
        };
        const normal = (i: number, j: number, k: number): V3 => { const a = cara(i, k), o = j === i ? i - 1 : i + 1; if (anillos[j].filo || o < 0 || o >= anillos.length - 1) return a; const b = cara(o, k); return uno([a[0] + b[0], a[1] + b[1], a[2] + b[2]]); };
        for (let i = 0; i + 1 < anillos.length; i++) for (let k = 0; k < lados; k++) {
            const m = anillos[i].m, [p, q, r, s] = [en(anillos[i], k), en(anillos[i], k + 1), en(anillos[i + 1], k + 1), en(anillos[i + 1], k)], [np, nq, nr, ns] = [normal(i, i, k), normal(i, i, k + 1), normal(i, i + 1, k + 1), normal(i, i + 1, k)];
            this.v(p, np, m); this.v(q, nq, m); this.v(r, nr, m); this.v(p, np, m); this.v(r, nr, m); this.v(s, ns, m);
        }
        if (tapas) for (const [a, h] of [[anillos[0], -1], [anillos[anillos.length - 1], 1]] as const) for (let k = 0; k < lados; k++) this.tri([a.x ?? 0, a.y ?? 0, a.z], en(a, k), en(a, k + 1), a.m, [0, 0, h]);
    }
    esfera(c: V3, r: V3, m: number, lados: number, pisos: number) {
        const p = (i: number, k: number): [V3, V3] => { const a = Math.PI * (i / pisos - 0.5), t = (T * k) / lados, n: V3 = [Math.cos(t) * Math.cos(a), Math.sin(t) * Math.cos(a), Math.sin(a)]; return [[c[0] + n[0] * r[0], c[1] + n[1] * r[1], c[2] + n[2] * r[2]], uno([n[0] / r[0], n[1] / r[1], n[2] / r[2]])]; };
        for (let i = 0; i < pisos; i++) for (let k = 0; k < lados; k++) for (const [a, b] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) { const [q, n] = p(i + a, k + b); this.v(q, n, m); }
    }
    /** Un tubo a lo largo de y, por tramos [y, radio, material]. */
    tubo(x: number, z: number, tramos: [number, number, number][], lados: number) {
        for (let i = 0; i + 1 < tramos.length; i++) {
            const [y0, r0, m] = tramos[i], [y1, r1] = tramos[i + 1];
            for (let k = 0; k < lados; k++) {
                const g = [k, k + 1].map((q) => (T * q) / lados), n = g.map((a): V3 => [Math.cos(a), 0, Math.sin(a)]), p = (q: number, y: number, r: number): V3 => [x + n[q][0] * r, y, z + n[q][2] * r];
                if (Math.abs(y1 - y0) < 1e-6) { this.cuad(p(0, y0, r0), p(1, y0, r0), p(1, y1, r1), p(0, y1, r1), m, [0, r1 > r0 ? -1 : 1, 0]); continue; }
                for (const [a, y, r] of [[0, y0, r0], [1, y0, r0], [1, y1, r1], [0, y0, r0], [1, y1, r1], [0, y1, r1]] as const) this.v(p(a, y, r), n[a], m);
            }
        }
    }
}

/** El mono, colgado de su barra (el origen) y mirando hacia +x. */
export function mono(): Float32Array {
    const t = new Taller(); t.pieza = 0;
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
    const t = new Taller();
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
    const t = new Taller(), X = mm(MX), Y = mm(MY), A = mm(ARCO), g = 0.036, G = FONDO_MESA, B = -0.17, UP: V3 = [0, 0, 1];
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
