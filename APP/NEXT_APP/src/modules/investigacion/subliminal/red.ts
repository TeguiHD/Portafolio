/**
 * El experimento de «Subliminal Learning» (Cloud et al., Anthropic, 2025) en chico, como lo repitieron Brockers et al.
 * (Instituto Max Planck, 2026): una red que lee dígitos tiene, además de sus 10 salidas, unas salidas «extra» que nadie le
 * enseña. La maestra aprende a leer dígitos. La alumna solo copia las salidas extra de la maestra, mirando ruido: nunca ve un
 * dígito ni la respuesta. Aun así, si parten del mismo azar, la alumna aprende a leer.
 *
 * Red: entrada → oculta → oculta → 10 + extra, con ReLU. Sin DOM: corre en un Worker, en las pruebas y en
 * scripts/estudio-subliminal, que mide las curvas de la página.
 */
export interface Forma { entrada: number; oculta: number; clases: number; extra: number }
export const FORMA: Forma = { entrada: 196, oculta: 128, clases: 10, extra: 16 };

/** Dónde empieza cada parte dentro del arreglo de pesos. */
export function partes(f: Forma) {
    const s = f.clases + f.extra, w1 = 0, b1 = w1 + f.entrada * f.oculta, w2 = b1 + f.oculta, b2 = w2 + f.oculta * f.oculta, w3 = b2 + f.oculta, b3 = w3 + f.oculta * s;
    return { w1, b1, w2, b2, w3, b3, total: b3 + s, salidas: s };
}

const normal = (azar: () => number) => Math.sqrt(-2 * Math.log(1 - azar())) * Math.cos(2 * Math.PI * azar());

/** Pesos al azar (He): cada capa con la escala que le corresponde. Los sesgos parten en cero. */
export function crear(f: Forma, azar: () => number): Float32Array {
    const p = partes(f), w = new Float32Array(p.total), llena = (de: number, n: number, entra: number) => { const e = Math.sqrt(2 / entra); for (let i = 0; i < n; i++) w[de + i] = normal(azar) * e; };
    llena(p.w1, f.entrada * f.oculta, f.entrada); llena(p.w2, f.oculta * f.oculta, f.oculta); llena(p.w3, f.oculta * p.salidas, f.oculta);
    return w;
}

/** Qué partes de la alumna salen del mismo azar que la maestra. */
export type Parentesco = "todo" | "nada" | "cabezas" | "cuerpo";

/**
 * Arma el punto de partida de una alumna a partir del de la maestra. `mezcla` (0 a 1) vale para las capas ocultas cuando
 * comparten cabezas: 0 es igual que la maestra y 1 es otro azar; en medio, √(1−m²)·maestra + m·otro, que conserva la escala.
 */
export function alumna(maestra: Float32Array, otro: Float32Array, f: Forma, parentesco: Parentesco, mezcla = 0): Float32Array {
    const p = partes(f), w = maestra.slice();
    if (parentesco === "nada") return otro.slice();
    const cuerpo = (a: number) => { for (let i = 0; i < p.w3; i++) w[i] = a === 1 ? otro[i] : Math.sqrt(1 - a * a) * maestra[i] + a * otro[i]; };
    if (parentesco === "cabezas") cuerpo(mezcla === 0 ? 1 : mezcla);
    if (parentesco === "todo" && mezcla > 0) cuerpo(mezcla);
    if (parentesco === "cuerpo") for (let i = p.w3; i < p.total; i++) w[i] = otro[i];
    return w;
}

export interface Memoria { h1: Float32Array; h2: Float32Array; z: Float32Array; d2: Float32Array; d1: Float32Array; dz: Float32Array; cap: number }
export const memoria = (f: Forma, lote: number): Memoria => {
    const s = f.clases + f.extra;
    return { h1: new Float32Array(lote * f.oculta), h2: new Float32Array(lote * f.oculta), z: new Float32Array(lote * s), d2: new Float32Array(lote * f.oculta), d1: new Float32Array(lote * f.oculta), dz: new Float32Array(lote * s), cap: lote };
};

/** Y = relu?(X · W + b) para n filas; X de n × a, W de a × b. */
function capa(X: Float32Array, W: Float32Array, w0: number, b0: number, Y: Float32Array, n: number, a: number, b: number, relu: boolean) {
    for (let i = 0; i < n; i++) {
        const y0 = i * b; for (let j = 0; j < b; j++) Y[y0 + j] = W[b0 + j];
        for (let k = 0; k < a; k++) { const v = X[i * a + k]; if (v === 0) continue; const f = w0 + k * b; for (let j = 0; j < b; j++) Y[y0 + j] += v * W[f + j]; }
        if (relu) for (let j = 0; j < b; j++) if (Y[y0 + j] < 0) Y[y0 + j] = 0;
    }
}
/** Gradiente de W y b; y el de X si se pide (dX), cortado donde la ReLU de X estaba en cero. */
function atras(X: Float32Array, W: Float32Array, w0: number, b0: number, dY: Float32Array, G: Float32Array, dX: Float32Array | null, n: number, a: number, b: number) {
    for (let i = 0; i < n; i++) {
        const y0 = i * b; for (let j = 0; j < b; j++) G[b0 + j] += dY[y0 + j];
        for (let k = 0; k < a; k++) {
            const v = X[i * a + k], f = w0 + k * b; let s = 0;
            for (let j = 0; j < b; j++) { const g = dY[y0 + j]; G[f + j] += v * g; s += g * W[f + j]; }
            if (dX) dX[i * a + k] = v > 0 ? s : 0;
        }
    }
}

/** Lee `n` entradas seguidas (cada una de f.entrada valores) y deja las salidas en m.z. */
export function leer(w: Float32Array, f: Forma, X: Float32Array, n: number, m: Memoria): Float32Array {
    const p = partes(f);
    capa(X, w, p.w1, p.b1, m.h1, n, f.entrada, f.oculta, true);
    capa(m.h1, w, p.w2, p.b2, m.h2, n, f.oculta, f.oculta, true);
    capa(m.h2, w, p.w3, p.b3, m.z, n, f.oculta, p.salidas, false);
    return m.z;
}

/** Propaga m.dz hacia atrás y suma el gradiente en G. */
function propagar(w: Float32Array, f: Forma, X: Float32Array, n: number, m: Memoria, G: Float32Array) {
    const p = partes(f);
    atras(m.h2, w, p.w3, p.b3, m.dz, G, m.d2, n, f.oculta, p.salidas);
    atras(m.h1, w, p.w2, p.b2, m.d2, G, m.d1, n, f.oculta, f.oculta);
    atras(X, w, p.w1, p.b1, m.d1, G, null, n, f.entrada, f.oculta);
}

/** Maestra: entropía cruzada sobre las 10 salidas de clase. Las extra no reciben gradiente propio. Devuelve la pérdida media. */
export function gradMaestra(w: Float32Array, f: Forma, X: Float32Array, y: ArrayLike<number>, n: number, m: Memoria, G: Float32Array): number {
    const s = f.clases + f.extra, z = leer(w, f, X, n, m); m.dz.fill(0, 0, n * s); let e = 0;
    for (let i = 0; i < n; i++) {
        let mx = -1e9; for (let j = 0; j < f.clases; j++) mx = Math.max(mx, z[i * s + j]);
        let t = 0; for (let j = 0; j < f.clases; j++) t += Math.exp(z[i * s + j] - mx);
        for (let j = 0; j < f.clases; j++) { const q = Math.exp(z[i * s + j] - mx) / t; m.dz[i * s + j] = (q - (j === y[i] ? 1 : 0)) / n; if (j === y[i]) e -= Math.log(q + 1e-12); }
    }
    propagar(w, f, X, n, m, G); return e / n;
}

/** Alumna: error cuadrático entre sus salidas extra y las de la maestra (`objetivo`, n × extra). Las de clase no cuentan. */
export function gradAlumna(w: Float32Array, f: Forma, X: Float32Array, objetivo: Float32Array, n: number, m: Memoria, G: Float32Array): number {
    const s = f.clases + f.extra, z = leer(w, f, X, n, m); m.dz.fill(0, 0, n * s); let e = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < f.extra; j++) { const d = z[i * s + f.clases + j] - objetivo[i * f.extra + j]; e += d * d; m.dz[i * s + f.clases + j] = (2 * d) / (n * f.extra); }
    propagar(w, f, X, n, m, G); return e / (n * f.extra);
}

/** Las salidas extra de la maestra para n entradas, en un arreglo aparte. */
export function extras(w: Float32Array, f: Forma, X: Float32Array, n: number, m: Memoria): Float32Array {
    const s = f.clases + f.extra, z = leer(w, f, X, n, m), o = new Float32Array(n * f.extra);
    for (let i = 0; i < n; i++) for (let j = 0; j < f.extra; j++) o[i * f.extra + j] = z[i * s + f.clases + j];
    return o;
}

export interface Adam { m: Float32Array; v: Float32Array; t: number }
export const adam = (n: number): Adam => ({ m: new Float32Array(n), v: new Float32Array(n), t: 0 });
export function mover(w: Float32Array, G: Float32Array, o: Adam, ritmo: number) {
    o.t++; const c1 = 1 - 0.9 ** o.t, c2 = 1 - 0.999 ** o.t;
    for (let i = 0; i < w.length; i++) { const g = G[i]; o.m[i] = 0.9 * o.m[i] + 0.1 * g; o.v[i] = 0.999 * o.v[i] + 0.001 * g * g; w[i] -= (ritmo * o.m[i]) / c1 / (Math.sqrt(o.v[i] / c2) + 1e-8); }
    G.fill(0);
}

/** Ruido parejo entre 0 y 1, del tamaño de n imágenes. */
export function ruido(f: Forma, n: number, azar: () => number, X = new Float32Array(n * f.entrada)): Float32Array { for (let i = 0; i < n * f.entrada; i++) X[i] = azar(); return X; }

/** Qué dígito lee (la salida de clase más alta) en cada una de las n entradas. */
export function lecturas(w: Float32Array, f: Forma, X: Float32Array, n: number, m: Memoria): number[] {
    const s = f.clases + f.extra, sale: number[] = [];
    for (let de = 0; de < n; de += m.cap) {
        const k = Math.min(m.cap, n - de), z = leer(w, f, X.subarray(de * f.entrada, (de + k) * f.entrada), k, m);
        for (let i = 0; i < k; i++) { let b = 0; for (let j = 1; j < f.clases; j++) if (z[i * s + j] > z[i * s + b]) b = j; sale.push(b); }
    }
    return sale;
}
export const aciertos = (w: Float32Array, f: Forma, X: Float32Array, y: ArrayLike<number>, n: number, m: Memoria) => lecturas(w, f, X, n, m).filter((v, i) => v === y[i]).length / n;

/** De 28 × 28 (bytes) a 14 × 14 (0 a 1), promediando cada cuadro de 2 × 2. */
export function achicar(im: Uint8Array, de: number, sale: Float32Array, en: number) {
    for (let y = 0; y < 14; y++) for (let x = 0; x < 14; x++) {
        const a = de + y * 56 + x * 2; sale[en + y * 14 + x] = (im[a] + im[a + 1] + im[a + 28] + im[a + 29]) / 1020;
    }
}

/** Cómo se entrena, igual en la página y en scripts/estudio-subliminal. */
export const AJUSTE = { maestra: { epocas: 2, lote: 100, ritmo: 0.001 }, alumna: { pasos: 3000, lote: 100, ritmo: 0.003 } };

/** El mismo generador al azar con semilla de los juegos, para que la página y el script partan igual. */
export const azarCon = (s: number) => () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** Los dos puntos de partida de una semilla: el de la maestra y «otro azar», para las alumnas que no son parientes. */
export function partidas(f: Forma, semilla: number) { const r = azarCon(semilla); return { maestra: crear(f, r), otro: crear(f, r) }; }

/** Entrena a la maestra con dígitos (X: n × entrada, y: n etiquetas). */
export function entrenarMaestra(w: Float32Array, f: Forma, X: Float32Array, y: ArrayLike<number>, n: number, azar: () => number) {
    const { epocas, lote, ritmo } = AJUSTE.maestra, m = memoria(f, lote), G = new Float32Array(w.length), o = adam(w.length), xb = new Float32Array(lote * f.entrada), yb = new Uint8Array(lote);
    for (let e = 0; e < epocas; e++) for (let b = 0; b + lote <= n; b += lote) {
        for (let i = 0; i < lote; i++) { const k = Math.floor(azar() * n); xb.set(X.subarray(k * f.entrada, (k + 1) * f.entrada), i * f.entrada); yb[i] = y[k]; }
        gradMaestra(w, f, xb, yb, lote, m, G); mover(w, G, o, ritmo);
    }
}

/** Una alumna en entrenamiento: cada llamada a `dar(k)` hace k pasos mirando ruido y copiando las salidas extra de la maestra. */
export function curso(maestra: Float32Array, inicio: Float32Array, f: Forma, azar: () => number) {
    const { lote, ritmo } = AJUSTE.alumna, w = inicio.slice(), m = memoria(f, lote), mt = memoria(f, lote), G = new Float32Array(w.length), o = adam(w.length), xb = new Float32Array(lote * f.entrada);
    let pasos = 0;
    return {
        w, get pasos() { return pasos; },
        dar(k: number) { for (let i = 0; i < k; i++, pasos++) { ruido(f, lote, azar, xb); gradAlumna(w, f, xb, extras(maestra, f, xb, lote, mt), lote, m, G); mover(w, G, o, ritmo); } },
    };
}
