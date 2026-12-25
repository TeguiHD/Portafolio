/**
 * Las cuentas de «Colorea» alrededor del modelo (Zhang y otros, SIGGRAPH 2017, en public/ia/colorea.worker.js): la foto se
 * pasa a Lab, el modelo recibe solo la luz (L) y propone el color (a, b) a 192 puntos por el lado corto; los trazos de quien
 * la usa le llegan como pistas. Al final el color se agranda a la medida original y se junta con la luz de la foto, así no se
 * pierde detalle. Sin DOM: lo usan el componente y sus pruebas.
 */
export type Color = readonly [number, number, number];
/** Un trazo del pincel: puntos de 0 a 1 sobre la foto. */
export interface Trazo { color: Color; puntos: [number, number][] }

const BLANCO = [0.95047, 1, 1.08883] as const;
const lineal = (c: number) => (c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92);
const gamma = (c: number) => { c = Math.min(1, Math.max(0, c)); return c > 0.0031308 ? 1.055 * c ** (1 / 2.4) - 0.055 : 12.92 * c; };
const fLab = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);

/** sRGB (0 a 255) a Lab (D65). */
export function aLab(r: number, g: number, b: number): [number, number, number] {
    const R = lineal(r / 255), G = lineal(g / 255), B = lineal(b / 255);
    const x = (0.412453 * R + 0.35758 * G + 0.180423 * B) / BLANCO[0], y = 0.212671 * R + 0.71516 * G + 0.072169 * B, z = (0.019334 * R + 0.119193 * G + 0.950227 * B) / BLANCO[2];
    const fx = fLab(x), fy = fLab(y), fz = fLab(z);
    return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}
/** Lab a sRGB (0 a 255, redondeado y acotado). */
export function aRgb(L: number, a: number, b: number): [number, number, number] {
    const fy = (L + 16) / 116, f = [fy + a / 500, fy, fy - b / 200].map((v) => (v > 0.2068966 ? v ** 3 : (v - 16 / 116) / 7.787));
    const x = f[0] * BLANCO[0], y = f[1], z = f[2] * BLANCO[2];
    const R = 3.240479 * x - 1.53715 * y - 0.498535 * z, G = -0.969256 * x + 1.875992 * y + 0.041556 * z, B = 0.055648 * x - 0.204043 * y + 1.057311 * z;
    return [R, G, B].map((c) => Math.round(gamma(c) * 255)) as [number, number, number];
}
/** La luz de un punto como la calcula una conversión a gris corriente (ITU-R 601). */
export const gris = (r: number, g: number, b: number) => (r * 299 + g * 587 + b * 114) / 1000;

/**
 * Lado corto en 192 y los dos múltiplos de 8 (lo pide la red); el largo no pasa de 768. La red se entrenó a 256, pero a 192 el
 * color casi no cambia (el color varía lento; el detalle lo pone la luz original) y en un solo hilo tarda la mitad: unos 4 s.
 */
export function medidaModelo(w: number, h: number): { w: number; h: number } {
    let k = 192 / Math.min(w, h);
    if (Math.max(w, h) * k > 768) k = 768 / Math.max(w, h);
    return { w: Math.max(8, Math.round((w * k) / 8) * 8), h: Math.max(8, Math.round((h * k) / 8) * 8) };
}

/** Grosor del pincel, en puntos del modelo (a cada lado del trazo). */
const RADIO = 2;

/**
 * Las tres entradas del modelo: la luz (L, de 0 a 100), las pistas de color (a y b, uno detrás del otro) y la máscara (1 donde
 * hay pista). `grises` es la foto en gris (0 a 255) ya llevada a w × h.
 */
export function entradas(grises: Uint8ClampedArray, w: number, h: number, trazos: readonly Trazo[]) {
    const n = w * h, l = new Float32Array(n), ab = new Float32Array(2 * n), mask = new Float32Array(n), tablaL = new Float32Array(256);
    for (let v = 0; v < 256; v++) tablaL[v] = aLab(v, v, v)[0];
    for (let i = 0; i < n; i++) l[i] = tablaL[grises[i]];
    const pinta = (cx: number, cy: number, a: number, b: number) => {
        for (let y = Math.max(0, Math.round(cy) - RADIO); y <= Math.min(h - 1, Math.round(cy) + RADIO); y++)
            for (let x = Math.max(0, Math.round(cx) - RADIO); x <= Math.min(w - 1, Math.round(cx) + RADIO); x++) { const i = y * w + x; ab[i] = a; ab[n + i] = b; mask[i] = 1; }
    };
    for (const t of trazos) {
        const [, a, b] = aLab(...t.color), p = t.puntos.map(([x, y]) => [x * (w - 1), y * (h - 1)]);
        if (p.length === 1) pinta(p[0][0], p[0][1], a, b);
        for (let k = 1; k < p.length; k++) {
            const [x0, y0] = p[k - 1], [x1, y1] = p[k], pasos = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
            for (let s = 0; s <= pasos; s++) pinta(x0 + ((x1 - x0) * s) / pasos, y0 + ((y1 - y0) * s) / pasos, a, b);
        }
    }
    return { l, ab, mask };
}

/** La foto en color: la luz de `orig` (W × H, RGBA) con el color del modelo (`ab`, w × h) agrandado con interpolación bilineal. */
export function componer(orig: Uint8ClampedArray, W: number, H: number, ab: Float32Array, w: number, h: number): Uint8ClampedArray {
    const sale = new Uint8ClampedArray(W * H * 4), n = w * h, tablaL = new Float32Array(256);
    for (let v = 0; v < 256; v++) tablaL[v] = aLab(v, v, v)[0];
    for (let Y = 0; Y < H; Y++) {
        const fy = Math.min(h - 1, Math.max(0, ((Y + 0.5) * h) / H - 0.5)), y0 = Math.floor(fy), y1 = Math.min(h - 1, y0 + 1), ty = fy - y0;
        for (let X = 0; X < W; X++) {
            const fx = Math.min(w - 1, Math.max(0, ((X + 0.5) * w) / W - 0.5)), x0 = Math.floor(fx), x1 = Math.min(w - 1, x0 + 1), tx = fx - x0;
            const mezcla = (o: number) => (ab[o + y0 * w + x0] * (1 - tx) + ab[o + y0 * w + x1] * tx) * (1 - ty) + (ab[o + y1 * w + x0] * (1 - tx) + ab[o + y1 * w + x1] * tx) * ty;
            const k = (Y * W + X) * 4, L = tablaL[Math.round(gris(orig[k], orig[k + 1], orig[k + 2]))], c = aRgb(L, mezcla(0), mezcla(n));
            sale[k] = c[0]; sale[k + 1] = c[1]; sale[k + 2] = c[2]; sale[k + 3] = 255;
        }
    }
    return sale;
}
