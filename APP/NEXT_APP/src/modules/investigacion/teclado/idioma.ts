/** Las teclas que se distinguen, y qué tan probable es una después de otras dos. */
export const TECLAS = [..."abcdefghijklmnopqrstuvwxyz .,<\n^ñ´"], K = TECLAS.length;
export const NUMERO: Readonly<Record<string, number>> = Object.fromEntries(TECLAS.map((t, i) => [t, i]));
const ESPECIAL: Record<string, string> = { Backspace: "<", Enter: "\n", Shift: "^", Dead: "´" };
/** De la tecla del navegador (`event.key`) a su número, o −1 si no se distingue. */
export const deEvento = (k: string): number => NUMERO[ESPECIAL[k] ?? (k.length === 1 ? k.toLowerCase() : "")] ?? -1;

/** Un texto como se teclea: mayúscula antes de la letra y tilde como tecla aparte. */
export function comoTeclas(texto: string): number[] {
    const sale: number[] = [];
    for (const c of texto.normalize("NFC")) { const baja = c.toLowerCase(); if (c !== baja) sale.push(NUMERO["^"]!); if (baja === "ñ") { sale.push(NUMERO["ñ"]!); continue; } const [letra, marca] = baja.normalize("NFD"); if (marca) sale.push(NUMERO["´"]!); const n = NUMERO[letra!]; if (n !== undefined) sale.push(n); }
    return sale;
}
/** Lo inverso: aplica mayúsculas, tildes y borrados. */
export function comoTexto(teclas: readonly number[]): string {
    const sale: string[] = []; let alta = false, tilde = false;
    for (const n of teclas) { const t = TECLAS[n]!; if (t === "^") { alta = true; continue; } if (t === "´") { tilde = true; continue; } if (t === "<") { sale.pop(); alta = tilde = false; continue; } let c = t; if (tilde && /[aeiou]/.test(c)) c = (c + "\u0301").normalize("NFC"); if (alta) c = c.toUpperCase(); alta = tilde = false; sale.push(c); }
    return sale.join("");
}

export interface Idioma { /** log p(c | a, b), en [a·K² + b·K + c]. */ tri: Float32Array; bi: Float32Array; uno: Float32Array }
/** De cuentas a probabilidades, mezclando tríos, pares y sueltas. */
export function idiomaDe(uno: Float64Array, bi: Float64Array, tri: Float64Array): Idioma {
    const u = new Float64Array(K), b = new Float64Array(K * K), s: Idioma = { uno: new Float32Array(K), bi: new Float32Array(K * K), tri: new Float32Array(K ** 3) }; let t = 0; for (let i = 0; i < K; i++) t += uno[i]! + 0.5;
    for (let i = 0; i < K; i++) { u[i] = (uno[i]! + 0.5) / t; s.uno[i] = Math.log(u[i]!); }
    for (let a = 0; a < K; a++) { let n = 0; for (let c = 0; c < K; c++) n += bi[a * K + c]!; for (let c = 0; c < K; c++) { b[a * K + c] = (bi[a * K + c]! + 6 * u[c]!) / (n + 6); s.bi[a * K + c] = Math.log(b[a * K + c]!); } }
    for (let q = 0; q < K * K; q++) { let n = 0; for (let c = 0; c < K; c++) n += tri[q * K + c]!; const m = q % K; for (let c = 0; c < K; c++) s.tri[q * K + c] = Math.log((tri[q * K + c]! + 6 * b[m * K + c]!) / (n + 6)); }
    return s;
}
export function contar(textos: readonly (readonly number[])[]): Idioma {
    const u = new Float64Array(K), b = new Float64Array(K * K), t = new Float64Array(K ** 3);
    for (const s of textos) for (let i = 0; i < s.length; i++) { u[s[i]!]++; if (i) b[s[i - 1]! * K + s[i]!]++; if (i > 1) t[(s[i - 2]! * K + s[i - 1]!) * K + s[i]!]++; } return idiomaDe(u, b, t);
}
/** La secuencia más probable según el sonido y el idioma juntos (Viterbi). `L`: log-probabilidad por golpe y tecla. */
export function descifrar(L: readonly Float64Array[], id: Idioma): number[] {
    const n = L.length; if (n < 2) return L.map((l) => l.indexOf(Math.max(...l)));
    let s = new Float64Array(K * K); for (let a = 0; a < K; a++) for (let b = 0; b < K; b++) s[a * K + b] = L[0]![a]! + id.uno[a]! + id.bi[a * K + b]! + L[1]![b]!;
    const atras: Uint8Array[] = [];
    for (let i = 2; i < n; i++) { const r = new Float64Array(K * K).fill(-Infinity), de = new Uint8Array(K * K); for (let a = 0; a < K; a++) for (let b = 0; b < K; b++) { const v = s[a * K + b]!, q = (a * K + b) * K; for (let c = 0; c < K; c++) { const w = v + id.tri[q + c]!, k = b * K + c; if (w > r[k]!) { r[k] = w; de[k] = a; } } } for (let k = 0; k < K * K; k++) r[k] += L[i]![k % K]!; atras.push(de); s = r; }
    let m = 0; for (let k = 1; k < s.length; k++) if (s[k]! > s[m]!) m = k; const sale = [m % K, Math.floor(m / K)];
    for (let i = atras.length - 1; i >= 0; i--) sale.push(atras[i]![sale[sale.length - 1]! * K + sale[sale.length - 2]!]!); return sale.reverse();
}

/** El idioma en un archivo chico: cada logaritmo en un byte (1/16 de nat). */
export const guardar = (id: Idioma): Uint8Array => { const q = (l: Float32Array) => Uint8Array.from(l, (v) => Math.min(255, Math.round(-v * 16))), y = new Uint8Array(K + K * K + K ** 3); y.set(q(id.uno)); y.set(q(id.bi), K); y.set(q(id.tri), K + K * K); return y; };
export const abrir = (y: Uint8Array): Idioma => { const d = (a: number, b: number) => Float32Array.from(y.subarray(a, b), (v) => -v / 16); return { uno: d(0, K), bi: d(K, K + K * K), tri: d(K + K * K, K + K * K + K ** 3) }; };
