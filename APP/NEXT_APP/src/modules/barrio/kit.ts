import type { Temporada } from "@/modules/temporadas/calendario";
import { LETRAS, anchoLetra } from "./letras";

/**
 * El kit con que se modelan las maquetas del barrio: cajas biseladas, tubos, esferas facetadas, rótulos a pincel y la luz
 * horneada en los vértices. No usa DOM ni WebGL: corre igual en el Worker que dibuja (motor.ts), en las pruebas y en Node,
 * de donde salen las láminas fijas y los archivos GLB.
 *
 * Unidades en metros. Y es la altura y la vereda está en y = 0. Una maqueta cabe en x, z ∈ [−9, 9] e y ∈ [−0,9, 10].
 * La cámara mira desde +X +Z (43° de giro, 31° de altura): lo que importa va en las caras +Z (izquierda) y +X (derecha).
 */
export type V3 = readonly [number, number, number];
/** Un color de día y otro de noche, cada uno con cuánto brilla por sí mismo (0 pintura, 1 encendido). */
export interface Material { dia: number; luna: number; eDia: number; eLuna: number; tipo: number }
export type Pintura = number | Material;

/** Tipos de superficie que el sombreador trata aparte. */
export const TIPO = { pintura: 0, vidrio: 1, vitrina: 2, asfalto: 3, vereda: 4, papel: 5, agua: 6, pasto: 7 } as const;

/** Colores de la casa: los mismos de la esquina, para que todo parezca la misma ciudad. */
export const C = {
    menta: 0x5eead4, miel: 0xf6b65b, tinta: 0x243143, hierro: 0x37485a, crema: 0xffedc9, cobre: 0xc67946, pino: 0x146863, oro: 0xf3b34c,
    rojo: 0xd64838, teja: 0xc45037, tejaClara: 0xe8724a, piedra: 0xeee3ca, ladrillo: 0xaa6740, zinc: 0x3976a1, zincClaro: 0x84a8b8,
    ocre: 0xff9826, hoja: 0x4b8955, hojaClara: 0x809f48, tronco: 0x6a4832, madera: 0xa45b32, maderaClara: 0xd78a48, cemento: 0xbbac93,
    asfalto: 0x586071, losa: 0xd6c7b3, azul: 0x1879dd, blanco: 0xf5f8fa, negro: 0x141b25,
} as const;

/** Encendido siempre, de día y de noche. */
export const emite = (c: number, k = 1, tipo = 0): Material => ({ dia: c, luna: c, eDia: k, eLuna: k, tipo });
/** Una superficie que cambia al caer la noche: turno(0xffffff, emite(C.miel)). */
export const turno = (dia: Pintura, luna: Pintura): Material => {
    const d = mat(dia), l = mat(luna);
    return { dia: d.dia, luna: l.luna, eDia: d.eDia, eLuna: l.eLuna, tipo: d.tipo || l.tipo };
};
const mat = (m: Pintura): Material => (typeof m === "number" ? { dia: m, luna: m, eDia: 0, eLuna: 0, tipo: 0 } : m);
/** Vidrio oscuro con reflejos. */
export const vidrio: Material = emite(0x20455e, 0, TIPO.vidrio);
/** Una ventana: espejo de día, encendida de noche. */
export const ventana: Material = turno(emite(0x3d6f8c, 0.05, TIPO.vitrina), emite(C.miel, 0.95, TIPO.vitrina));
/** El interior de un local: tibio de día, encendido de noche. */
export const interior: Material = turno(emite(0xe9a75f, 0.45, TIPO.vitrina), emite(C.miel, 1, TIPO.vitrina));
/** Una luz: apagada de día, encendida de noche. */
export const foco = (c: number = C.miel, dia = 0.25): Material => turno(emite(c, dia), emite(c, 1));
export const asfalto: Material = emite(C.asfalto, 0, TIPO.asfalto);
export const vereda: Material = emite(C.losa, 0, TIPO.vereda);
export const pasto: Material = emite(0x6f9a4b, 0, TIPO.pasto);
export const agua: Material = emite(0x2f7f97, 0.05, TIPO.agua);
export const papel = (c: number): Material => turno(emite(c, 0.12, TIPO.papel), emite(c, 0.5, TIPO.papel));

const { sin, cos, PI, max, min, abs, ceil, floor, hypot } = Math, T = 2 * PI;
export const suma = (a: V3, b: V3, t = 1): V3 => [a[0] + b[0] * t, a[1] + b[1] * t, a[2] + b[2] * t];
export const resta = (a: V3, b: V3): V3 => suma(a, b, -1);
export const punto = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cruz = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const por = (a: V3, t: number): V3 => [a[0] * t, a[1] * t, a[2] * t];
export const unidad = (a: V3): V3 => por(a, 1 / (hypot(...a) || 1));
export const mezcla = (a: V3, b: V3, t: number): V3 => suma(a, resta(b, a), t);
const X: V3 = [1, 0, 0], Y: V3 = [0, 1, 0], Z: V3 = [0, 0, 1], CERO: V3 = [0, 0, 0];

/** Hacia dónde mira la cámara en reposo, y el sol del dibujo. */
export const GIRO = (43 * PI) / 180, ALTO = (31 * PI) / 180;
export const MIRADA: V3 = [sin(GIRO) * cos(ALTO), sin(ALTO), cos(GIRO) * cos(ALTO)];
export const SOL: V3 = unidad([-0.66, 1, 0.69]);

/** Transformación de una pieza que se mueve. Se componen en el orden en que se llaman. */
export class Pose {
    /** Tres filas de una matriz afín de 3 × 4. */
    readonly m = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);
    brillo = 0;
    nueva() { this.m.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]); this.brillo = 0; return this; }
    mueve(x: number, y: number, z: number) { this.m[3] += x; this.m[7] += y; this.m[11] += z; return this; }
    /** Gira `a` radianes alrededor del eje dado, que pasa por `centro`. */
    gira(eje: "x" | "y" | "z", a: number, centro: V3 = CERO) {
        const m = this.m, c = cos(a), s = sin(a), i = eje === "x" ? 4 : eje === "y" ? 8 : 0, j = eje === "x" ? 8 : eje === "y" ? 0 : 4;
        this.mueve(-centro[0], -centro[1], -centro[2]);
        for (let k = 0; k < 4; k++) { const u = m[i + k], v = m[j + k]; m[i + k] = c * u - s * v; m[j + k] = s * u + c * v; }
        return this.mueve(...centro);
    }
    escala(k: number, centro: V3 = CERO) {
        this.mueve(-centro[0], -centro[1], -centro[2]);
        for (let i = 0; i < 12; i++) this.m[i] *= k;
        return this.mueve(...centro);
    }
    /** Encoge o estira a lo alto, con la altura `y` fija: una cortina que baja, un papel que sale. */
    alto(k: number, y: number) {
        for (let i = 4; i < 8; i++) this.m[i] *= k;
        return this.mueve(0, y * (1 - k), 0);
    }
    /** Luz propia que se le suma (0 a 1): encender un letrero al tocarlo. Con −1 se apaga lo que venía encendido. */
    enciende(k: number) { this.brillo = k; return this; }
}

export interface OpcionesPieza {
    /** Lo que hace al tocarla, para el lector de pantalla y la etiqueta («Tocar el timbre»). Sin esto no responde. */
    toca?: string;
    /** «golpe»: va y termina sola; «alterna»: queda abierta o cerrada. Por omisión, golpe. */
    modo?: "golpe" | "alterna";
    /** Segundos que dura el movimiento. */
    dura?: number;
    /**
     * Su movimiento. `f` va de 0 a 1 al tocarla (en «alterna» se queda en 1) y `t` son los segundos desde que se ve, para lo que
     * se mueve solo. Con «menos movimiento», t es siempre 0.
     */
    mueve?: (p: Pose, f: number, t: number) => void;
}
export interface Pieza extends OpcionesPieza { id: string; indice: number; centro: V3 }
/** Luz puntual que tiñe lo que tiene cerca. `dia`: cuánta queda de día. */
export interface Lampara { p: V3; radio: number; color: V3; fuerza: number; dia: number }

/** Lo que sale de modelar: vértices listos para la tarjeta de video. */
export interface Malla {
    n: number;
    posiciones: Float32Array;
    normales: Int8Array;
    /** Color y brillo propio, de día y de noche (RGBA, 0–255). */
    dia: Uint8Array;
    luna: Uint8Array;
    /** Tipo de superficie, oclusión, sol directo y pieza. */
    datos: Uint8Array;
    /** Sombras de contacto y resplandores: 12 números por vértice (posición, u, v, tipo, rgb, fuerza, solo de noche, radio). */
    sombras: Float32Array;
    luces: Float32Array;
    piezas: Pieza[];
    lamparas: Lampara[];
    /** Desde dónde se mira en reposo: giro y altura, en radianes, sumados al ángulo de siempre. */
    reposo: readonly [number, number];
    /** Sombra del sol sobre el piso, de LADO × LADO. */
    huella: Uint8Array;
}

export const LADO = 192;
const CAPA = LADO * LADO, PISOS = 112, MEDIO = LADO / 2, BASE = 9;

export interface OpcionesKit { temporada?: Temporada | null; /** Menos muestras de luz, para equipos modestos. */ modesto?: boolean; semilla?: number }

export type Kit = ReturnType<typeof crearKit>;
/** Una maqueta: recibe el kit y modela con él. */
export type Maqueta = (k: Kit) => void;

export function crearKit({ temporada = null, modesto = false, semilla = 815 }: OpcionesKit = {}) {
    let seed = semilla;
    /** Azar con semilla: la maqueta sale igual cada vez. */
    function azar() { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 4294967296; }

    let cabida = 1 << 16, n = 0;
    let P = new Float32Array(cabida * 3), N = new Int8Array(cabida * 4), D = new Uint8Array(cabida * 4), L = new Uint8Array(cabida * 4), M = new Uint8Array(cabida * 4);
    function crecer() {
        cabida *= 2;
        const de = <A extends Float32Array | Int8Array | Uint8Array>(a: A, k: number) => { const b = new (a.constructor as new (n: number) => A)(cabida * k); b.set(a as never); return b; };
        P = de(P, 3); N = de(N, 4); D = de(D, 4); L = de(L, 4); M = de(M, 4);
    }
    const sombras: number[] = [], luces: number[] = [], piezas: Pieza[] = [], lamparas: Lampara[] = [];
    let actual = 0, enVoxeles = true, rotulando = false;
    /** Las caras de más de 20 cm², para que dos en el mismo plano no se peleen (ver `separar`). */
    const lisas: { de: number; a: number; s: V3; p: V3[]; d: number }[] = [];
    const vox = new Uint8Array(CAPA * PISOS);

    // Marco local: todo lo que se modela pasa por él.
    let origen: V3 = CERO, ex: V3 = X, ey: V3 = Y, ez: V3 = Z;
    const dir = ([x, y, z]: V3): V3 => [x * ex[0] + y * ey[0] + z * ez[0], x * ex[1] + y * ey[1] + z * ez[1], x * ex[2] + y * ey[2] + z * ez[2]];
    const pos = (p: V3): V3 => suma(origen, dir(p));
    /** Modela dentro de un marco propio: origen y tres ejes. */
    function local(o: V3, i: V3, j: V3, k: V3, fn: () => void) {
        const previo = [origen, ex, ey, ez] as const;
        [origen, ex, ey, ez] = [pos(o), dir(i), dir(j), dir(k)];
        fn();
        [origen, ex, ey, ez] = previo;
    }
    /** Mueve el origen a (x, y, z) y gira `a` radianes alrededor de la vertical. Con a = π/2, el frente (+Z) pasa a mirar a +X. */
    const girar = (x: number, y: number, z: number, a: number, fn: () => void) => local([x, y, z], [cos(a), 0, -sin(a)], Y, [sin(a), 0, cos(a)], fn);

    function cubrir(a: V3, b: V3, c: V3) {
        const u = resta(b, a), v = resta(c, a), densidad = modesto ? 11 : 14, f = ceil(hypot(...v) * densidad), g = ceil(hypot(...u) * densidad) || 1;
        for (let i = 0; i <= f; i++) {
            const t = f ? i / f : 0, h = ceil(g * (1 - t));
            for (let j = 0; j <= h; j++) {
                const s = j / g, x = floor((a[0] + v[0] * t + u[0] * s) * 10 + MEDIO), y = floor((a[1] + v[1] * t + u[1] * s) * 10 + BASE), z = floor((a[2] + v[2] * t + u[2] * s) * 10 + MEDIO);
                if (x >= 0 && z >= 0 && y >= 0 && x < LADO && z < LADO && y < PISOS) vox[x + z * LADO + y * CAPA] = 1;
            }
        }
    }
    function vertice(p: V3, q: V3, m: Material) {
        if (n === cabida) crecer();
        P[n * 3] = p[0]; P[n * 3 + 1] = p[1]; P[n * 3 + 2] = p[2];
        for (let i = 0; i < 3; i++) N[n * 4 + i] = Math.round(q[i] * 127);
        D[n * 4] = m.dia >> 16; D[n * 4 + 1] = (m.dia >> 8) & 255; D[n * 4 + 2] = m.dia & 255; D[n * 4 + 3] = m.eDia * 255;
        L[n * 4] = m.luna >> 16; L[n * 4 + 1] = (m.luna >> 8) & 255; L[n * 4 + 2] = m.luna & 255; L[n * 4 + 3] = m.eLuna * 255;
        M[n * 4] = m.tipo; M[n * 4 + 1] = 255; M[n * 4 + 2] = 255; M[n * 4 + 3] = actual;
        n++;
    }
    /** Un polígono convexo. Sin `normal`, se orienta hacia la cámara: sirve para lonas, papeles y techos. */
    function cara(p: V3[], c: Pintura, normal?: V3) {
        const q = p.map(pos), m = mat(c);
        let s = normal ? dir(normal) : unidad(cruz(resta(q[1], q[0]), resta(q[2], q[0])));
        if (!normal && punto(s, MIRADA) < 0) s = por(s, -1);
        const de = n; let area = 0;
        for (let i = 2; i < q.length; i++) {
            if (enVoxeles) cubrir(q[0], q[i - 1], q[i]);
            if (normal && s[1] < -0.999) continue; // la base nunca se ve
            vertice(q[0], s, m); vertice(q[i - 1], s, m); vertice(q[i], s, m);
            area += hypot(...cruz(resta(q[i - 1], q[0]), resta(q[i], q[0]))) / 2;
        }
        if (area > 0.002 && !rotulando) lisas.push({ de, a: n, s, p: q, d: punto(q[0], s) });
    }
    /** Caja centrada en (x, y, z), de w × h × l, con bisel b. */
    function caja(x: number, y: number, z: number, w: number, h: number, l: number, c: Pintura, b = 0) {
        const a = [x, y, z], r = [w / 2, h / 2, l / 2];
        b = b < 0.012 ? 0 : min(b, ...r) * 0.999;
        const vert = (v: number[], i: number): V3 => a.map((o, k) => o + v[k] * (r[k] - (i === k ? 0 : b))) as unknown as V3;
        for (let i = 0; i < 3; i++) for (const u of [-1, 1]) {
            const j = (i + 1) % 3, k = (i + 2) % 3, eje = [0, 0, 0]; eje[i] = u;
            const v = (f: number, g: number) => { const p = eje.slice(); p[j] = f; p[k] = g; return p; };
            cara([v(-1, -1), v(1, -1), v(1, 1), v(-1, 1)].map((p) => vert(p, i)), c, eje as unknown as V3);
            if (!b) continue;
            for (const f of [-1, 1]) {
                const p = v(f, -1), q = v(f, 1);
                cara([vert(p, i), vert(q, i), vert(q, j), vert(p, j)], c, unidad(v(f, 0) as unknown as V3));
                if (i === 0) for (const t of [p, q]) cara([0, 1, 2].map((e) => vert(t, e)), c, unidad(t as unknown as V3));
            }
        }
    }
    /** Tubo o cono truncado entre dos puntos. tapas: true ambas, 2 solo la final, false ninguna. */
    function tubo(a: V3, b: V3, r: number, c: Pintura, lados = 8, r2 = r, tapas: boolean | 2 = true, ang = 0) {
        const s = unidad(resta(b, a)), i = unidad(cruz(s, abs(s[2]) > 0.9 ? Y : Z)), j = cruz(s, i);
        const anillo = Array.from({ length: lados }, (_, k) => { const t = ang + (T * k) / lados; return suma(por(i, cos(t)), j, sin(t)); });
        const p = anillo.map((u) => suma(a, u, r)), q = anillo.map((u) => suma(b, u, r2));
        for (let k = 0; k < lados; k++) {
            const l = (k + 1) % lados, nn = r2 < 1e-6 ? cruz(resta(p[l], p[k]), resta(b, p[k])) : cruz(resta(p[l], p[k]), resta(q[k], p[k]));
            cara(r2 < 1e-6 ? [p[k], p[l], b] : [p[k], p[l], q[l], q[k]], c, unidad(nn));
        }
        if (tapas) { if (tapas !== 2 && r > 1e-6) cara(p, c, por(s, -1)); if (r2 > 1e-6) cara(q, c, s); }
    }
    /** Cilindro vertical centrado en (x, y, z). */
    const cil = (x: number, y: number, z: number, r: number, h: number, c: Pintura, lados = 10, r2 = r) => tubo([x, y - h / 2, z], [x, y + h / 2, z], r, c, lados, r2);
    /** Listón de w (ancho) × h (alto) entre dos puntos. */
    function viga(a: V3, b: V3, w: number, h: number, c: Pintura) {
        const i = unidad(resta(b, a)), k = unidad(cruz(i, abs(i[1]) > 0.99 ? Z : Y));
        local(mezcla(a, b, 0.5), i, cruz(k, i), k, () => caja(0, 0, 0, hypot(...resta(b, a)), h, w, c));
    }
    /** Esfera facetada (radios w, h, l). Con `ruido`, una copa de árbol o una piedra. */
    function bola(x: number, y: number, z: number, w: number, h: number, l: number, c: Pintura, lados = 7, m = 4, ruido = 0) {
        let prev: V3[] = [];
        for (let j = 0; j <= m; j++) {
            const a = PI * (j / m - 0.5);
            const fila = Array.from({ length: lados }, (_, i): V3 => { const t = (T * (i + j * 0.45)) / lados, d = 1 + (azar() - 0.5) * ruido; return [x + w * cos(t) * cos(a) * d, y + h * sin(a) * d, z + l * sin(t) * cos(a) * d]; });
            if (j === 0 || j === m) fila.fill([x, y + (j === 0 ? -h : h), z]);
            if (j) for (let i = 0; i < lados; i++) {
                const k = (i + 1) % lados, tri = (a1: V3, b1: V3, d1: V3) => cara([a1, b1, d1], c, unidad(cruz(resta(b1, a1), resta(d1, a1))));
                if (j > 1) tri(prev[i], fila[i], prev[k]);
                if (j < m) tri(fila[i], fila[k], prev[k]);
            }
            prev = fila;
        }
    }
    /** Rectángulo plano que mira a +Z del marco local. */
    const paño = (x: number, y: number, z: number, w: number, h: number, c: Pintura) =>
        cara([[x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z], [x - w / 2, y + h / 2, z]], c, Z);
    /** Polígono horizontal a la altura y. */
    const plano = (p: [number, number][], y: number, c: Pintura) => cara(p.map(([x, z]): V3 => [x, y, z]), c, Y);
    /** Paredes verticales de un contorno cerrado, entre las alturas y0 e y1. */
    function borde(p: [number, number][], y0: number, y1: number, c: Pintura) {
        for (let i = 0; i < p.length; i++) {
            const [a, b] = [p[i], p[(i + 1) % p.length]];
            const nn = unidad([b[1] - a[1], 0, a[0] - b[0]]), f = p.reduce((s, q) => s + (q[0] - a[0]) * nn[0] + (q[1] - a[1]) * nn[2], 0) > 0 ? -1 : 1;
            cara([[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]], c, por(nn, f));
        }
    }
    /** La base de la maqueta: un tablero con doble canto y una línea de cobre, igual al de la esquina. y es la altura del piso. */
    function tablero(p: [number, number][], y: number, arriba: Pintura, canto: Pintura = 0x918f8e) {
        plano(p, y, arriba);
        const v = enVoxeles; enVoxeles = false;
        borde(p, y - 0.07, y, canto); borde(p, y - 0.38, y - 0.07, 0x344053); borde(p, y - 0.48, y - 0.38, 0xc28d54); borde(p, y - 0.69, y - 0.48, 0x283345);
        enVoxeles = v;
        const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]);
        decal(sombras, pos([(min(...xs) + max(...xs)) / 2, y - 0.75, (min(...zs) + max(...zs)) / 2]), (max(...xs) - min(...xs)) * 0.62, (max(...zs) - min(...zs)) * 0.62, 0x100f23, 0.5, 4);
    }
    /** Rótulo a pincel, centrado en (x, y) y ajustado a w × h, que mira a +Z del marco local. */
    function rotulo(texto: string, x: number, y: number, z: number, w: number, h: number, c: Pintura) {
        const letras = [...texto.normalize("NFC")].filter((l) => l === " " || LETRAS[l.normalize("NFD")[0]]);
        const largo = letras.reduce((v, l) => v + anchoLetra(l), 0) || 1, sy = h / 8, sx = min(w / largo, sy * 1.27);
        let ox = x - (sx * largo) / 2;
        const v0 = enVoxeles; enVoxeles = false; rotulando = true;
        for (const l of letras) {
            const a = anchoLetra(l); ox += (a * sx) / 2;
            if (l === " ") { ox += (a * sx) / 2; continue; }
            const [baseL, acento] = l.normalize("NFD"), i = baseL === "i" || baseL === "I";
            const extra = !acento ? "" : acento === "\u0303" ? " 0110214051" : acento === "\u0308" ? " 1010 4040" : i ? " 0120" : " 1140";
            const may = extra && baseL === baseL.toUpperCase();
            for (const trazo of ((baseL === "i" && extra ? "1318" : LETRAS[baseL]) + extra).split(" ")) {
                let k = 0;
                const p = (): V3 => { const u = +trazo[k++], b = +trazo[k++], v = 4 - (may ? (extra.includes(trazo) ? b - 0.75 : 1.45 + 0.82 * b) : b); return [ox + (u - (a - 2.55) / 2 + v * 0.115) * sx, y + v * sy, z]; };
                const puntos: V3[] = [p()];
                while (k < trazo.length) {
                    if (trazo[k] !== "q") { puntos.push(p()); continue; }
                    k++;
                    const s = puntos.at(-1)!, b = p(), d = p(), m = texto.length > 12 ? 3 : 4;
                    for (let j = 1; j <= m; j++) { const t = j / m; puntos.push(mezcla(mezcla(s, b, t), mezcla(b, d, t), t)); }
                }
                let previo: V3[] | undefined;
                for (let j = 1; j < puntos.length; j++) {
                    const s = puntos[j - 1], b = puntos[j], v = resta(b, s), q = punto(v, v) > 0 ? unidad(v) : X;
                    const r = por(q, min(sy, sx) * (0.69 + 0.15 * abs(q[1]))), d: V3 = [r[1], -r[0], 0];
                    const fin = j === puntos.length - 1 ? suma(b, r, 0.73) : b, ini = j === 1 ? resta(s, por(r, 0.73)) : s;
                    const par = [resta(fin, d), suma(fin, d)], antes = previo ?? [resta(ini, d), suma(ini, d)];
                    cara([antes[0], antes[1], par[1], par[0]], c, Z);
                    previo = par;
                }
            }
            ox += (a * sx) / 2;
        }
        enVoxeles = v0; rotulando = false;
    }

    // --- Sombras de contacto y resplandores ---
    function decal(lista: number[], p: V3, w: number, l: number, c: number, fuerza: number, tipo: number, soloNoche = 0, ejes = true) {
        const i = ejes ? por(ex, w) : CERO, j = ejes ? por(ez, l) : CERO, rgb = [(c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];
        for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) lista.push(...suma(suma(p, i, u), j, v), u, v, tipo, ...rgb, fuerza, soloNoche, w);
    }
    /** Sombra de contacto en el suelo, bajo un objeto. tipo 0 redonda, 1 rectangular. */
    const sombra = (x: number, z: number, w: number, l: number, a = 0.55, y = 0.008, tipo: 0 | 1 = 0) => decal(sombras, pos([x, y, z]), w, l, 0x100f23, a, tipo);
    /** Resplandor que siempre mira a la cámara. */
    const brillo = (x: number, y: number, z: number, r: number, c: number, fuerza: number, soloNoche = true) => decal(luces, pos([x, y, z]), r, r, c, fuerza, 2, +soloNoche, false);
    /** Mancha de luz en el suelo. */
    const charco = (x: number, z: number, w: number, l: number, c: number, fuerza: number, y = 0.014, soloNoche = true) => decal(luces, pos([x, y, z]), w, l, c, fuerza, 3, +soloNoche);
    /** Luz puntual (máximo 8 por maqueta): tiñe lo que tiene a menos de `radio` metros. */
    function lampara(x: number, y: number, z: number, radio: number, c: number = C.miel, fuerza = 0.8, dia = 0.25) {
        if (lamparas.length < 8) lamparas.push({ p: pos([x, y, z]), radio, color: [(c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255], fuerza, dia });
    }

    /**
     * Lo que se modele dentro de `fn` queda como una pieza que se puede tocar o mover por sí sola (máximo 40 por maqueta).
     * Los centros y ejes de `mueve` van en coordenadas de la maqueta; para pasar un punto del marco local, usa k.pos([x, y, z]).
     */
    function pieza(id: string, fn: () => void, op: OpcionesPieza = {}) {
        if (actual) throw new Error(`La pieza «${id}» está dentro de otra`);
        let p = piezas.find((x) => x.id === id);
        if (!p) { if (piezas.length >= 40) throw new Error("Una maqueta admite 40 piezas"); piezas.push(p = { id, indice: piezas.length + 1, centro: CERO, ...op }); }
        else Object.assign(p, op);
        const a = n; actual = p.indice; fn(); actual = 0;
        if (n > a && p.centro === CERO) {
            const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
            for (let i = a; i < n; i++) for (let j = 0; j < 3; j++) { lo[j] = min(lo[j], P[i * 3 + j]); hi[j] = max(hi[j], P[i * 3 + j]); }
            p.centro = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
        }
    }
    /** Lo que se modele dentro no proyecta sombra ni oscurece lo que tiene cerca (cables, letras, luces). */
    function sinSombra(fn: () => void) { const v = enVoxeles; enVoxeles = false; fn(); enVoxeles = v; }

    // --- Cosas del barrio que se repiten ---
    /** Cable con flecha `f` (metros que cae al medio). Devuelve la posición en t ∈ [0, 1]. */
    function cable(a: V3, b: V3, f: number, r = 0.02, c: Pintura = turno(emite(0x435467, 0.06), emite(0x435467, 0.5)), tramos = 14) {
        const p = (t: number): V3 => suma(mezcla(a, b, t), Y, -4 * f * t * (1 - t));
        sinSombra(() => { for (let i = 0; i < tramos; i++) tubo(p(i / tramos), p((i + 1) / tramos), r, c, 3, r, false); });
        return p;
    }
    /** Guirnalda de luces o banderines entre dos puntos. */
    function guirnalda(a: V3, b: V3, f: number, cada = 0.42, colores: number[] = [C.miel], tipo: "luces" | "banderines" = "luces") {
        const p = cable(a, b, f, 0.014), m = max(2, Math.round(hypot(...resta(b, a)) / cada));
        sinSombra(() => {
            for (let i = 1; i < m; i++) {
                const q = p(i / m), c = colores[i % colores.length];
                if (tipo === "luces") { bola(q[0], q[1] - 0.09, q[2], 0.062, 0.085, 0.062, foco(c, 0.55), 5, 3); brillo(q[0], q[1] - 0.09, q[2], 0.42, c, 0.32); }
                else { const r = p(min(1, (i + 0.72) / m)), d = suma(mezcla(q, r, 0.5), Y, -0.34); cara([q, r, d], papel(c)); }
            }
        });
    }
    function arbol(x: number, z: number, h: number, r: number, tonos: number[] = [C.hoja, C.hojaClara, 0x3d7a4c]) {
        sombra(x, z, r * 1.25, r * 1.15, 0.6);
        tubo([x, 0, z], [x + 0.08, h * 0.62, z], 0.17, C.tronco, 7, 0.1);
        for (const [dx, dy, dz, k] of [[0, 0, 0, 1], [0.55, -0.32, 0.3, 0.68], [-0.5, -0.2, 0.36, 0.72], [0.1, 0.42, -0.24, 0.7]] as const)
            bola(x + dx * r, h + dy * r, z + dz * r, r * k, r * k * 0.86, r * k, tonos[floor(azar() * tonos.length)], 8, 5, 0.3);
    }
    /** Poste de alumbrado público con su luz. alto en metros; `hacia` en radianes. */
    function farola(x: number, z: number, h = 3.4, hacia = 0, c: number = C.menta) {
        girar(x, 0, z, hacia, () => {
            const poste = 0x1d3740;
            sombra(0, 0, 0.5, 0.46, 0.8);
            cil(0, 0.07, 0, 0.2, 0.14, poste); cil(0, 0.33, 0, 0.15, 0.42, poste, 8, 0.11); cil(0, 0.54, 0, 0.13, 0.07, C.cobre); cil(0, h / 2 + 0.2, 0, 0.075, h - 0.4, poste, 8, 0.058);
            tubo([0, h, 0], [0, h + 0.22, 0], 0.09, C.cobre, 8);
            tubo([0, h + 0.1, 0], [0.62, h + 0.32, 0], 0.045, poste, 6);
            cil(0.62, h + 0.26, 0, 0.34, 0.15, poste, 12, 0.12);
            bola(0.62, h + 0.04, 0, 0.26, 0.28, 0.26, foco(c, 0.7), 10, 6);
            brillo(0.62, h + 0.04, 0, 1.5, c, 0.34); charco(0.62, 0, 1.9, 1.9, c, 0.36);
            lampara(0.62, h - 0.1, 0, 2.6, c, 0.75, 0);
        });
    }
    /**
     * Una persona de maqueta, de pie en (x, z), que mira hacia `a` radianes. Mide 1,6 m; `escala` la achica (niños: 0,72).
     * brazos: ángulo de cada brazo desde colgando (0) hasta arriba (π).
     */
    function persona(x: number, z: number, a = 0, { ropa = C.teja as number, pantalon = C.tinta as number, piel = 0xd9a07a, pelo = 0x3a2a22, brazos = [0.12, 0.12] as [number, number] | null, escala = 1, sentada = false, y = 0 } = {}) {
        girar(x, y, z, a, () => {
            const s = escala;
            if (y < 0.05) sombra(0, 0, 0.36 * s, 0.32 * s, 0.7);
            const cadera = sentada ? 0.46 : 0.74;
            for (const l of [-1, 1]) {
                if (sentada) { tubo([l * 0.1 * s, cadera * s, 0], [l * 0.11 * s, cadera * s, 0.36 * s], 0.075 * s, pantalon, 6); tubo([l * 0.11 * s, cadera * s, 0.36 * s], [l * 0.11 * s, 0.06 * s, 0.38 * s], 0.065 * s, pantalon, 6); caja(l * 0.11 * s, 0.045 * s, 0.44 * s, 0.13 * s, 0.09 * s, 0.24 * s, C.negro, 0.03 * s); }
                else { tubo([l * 0.1 * s, cadera * s, 0], [l * 0.11 * s, 0.08 * s, 0], 0.082 * s, pantalon, 6, 0.066 * s); caja(l * 0.11 * s, 0.045 * s, 0.04 * s, 0.13 * s, 0.09 * s, 0.26 * s, C.negro, 0.03 * s); }
                if (!brazos) continue; // se modelan aparte, para moverlos
                const b = brazos[l < 0 ? 0 : 1], h = (cadera + 0.5) * s, m: V3 = [l * (0.2 + 0.3 * sin(b)) * s, h - 0.36 * cos(b) * s, 0.1 * s];
                tubo([l * 0.19 * s, h, 0], m, 0.058 * s, ropa, 6, 0.046 * s); bola(m[0], m[1], m[2], 0.058 * s, 0.058 * s, 0.058 * s, piel, 6, 4);
            }
            tubo([0, (cadera - 0.05) * s, 0], [0, (cadera + 0.56) * s, 0], 0.18 * s, ropa, 8, 0.15 * s);
            cil(0, (cadera + 0.61) * s, 0, 0.055 * s, 0.1 * s, piel, 6);
            bola(0, (cadera + 0.78) * s, 0, 0.135 * s, 0.155 * s, 0.14 * s, piel, 9, 6);
            bola(0, (cadera + 0.835) * s, -0.025 * s, 0.148 * s, 0.13 * s, 0.15 * s, pelo, 8, 4);
        });
    }

    /**
     * Dos caras que se pisan en el mismo plano se pelean por cada píxel: al girar la maqueta salen rayas que parpadean. Aquí la
     * que se modeló después queda 2,5 mm por delante, que no se nota y basta para que siempre gane la misma.
     */
    function separar() {
        const planos = new Map<number, { d: number; q: number[][]; caja: number[] }[]>();
        /** ¿Se pisan dos polígonos convexos en más de 4 mm? Busca un eje que los separe. */
        const sePisan = (a: number[][], b: number[][]) => {
            for (const v of [a, b]) for (let i = 0; i < v.length; i++) {
                const p = v[i], q = v[(i + 1) % v.length], x = q[1] - p[1], y = p[0] - q[0], l = hypot(x, y);
                if (l < 1e-6) continue;
                let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
                for (const r of a) { const t = (r[0] * x + r[1] * y) / l; a0 = min(a0, t); a1 = max(a1, t); }
                for (const r of b) { const t = (r[0] * x + r[1] * y) / l; b0 = min(b0, t); b1 = max(b1, t); }
                if (min(a1, b1) - max(a0, b0) < 0.004) return false;
            }
            return true;
        };
        for (const c of lisas) {
            const e = abs(c.s[0]) > 0.6 ? 0 : abs(c.s[1]) > 0.6 ? 1 : 2, q = c.p.map((p) => [p[(e + 1) % 3], p[(e + 2) % 3]]);
            const caja = [min(...q.map((p) => p[0])), min(...q.map((p) => p[1])), max(...q.map((p) => p[0])), max(...q.map((p) => p[1]))];
            const giro = c.s.reduce((v, x) => v * 129 + Math.round(x * 64) + 64, 0) * 8192, piso = floor(c.d * 100) + 4096, cerca: number[] = [];
            for (const k of [piso - 1, piso, piso + 1]) for (const o of planos.get(giro + k) ?? [])
                if (abs(o.d - c.d) < 0.01 && caja[0] < o.caja[2] && o.caja[0] < caja[2] && caja[1] < o.caja[3] && o.caja[1] < caja[3] && sePisan(q, o.q)) cerca.push(o.d);
            let d = c.d;
            for (const o of cerca.sort((x, y) => x - y)) if (abs(o - d) < 0.0018) d = o + 0.0025;
            if (d !== c.d) for (let i = c.de; i < c.a; i++) for (let j = 0; j < 3; j++) P[i * 3 + j] += c.s[j] * (d - c.d);
            const k = giro + piso; if (!planos.has(k)) planos.set(k, []); planos.get(k)!.push({ d, q, caja });
        }
    }
    /** Oclusión y sol directo, filtrados de la ocupación en tres escalas. */
    function hornear(): Uint8Array {
        const niveles: (Uint8Array | Float32Array)[] = [vox];
        for (let s = LADO; s > (modesto ? 48 : 24); s /= 2) {
            const src = niveles.at(-1)!, dst = new Float32Array(src.length / 8);
            let k = 0;
            for (let y = 0; y < src.length; y += 2 * s * s) for (let z = 0; z < s * s; z += 2 * s) for (let x = 0; x < s; x += 2) {
                const a = y + z + x, b = a + s * s;
                dst[k++] = min(1, 0.19 * (src[a] + src[a + 1] + src[a + s] + src[a + s + 1] + src[b] + src[b + 1] + src[b + s] + src[b + s + 1]));
            }
            niveles.push(dst);
        }
        const campo = (x: number, y: number, z: number, l: number) => {
            const w = LADO >> l, r = 1 / (1 << l), v = niveles[l];
            x = x * r - 0.5; y = y * r - 0.5; z = z * r - 0.5;
            const i = floor(x), j = floor(y), k = floor(z);
            if (i < 0 || k < 0 || j < 0 || i >= w - 1 || k >= w - 1 || j >= (PISOS >> l) - 1) return 0;
            const a = i + k * w + j * w * w, b = a + w * w;
            x -= i; y -= j; z -= k;
            return (1 - y) * ((1 - z) * ((1 - x) * v[a] + x * v[a + 1]) + z * ((1 - x) * v[a + w] + x * v[a + w + 1])) + y * ((1 - z) * ((1 - x) * v[b] + x * v[b + 1]) + z * ((1 - x) * v[b + w] + x * v[b + w + 1]));
        };
        for (let i = 0; i < n; i++) {
            const x = P[i * 3] * 10 + MEDIO, y = P[i * 3 + 1] * 10 + BASE, z = P[i * 3 + 2] * 10 + MEDIO, a = N[i * 4] / 127, b = N[i * 4 + 1] / 127, c = N[i * 4 + 2] / 127;
            if (i % 3 && P[i * 3] === P[i * 3 - 9] && P[i * 3 + 1] === P[i * 3 - 8] && P[i * 3 + 2] === P[i * 3 - 7] && i >= 3 && N[i * 4] === N[i * 4 - 12] && N[i * 4 + 1] === N[i * 4 - 11]) { M[i * 4 + 1] = M[i * 4 - 11]; M[i * 4 + 2] = M[i * 4 - 10]; continue; }
            let ao = 0;
            for (let l = 1; l < (modesto ? 3 : 4); l++) { const d = (1 << l) * 0.91; ao += campo(x + a * d, y + b * d, z + c * d, l) * (modesto ? 0.368 : 0.28); }
            M[i * 4 + 1] = max(0.42, 1 - ao) * 255;
            const tipo = M[i * 4];
            if (tipo === TIPO.asfalto || tipo === TIPO.vereda || tipo === TIPO.pasto || a * SOL[0] + b * SOL[1] + c * SOL[2] < -0.06) continue;
            let luz = 1;
            for (let t = 1.5; t < 74 && luz > 0.04; t = modesto ? t * 1.39 + 2.4 : t * 1.17 + 1.5) luz *= 1 - min(1, campo(x + a * 1.24 + t * SOL[0], y + b * 1.24 + t * SOL[1], z + c * 1.24 + t * SOL[2], t < 12 ? 1 : 2) * 1.45);
            M[i * 4 + 2] = luz * 255;
        }
        const huella = new Uint8Array(CAPA);
        for (let y = BASE + 1; y < PISOS; y++) {
            const dx = Math.round(((BASE - y) * SOL[0]) / SOL[1]), dz = Math.round(((BASE - y) * SOL[2]) / SOL[1]);
            for (let z = max(0, -dz); z < min(LADO, LADO - dz); z++) for (let x = max(0, -dx); x < min(LADO, LADO - dx); x++) if (vox[y * CAPA + z * LADO + x]) huella[(z + dz) * LADO + x + dx] = 255;
        }
        return huella;
    }
    /** Cierra la maqueta: hornea la luz y entrega los vértices. */
    let reposo: readonly [number, number] = [0, 0];
    /** Para las maquetas que se entienden por dentro: las deja mirando a quien llega. */
    const mirar = (giro: number, altura: number) => { reposo = [giro, altura]; };
    function terminar(): Malla {
        separar();
        const huella = hornear();
        return { n, posiciones: P.slice(0, n * 3), normales: N.slice(0, n * 4), dia: D.slice(0, n * 4), luna: L.slice(0, n * 4), datos: M.slice(0, n * 4), sombras: new Float32Array(sombras), luces: new Float32Array(luces), piezas, lamparas, reposo, huella };
    }

    return {
        temporada, azar, pos, dir, local, girar, cara, caja, tubo, cil, viga, bola, paño, plano, borde, tablero, rotulo, sombra, brillo, charco, lampara, pieza, sinSombra,
        cable, guirnalda, arbol, farola, persona, mirar, terminar,
        /** Triángulos modelados hasta ahora. */
        triangulos: () => n / 3,
    };
}
