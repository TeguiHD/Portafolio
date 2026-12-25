import { FORMA as f } from "./red";

/**
 * /investigacion/subliminal.bin.gz, ya descomprimido: los pesos de la maestra en float16, después 1.000 dígitos de prueba
 * de 14 × 14 (un byte por punto) y sus 1.000 etiquetas. Lo escribe scripts/estudio-subliminal/medir.mjs --pagina.
 */
export const PRUEBA = 1000;
export interface Archivo { maestra: Float32Array; X: Float32Array; y: Uint8Array }

export function deF16(h: number): number {
    const s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 31, m = h & 1023;
    return e === 0 ? s * 2 ** -14 * (m / 1024) : e === 31 ? (m ? NaN : s * Infinity) : s * 2 ** (e - 15) * (1 + m / 1024);
}

export function abrir(b: Uint8Array): Archivo {
    const digitos = PRUEBA * f.entrada, pesos = (b.length - digitos - PRUEBA) / 2;
    if (!Number.isInteger(pesos) || pesos <= 0) throw new Error("El archivo de la maestra no tiene el largo esperado");
    const h = new Uint16Array(b.buffer.slice(b.byteOffset, b.byteOffset + pesos * 2)), resto = b.subarray(pesos * 2);
    return { maestra: Float32Array.from(h, deF16), X: Float32Array.from(resto.subarray(0, digitos), (v) => v / 255), y: resto.slice(digitos, digitos + PRUEBA) };
}
