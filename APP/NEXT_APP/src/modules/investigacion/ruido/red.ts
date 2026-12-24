/**
 * Una red convolucional chica que lee dígitos de 28 × 28, escrita a mano: hacia adelante, y hacia atrás hasta los píxeles. Es la
 * misma para entrenar (scripts/estudio-ruido) y para la página: el ataque de /investigacion/ruido no es más que preguntarle a la
 * red qué píxel mover para que se equivoque.
 *
 *   28×28 → 8 filtros de 5×5 (cada 2) → 14×14×8 → 16 filtros de 5×5 (cada 2) → 7×7×16 → 64 → 10
 */
export const LADO = 28, PIXELES = LADO * LADO, CLASES = 10;
const K = 5, B = 2, F1 = 8, F2 = 16, L1 = 14, L2 = 7, N1 = L1 * L1 * F1, N2 = L2 * L2 * F2, H = 64;
/** Dónde parte cada grupo de pesos dentro del arreglo. */
const W1 = 0, S1 = W1 + K * K * F1, W2 = S1 + F1, S2 = W2 + K * K * F1 * F2, W3 = S2 + F2, S3 = W3 + N2 * H, W4 = S3 + H, S4 = W4 + H * CLASES;
export const PESOS = S4 + CLASES;
export const GRUPOS: [number, number][] = [[W1, S1], [S1, W2], [W2, S2], [S2, W3], [W3, S3], [S3, W4], [W4, S4], [S4, PESOS]];

export interface Memoria { a1: Float32Array; a2: Float32Array; a3: Float32Array; z: Float32Array; p: Float32Array; d1: Float32Array; d2: Float32Array; d3: Float32Array; dz: Float32Array; dx: Float32Array }
export const memoria = (): Memoria => ({ a1: new Float32Array(N1), a2: new Float32Array(N2), a3: new Float32Array(H), z: new Float32Array(CLASES), p: new Float32Array(CLASES), d1: new Float32Array(N1), d2: new Float32Array(N2), d3: new Float32Array(H), dz: new Float32Array(CLASES), dx: new Float32Array(PIXELES) });

/** Convolución de paso 2 con borde de ceros. La imagen va fila, columna, canal. */
function conv(e: Float32Array, le: number, ce: number, s: Float32Array, ls: number, cs: number, w: Float32Array, W: number, S: number) {
    for (let y = 0, o = 0; y < ls; y++) for (let x = 0; x < ls; x++) {
        const y0 = y * 2 - B, x0 = x * 2 - B, ka = Math.max(0, -y0), kb = Math.min(K, le - y0), ja = Math.max(0, -x0), jb = Math.min(K, le - x0);
        for (let f = 0; f < cs; f++, o++) {
            let v = w[S + f]!;
            for (let k = ka; k < kb; k++) { let i = ((y0 + k) * le + x0 + ja) * ce, q = W + ((f * K + k) * K + ja) * ce; const fin = i + (jb - ja) * ce; while (i < fin) v += e[i++]! * w[q++]!; }
            s[o] = v > 0 ? v : 0;
        }
    }
}
/** Lo mismo hacia atrás: reparte el error `ds` entre los pesos (si se pide) y la entrada. */
function vnoc(e: Float32Array, de: Float32Array, le: number, ce: number, s: Float32Array, ds: Float32Array, ls: number, cs: number, w: Float32Array, W: number, S: number, g: Float32Array | null) {
    de.fill(0);
    for (let y = 0, o = 0; y < ls; y++) for (let x = 0; x < ls; x++) {
        const y0 = y * 2 - B, x0 = x * 2 - B, ka = Math.max(0, -y0), kb = Math.min(K, le - y0), ja = Math.max(0, -x0), jb = Math.min(K, le - x0);
        for (let f = 0; f < cs; f++, o++) {
            const d = ds[o]!;
            if (d === 0 || s[o] === 0) continue;
            if (g) g[S + f]! += d;
            for (let k = ka; k < kb; k++) {
                let i = ((y0 + k) * le + x0 + ja) * ce, q = W + ((f * K + k) * K + ja) * ce; const fin = i + (jb - ja) * ce;
                if (g) while (i < fin) { g[q]! += d * e[i]!; de[i++]! += d * w[q++]!; } else while (i < fin) de[i++]! += d * w[q++]!;
            }
        }
    }
}

/** Lee la imagen (de 0 a 1) y deja en `m.p` qué tan probable es cada dígito. */
export function leer(w: Float32Array, x: Float32Array, m: Memoria): Float32Array {
    conv(x, LADO, 1, m.a1, L1, F1, w, W1, S1);
    conv(m.a1, L1, F1, m.a2, L2, F2, w, W2, S2);
    for (let h = 0, q = W3; h < H; h++) { let v = w[S3 + h]!; for (let i = 0; i < N2; i++) v += m.a2[i]! * w[q++]!; m.a3[h] = v > 0 ? v : 0; }
    let mayor = -Infinity;
    for (let c = 0, q = W4; c < CLASES; c++) { let v = w[S4 + c]!; for (let h = 0; h < H; h++) v += m.a3[h]! * w[q++]!; m.z[c] = v; if (v > mayor) mayor = v; }
    let suma = 0;
    for (let c = 0; c < CLASES; c++) suma += m.p[c] = Math.exp(m.z[c]! - mayor);
    for (let c = 0; c < CLASES; c++) m.p[c]! /= suma;
    return m.p;
}
/** Lleva hacia atrás lo que haya en `m.dz`, el empujón a cada dígito, hasta los pesos (en `g`, si se pide) y los píxeles (en `m.dx`). */
function atras(w: Float32Array, x: Float32Array, m: Memoria, g: Float32Array | null) {
    m.d3.fill(0); m.d2.fill(0);
    for (let c = 0; c < CLASES; c++) { const d = m.dz[c]!, q = W4 + c * H; if (d === 0) continue; if (g) g[S4 + c]! += d; for (let h = 0; h < H; h++) { m.d3[h]! += d * w[q + h]!; if (g) g[q + h]! += d * m.a3[h]!; } }
    for (let h = 0; h < H; h++) { const d = m.d3[h]!; if (m.a3[h] === 0 || d === 0) continue; const q = W3 + h * N2; if (g) { g[S3 + h]! += d; for (let i = 0; i < N2; i++) { m.d2[i]! += d * w[q + i]!; g[q + i]! += d * m.a2[i]!; } } else for (let i = 0; i < N2; i++) m.d2[i]! += d * w[q + i]!; }
    vnoc(m.a1, m.d1, L1, F1, m.a2, m.d2, L2, F2, w, W2, S2, g);
    vnoc(x, m.dx, LADO, 1, m.a1, m.d1, L1, F1, w, W1, S1, g);
}
/** Tras `leer`: suma en `g` cuánto sube el error respecto de `clase` al subir cada peso, y deja en `m.dx` lo mismo para cada píxel. Devuelve el error. */
export function corregir(w: Float32Array, x: Float32Array, clase: number, m: Memoria, g: Float32Array | null): number {
    for (let c = 0; c < CLASES; c++) m.dz[c] = m.p[c]! - (c === clase ? 1 : 0);
    atras(w, x, m, g);
    return -Math.log(Math.max(1e-12, m.p[clase]!));
}
export const mejor = (p: ArrayLike<number>): number => { let k = 0; for (let c = 1; c < p.length; c++) if (p[c]! > p[k]!) k = c; return k; };

/** Pesos al azar para partir (He): cada grupo según cuántas entradas junta. */
export function alAzar(azar: () => number): Float32Array {
    const w = new Float32Array(PESOS), normal = () => Math.sqrt(-2 * Math.log(1 - azar())) * Math.cos(2 * Math.PI * azar());
    for (const [i, entradas] of [[0, K * K], [2, K * K * F1], [4, N2], [6, H]] as const) { const [a, b] = GRUPOS[i]!, s = Math.sqrt(2 / entradas); for (let k = a; k < b; k++) w[k] = normal() * s; }
    return w;
}

/**
 * El ruido a medida (descenso proyectado, Madry y otros 2017): se pregunta en qué dirección mover cada píxel para que la red lea otra cosa, se
 * da un paso corto hacia allá y se recorta para que ningún píxel cambie más de `tope`. Con `meta` la lleva a leer ese dígito y no cualquiera.
 * `error` usa el error de entrenamiento como guía; sin él se empuja la diferencia entre los dos dígitos que compiten, que no se apaga cuando la red está muy segura.
 */
export function atacar(w: Float32Array, x: Float32Array, clase: number, tope: number, pasos: number, m: Memoria, o: { meta?: number | null; azar?: () => number; paso?: number; sale?: Float32Array; error?: boolean } = {}): Float32Array {
    const y = o.sale ?? new Float32Array(PIXELES), meta = o.meta ?? null, paso = o.paso ?? (2.5 * tope) / pasos;
    for (let i = 0; i < PIXELES; i++) y[i] = Math.min(1, Math.max(0, x[i]! + (o.azar ? (o.azar() * 2 - 1) * tope : 0)));
    for (let k = 0; k < pasos; k++) {
        leer(w, y, m);
        if (o.error) corregir(w, y, clase, m, null);
        else {
            const fijo = meta ?? clase; let rival = fijo ? 0 : 1; for (let c = 0; c < CLASES; c++) if (c !== fijo && m.z[c]! > m.z[rival]!) rival = c;
            m.dz.fill(0); m.dz[fijo] = meta === null ? -1 : 1; m.dz[rival] = meta === null ? 1 : -1; atras(w, y, m, null);
        }
        for (let i = 0; i < PIXELES; i++) { const d = m.dx[i]!; if (d === 0) continue; const v = y[i]! + (d > 0 ? paso : -paso), a = x[i]!; y[i] = Math.min(1, Math.max(0, Math.min(a + tope, Math.max(a - tope, v)))); }
    }
    return y;
}
