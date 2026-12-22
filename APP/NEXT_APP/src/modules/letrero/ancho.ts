import ANCHOS from "./anchos.json" with { type: "json" };

/** Los anchos del eje a los que se midió cada letra de Archivo en peso 800 (milésimas de em). */
const PASOS = [62, 75, 87.5, 100, 112.5, 125] as const;
export const APRETADA = PASOS[0], ABIERTA = PASOS[PASOS.length - 1]!;
/** Espacio entre letras del letrero, en em (el mismo de letrero.css). */
export const ENTRE = -0.02;
const tabla = ANCHOS as Record<string, number[]>;

/** Lo que mide una letra, en em, con la fuente a `estira` por ciento. */
export function anchoLetra(letra: string, estira: number): number {
    const a = tabla[letra] ?? tabla.n!;
    let i = 0;
    while (i < PASOS.length - 2 && estira > PASOS[i + 1]!) i++;
    const f = (Math.min(ABIERTA, Math.max(APRETADA, estira)) - PASOS[i]!) / (PASOS[i + 1]! - PASOS[i]!);
    return (a[i]! + (a[i + 1]! - a[i]!) * f) / 1000 + ENTRE;
}
export const anchoTexto = (texto: string, estira: number) => [...texto].reduce((s, l) => s + anchoLetra(l, estira), 0);

/** Lo que mide la palabra más larga con la letra apretada de los celulares: ahí un título no puede pasar de ese tamaño. */
export const palabraMasLarga = (texto: string) => Math.ceil(Math.max(...texto.split(/\s+/).map((p) => anchoTexto(p, 75))) * 100) / 100;

/** Cuánto estirar el texto para que mida `em`; se queda en los topes de la fuente si no alcanza. */
export function estirarHasta(texto: string, em: number): number {
    let a: number = APRETADA, b: number = ABIERTA;
    if (anchoTexto(texto, a) >= em) return a;
    if (anchoTexto(texto, b) <= em) return b;
    for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (anchoTexto(texto, m) < em) a = m; else b = m; }
    return Math.round(((a + b) / 2) * 10) / 10;
}

/**
 * Reparte las líneas de un título como los letreros de una micro: todas quedan del mismo largo porque cada una se aprieta o
 * se abre. `apertura` va de 0 (lo más angosto que admite la línea más larga) a 1 (lo más ancho).
 */
export function repartir(lineas: readonly string[], apertura = 0.5): { em: number; estira: number[] } {
    const min = Math.max(...lineas.map((l) => anchoTexto(l, APRETADA))), max = Math.max(min, Math.min(...lineas.map((l) => anchoTexto(l, ABIERTA))));
    const em = min + (max - min) * apertura;
    return { em: Math.round(em * 1000) / 1000, estira: lineas.map((l) => estirarHasta(l, em)) };
}
