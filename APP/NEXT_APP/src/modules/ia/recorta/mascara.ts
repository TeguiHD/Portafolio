/**
 * «Recorta», la parte sin modelo: de las tres máscaras que propone SlimSAM al recorte con buen borde, y el fondo sin el objeto.
 * Una máscara viene en logits, en un cuadro chico (256 en el lado mayor): sobre 0 es del objeto.
 */
export interface Mascaras { ancho: number; alto: number; logits: Float32Array; notas: number[] }
/** Un toque en la máscara: x, y y si es del objeto (1) o no (0). */
export type Toque = readonly [number, number, 0 | 1] | readonly number[];
export interface Caja { x: number; y: number; ancho: number; alto: number }

const LEJOS = -10;
const tope = (v: number) => Math.max(0, Math.min(1, v));

function areas(m: Mascaras): number[] {
    const n = m.ancho * m.alto;
    return Array.from({ length: m.logits.length / n }, (_, c) => { let s = 0; for (let i = c * n; i < (c + 1) * n; i++) if (m.logits[i] > 0) s++; return s / n; });
}

/** Las propuestas que sirven, de menor a mayor: sin las vacías, y de dos casi iguales, la de mejor nota. */
export function tamanos(m: Mascaras): { cual: number; area: number }[] {
    const util = areas(m).map((area, cual) => ({ cual, area })).filter((x) => x.area > 0.0004).sort((a, b) => a.area - b.area), sale: typeof util = [];
    for (const x of util) {
        const previa = sale.at(-1);
        if (!previa || previa.area / x.area < 0.88) sale.push(x);
        else if (m.notas[x.cual] > m.notas[previa.cual]) sale[sale.length - 1] = x;
    }
    return sale;
}

/** La que se muestra primero: la de mejor nota, sin contar una que tome casi toda la foto. −1 si ninguna sirve. */
export function preferida(m: Mascaras): number {
    let mejor = -1, nota = -Infinity;
    for (const { cual, area } of tamanos(m)) { const v = Math.min(1, m.notas[cual]) - (area > 0.92 ? 0.5 : 0); if (v > nota) { nota = v; mejor = cual; } }
    return mejor;
}

/** Etiqueta los grupos de puntos vecinos (4 lados) que cumplen `es`. Devuelve la etiqueta de cada punto (desde 1) y el tamaño de cada una. */
function grupos(n: number, w: number, es: (i: number) => boolean) {
    const de = new Int32Array(n), cuantos = [0], borde = [false], pila: number[] = [];
    for (let s = 0; s < n; s++) {
        if (de[s] || !es(s)) continue;
        const id = cuantos.length; cuantos.push(0); borde.push(false); de[s] = id; pila.push(s);
        while (pila.length) {
            const i = pila.pop()!, x = i % w; cuantos[id]++;
            if (x === 0 || x === w - 1 || i < w || i >= n - w) borde[id] = true;
            for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && !de[j] && es(j)) { de[j] = id; pila.push(j); }
        }
    }
    return { de, cuantos, borde };
}

/**
 * Deja los pedazos que se tocaron (o el más grande, si ningún toque cayó en la máscara) y tapa los hoyitos de adentro. Un hoyo
 * de más del 1 % del objeto se respeta: es el asa de una taza o el hueco de un brazo.
 */
export function soloLoTocado(logits: Float32Array, w: number, h: number, toques: readonly Toque[]): Float32Array {
    const n = w * h, sale = logits.slice(), { de, cuantos } = grupos(n, w, (i) => logits[i] > 0);
    if (cuantos.length === 1) return sale;
    const quedan = new Set<number>();
    for (const [x, y, es] of toques) if (es) { const id = de[Math.min(h - 1, Math.max(0, Math.round(y))) * w + Math.min(w - 1, Math.max(0, Math.round(x)))]; if (id) quedan.add(id); }
    if (!quedan.size) quedan.add(cuantos.indexOf(Math.max(...cuantos)));
    let objeto = 0; for (const id of quedan) objeto += cuantos[id];
    for (let i = 0; i < n; i++) if (de[i] && !quedan.has(de[i])) sale[i] = LEJOS;
    const hoyos = grupos(n, w, (i) => sale[i] <= 0);
    for (let i = 0; i < n; i++) { const id = hoyos.de[i]; if (id && !hoyos.borde[id] && hoyos.cuantos[id] <= Math.max(2, objeto * 0.01)) sale[i] = 2; }
    return sale;
}

/** Lleva los logits a W × H (bilineal) y los pasa a opacidad, de 0 a 1. Con `zona`, solo ese rectángulo de la foto. */
export function agrandar(logits: Float32Array, w: number, h: number, W: number, H: number, zona: Caja = { x: 0, y: 0, ancho: W, alto: H }): Float32Array {
    const { ancho, alto } = zona, sale = new Float32Array(ancho * alto), ix = new Int32Array(ancho), fx = new Float32Array(ancho);
    for (let x = 0; x < ancho; x++) { const u = Math.max(0, Math.min(w - 1, ((zona.x + x + 0.5) * w) / W - 0.5)); ix[x] = Math.min(Math.max(0, w - 2), Math.floor(u)); fx[x] = u - ix[x]; }
    const der = w > 1 ? 1 : 0;
    for (let y = 0; y < alto; y++) {
        const v = Math.max(0, Math.min(h - 1, ((zona.y + y + 0.5) * h) / H - 0.5)), y0 = Math.min(Math.max(0, h - 2), Math.floor(v)), fy = v - y0, a = y0 * w, b = h > 1 ? a + w : a;
        for (let x = 0; x < ancho; x++) {
            const i = ix[x], f = fx[x], arriba = logits[a + i] * (1 - f) + logits[a + i + der] * f, abajo = logits[b + i] * (1 - f) + logits[b + i + der] * f;
            const t = tope((arriba * (1 - fy) + abajo * fy) / 3 + 0.5); sale[y * ancho + x] = t * t * (3 - 2 * t);
        }
    }
    return sale;
}

/** El recorte final: la opacidad de la zona donde está el objeto (con un margen), con el borde pegado al de la foto. */
export function recorteFino(logits: Float32Array, w: number, h: number, luz: Float32Array, W: number, H: number): { zona: Caja; alfa: Float32Array } | null {
    const visto = new Float32Array(w * h); for (let i = 0; i < visto.length; i++) visto[i] = logits[i] > 0 ? 1 : 0;
    const c = cajaDe(visto, w, h); if (!c) return null;
    const m = 24, x = Math.max(0, Math.floor((c.x * W) / w) - m), y = Math.max(0, Math.floor((c.y * H) / h) - m);
    const zona: Caja = { x, y, ancho: Math.min(W, Math.ceil(((c.x + c.ancho) * W) / w) + m) - x, alto: Math.min(H, Math.ceil(((c.y + c.alto) * H) / h) + m) - y };
    const suya = new Float32Array(zona.ancho * zona.alto); for (let f = 0; f < zona.alto; f++) suya.set(luz.subarray((zona.y + f) * W + zona.x, (zona.y + f) * W + zona.x + zona.ancho), f * zona.ancho);
    return { zona, alfa: afinar(agrandar(logits, w, h, W, H, zona), suya, zona.ancho, zona.alto) };
}

/** La opacidad con el borde corrido `r` píxeles hacia afuera: al rellenar el fondo no queda un halo del objeto. */
export function ensanchar(alfa: Float32Array, w: number, h: number, r: number): Float32Array {
    const m = promedio(alfa, w, h, r); for (let i = 0; i < m.length; i++) m[i] = m[i] > 0.03 ? 1 : 0; return m;
}

/** Promedio en una ventana de (2r + 1)², con sumas corridas: cuesta lo mismo con cualquier radio. */
function promedio(a: Float32Array, w: number, h: number, r: number): Float32Array {
    const m = new Float32Array(w * h), sale = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
        let s = 0; const f = y * w; for (let x = 0; x <= Math.min(r, w - 1); x++) s += a[f + x];
        for (let x = 0; x < w; x++) { const desde = Math.max(0, x - r), hasta = Math.min(w - 1, x + r); m[f + x] = s / (hasta - desde + 1); if (x + r + 1 < w) s += a[f + x + r + 1]; if (x - r >= 0) s -= a[f + x - r]; }
    }
    const s = new Float32Array(w); for (let y = 0; y <= Math.min(r, h - 1); y++) for (let x = 0; x < w; x++) s[x] += m[y * w + x];
    for (let y = 0; y < h; y++) {
        const k = 1 / (Math.min(h - 1, y + r) - Math.max(0, y - r) + 1), entra = (y + r + 1) * w, va = (y - r) * w;
        for (let x = 0; x < w; x++) { sale[y * w + x] = s[x] * k; if (y + r + 1 < h) s[x] += m[entra + x]; if (y - r >= 0) s[x] -= m[va + x]; }
    }
    return sale;
}

/**
 * Pega el borde de la máscara al de la foto (filtro guiado de He, Sun y Tang, con la luz de la foto como guía): la máscara
 * sale de un cuadro chico y su borde queda unos píxeles corrido.
 */
export function afinar(alfa: Float32Array, luz: Float32Array, w: number, h: number, r = 9, eps = 4e-4): Float32Array {
    const n = w * h, por = (a: Float32Array, b: Float32Array) => { const s = new Float32Array(n); for (let i = 0; i < n; i++) s[i] = a[i] * b[i]; return s; };
    const mL = promedio(luz, w, h, r), mA = promedio(alfa, w, h, r), mLA = promedio(por(luz, alfa), w, h, r), mLL = promedio(por(luz, luz), w, h, r), a = new Float32Array(n), b = new Float32Array(n);
    for (let i = 0; i < n; i++) { a[i] = (mLA[i] - mL[i] * mA[i]) / (mLL[i] - mL[i] * mL[i] + eps); b[i] = mA[i] - a[i] * mL[i]; }
    const pA = promedio(a, w, h, r), pB = promedio(b, w, h, r), sale = new Float32Array(n);
    // Más firme que lo que deja el filtro: sin esto el borde queda con un velo del fondo.
    for (let i = 0; i < n; i++) { const t = tope((pA[i] * luz[i] + pB[i] - 0.32) / 0.4); sale[i] = t * t * (3 - 2 * t); }
    return sale;
}

/** La luz de cada píxel, de 0 a 1. */
export function luzDe(rgba: Uint8ClampedArray): Float32Array {
    const l = new Float32Array(rgba.length / 4);
    for (let i = 0; i < l.length; i++) l[i] = (rgba[i * 4] * 0.299 + rgba[i * 4 + 1] * 0.587 + rgba[i * 4 + 2] * 0.114) / 255;
    return l;
}

/** El rectángulo que encierra lo que se ve. */
export function cajaDe(alfa: Float32Array, w: number, h: number): Caja | null {
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (alfa[y * w + x] > 0.05) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; }
    return x1 < 0 ? null : { x: x0, y: y0, ancho: x1 - x0 + 1, alto: y1 - y0 + 1 };
}

/**
 * Reparte colores hacia donde no se conocen (peso 0). Se achica a la mitad una y otra vez contando solo lo que se conoce, hasta que
 * no quedan huecos, y se devuelve agrandando cada nivel sobre lo que falta en el anterior. Cambia `c` en su lugar.
 */
export function difundir(c: Float32Array, peso: Float32Array, w: number, h: number): void {
    interface Nivel { w: number; h: number; c: Float32Array; p: Float32Array }
    const niveles: Nivel[] = [{ w, h, c, p: peso }];
    while (niveles.at(-1)!.w > 1 || niveles.at(-1)!.h > 1) {
        const a = niveles.at(-1)!, W = Math.max(1, Math.ceil(a.w / 2)), H = Math.max(1, Math.ceil(a.h / 2)), b: Nivel = { w: W, h: H, c: new Float32Array(W * H * 3), p: new Float32Array(W * H) };
        for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) { const i = y * a.w + x, j = (y >> 1) * W + (x >> 1), p = a.p[i]; if (!p) continue; b.p[j] += p; for (let k = 0; k < 3; k++) b.c[j * 3 + k] += a.c[i * 3 + k] * p; }
        for (let j = 0; j < W * H; j++) if (b.p[j]) { for (let k = 0; k < 3; k++) b.c[j * 3 + k] /= b.p[j]; b.p[j] = Math.min(1, b.p[j]); }
        niveles.push(b);
    }
    for (let n = niveles.length - 2; n >= 0; n--) {
        const a = niveles[n], b = niveles[n + 1];
        for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
            const i = y * a.w + x, p = a.p[i]; if (p >= 1) continue;
            const u = Math.max(0, Math.min(b.w - 1, (x + 0.5) / 2 - 0.5)), v = Math.max(0, Math.min(b.h - 1, (y + 0.5) / 2 - 0.5)), x0 = Math.floor(u), y0 = Math.floor(v), x1 = Math.min(b.w - 1, x0 + 1), y1 = Math.min(b.h - 1, y0 + 1), fx = u - x0, fy = v - y0;
            for (let k = 0; k < 3; k++) {
                const de = (b.c[(y0 * b.w + x0) * 3 + k] * (1 - fx) + b.c[(y0 * b.w + x1) * 3 + k] * fx) * (1 - fy) + (b.c[(y1 * b.w + x0) * 3 + k] * (1 - fx) + b.c[(y1 * b.w + x1) * 3 + k] * fx) * fy;
                a.c[i * 3 + k] = a.c[i * 3 + k] * p + de * (1 - p);
            }
            a.p[i] = 1;
        }
    }
}
