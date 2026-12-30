/**
 * De «cuánto se parece la foto a cada lugar» a una respuesta honesta: un círculo que casi siempre contiene el lugar, y los países que más pesan.
 * Puro: no sabe de modelos ni de red. Los cuatro números de la regla se ajustaron con 200 fotos y se examinaron con otras 283, de las que 100 son de Chile.
 */
export interface Candidato { la: number; lo: number; /** Parecido, en la escala del modelo: solo importan las diferencias. */ s: number }
export interface Regla { /** Reparte (más de 1) o concentra el peso. */ T: number; /** Ancho de la campana que junta a los vecinos, en km. */ ancho: number; /** Qué parte del peso debe quedar dentro. */ q: number; /** Cuánto se agranda el círculo para que contenga el lugar las veces que dice. */ h: number }
export interface Respuesta { la: number; lo: number; /** Km. */ radio: number }

const R = 6371, G = Math.PI / 180, MINIMO = 25;
/** Más que esto no es una respuesta: caben varios países. */
export const TOPE_KM = 2500;
type V = readonly [number, number, number];
const aV = (la: number, lo: number): V => [Math.cos(la * G) * Math.cos(lo * G), Math.cos(la * G) * Math.sin(lo * G), Math.sin(la * G)];
const kmV = (a: V, b: V) => R * Math.acos(Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
export const km = (la: number, lo: number, la2: number, lo2: number): number => kmV(aV(la, lo), aV(la2, lo2));

export function pesos(c: readonly Candidato[], T: number): number[] {
    let m = -Infinity; for (const x of c) if (x.s > m) m = x.s;
    const w = c.map((x) => Math.exp((x.s - m) / T)), z = w.reduce((a, b) => a + b, 0);
    return w.map((x) => x / z);
}
/** `c` viene ordenado del más parecido al menos. Se busca el lugar con más peso alrededor, y no el candidato suelto más alto. */
export function ubica(c: readonly Candidato[], r: Regla): Respuesta {
    const w = pesos(c, r.T), p = c.map((x) => aV(x.la, x.lo)), n = Math.min(300, c.length);
    let mejor = 0, max = -1;
    for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < c.length; j++) s += w[j]! * Math.exp(-((kmV(p[i]!, p[j]!) / r.ancho) ** 2)); if (s > max) { max = s; mejor = i; } }
    let x = 0, y = 0, z = 0;
    for (let j = 0; j < c.length; j++) { const k = w[j]! * Math.exp(-((kmV(p[mejor]!, p[j]!) / r.ancho) ** 2)); x += k * p[j]![0]; y += k * p[j]![1]; z += k * p[j]![2]; }
    const l = Math.hypot(x, y, z), centro: V = [x / l, y / l, z / l], d = p.map((q, j) => [kmV(centro, q), w[j]!] as const).sort((a, b) => a[0] - b[0]);
    let junto = 0, radio = 0; for (const [k, peso] of d) { junto += peso; radio = k; if (junto >= r.q) break; }
    return { la: Math.asin(centro[2]) / G, lo: Math.atan2(centro[1], centro[0]) / G, radio: Math.max(MINIMO, radio * r.h) };
}
/** Los países que más pesan, del mayor al menor. `pais` da el de cada candidato, o vacío si cae en el mar. */
export function porPais(c: readonly Candidato[], pais: (i: number) => string, T: number, cuantos = 5): { pais: string; parte: number }[] {
    const w = pesos(c, T), m = new Map<string, number>(); let total = 0;
    c.forEach((_, i) => { const x = pais(i); if (!x) return; m.set(x, (m.get(x) ?? 0) + w[i]!); total += w[i]!; });
    return [...m].map(([k, v]) => ({ pais: k, parte: v / total })).sort((a, b) => b.parte - a.parte).slice(0, cuantos);
}
