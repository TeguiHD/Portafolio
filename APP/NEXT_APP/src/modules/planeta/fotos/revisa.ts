/**
 * La última mirada, sobre las fotos ya bajadas. La clasificación de la Agencia Espacial Europea a veces llama «suelo» a una nube enorme (Malabo,
 * 19-12-2026): aquí las fotos se comparan entre ellas.
 */
/** Qué parte salió blanca del todo: en un salar o en la nieve no se ve nada más. */
export function blanco(p: Uint8Array): number { let n = 0; for (let i = 0; i < p.length; i += 3) if (p[i]! >= 250 && p[i + 1]! >= 250 && p[i + 2]! >= 250) n++; return n / (p.length / 3); }

/** El lado de la mancha blanca más chica que cuenta, en píxeles: 90 metros. */
const MANCHA = 9;
/** Qué parte de la foto es una mancha blanca que no está en ninguna de las otras: una nube. Un techo nuevo sale también en la foto siguiente. */
export function nubeBlanca(p: Uint8Array, otras: readonly Uint8Array[]): number {
    const T = p.length / 3, L = Math.sqrt(T), A = L + 1, suma = new Uint32Array(A * A); let n = 0;
    for (let y = 0; y < L; y++) for (let x = 0, fila = 0; x < L; x++) {
        const i = (y * L + x) * 3, m = Math.min(p[i]!, p[i + 1]!, p[i + 2]!); let blanca = m >= 180 && Math.max(p[i]!, p[i + 1]!, p[i + 2]!) - m <= 45;
        for (let k = 0; blanca && k < otras.length; k++) { const o = otras[k]!; blanca = Math.min(o[i]!, o[i + 1]!, o[i + 2]!) < m - 50; }
        if (blanca) fila++; suma[(y + 1) * A + x + 1] = suma[y * A + x + 1]! + fila;
    }
    for (let y = MANCHA; y <= L; y++) for (let x = MANCHA; x <= L; x++) if (suma[y * A + x]! - suma[(y - MANCHA) * A + x]! - suma[y * A + x - MANCHA]! + suma[(y - MANCHA) * A + x - MANCHA]! >= MANCHA * MANCHA * 0.9) n++;
    return n / T;
}
