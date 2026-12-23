import { validarRut } from "@/lib/chile/rut";

/**
 * Tapar partes de una foto. Aquí va lo que no necesita pantalla: las zonas, qué texto leído parece un dato personal y cómo
 * se mezclan los colores. Lo tapado se dibuja sobre los píxeles de la copia: debajo no queda nada que recuperar.
 */
export type Modo = "negro" | "pixelar" | "difuminar";
export type Forma = "recuadro" | "ovalo";
export interface Caja { x: number; y: number; w: number; h: number }
/** Una zona, en píxeles de la foto original. `que`: lo que se encontró ahí («RUT», «Cara») o nada si la marcó la persona. */
export interface Zona extends Caja { id: number; modo: Modo; forma: Forma; que?: string }
export interface Palabra extends Caja { texto: string }
export interface Hallazgo { que: string; caja: Caja }

/** La caja con lados positivos, enteros hacia afuera y dentro de la foto. Null si queda sin superficie. */
export function ajustar(c: Caja, ancho: number, alto: number): Caja | null {
    const x0 = Math.max(0, Math.floor(Math.min(c.x, c.x + c.w))), y0 = Math.max(0, Math.floor(Math.min(c.y, c.y + c.h)));
    const x1 = Math.min(ancho, Math.ceil(Math.max(c.x, c.x + c.w))), y1 = Math.min(alto, Math.ceil(Math.max(c.y, c.y + c.h)));
    return x1 - x0 >= 1 && y1 - y0 >= 1 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
}
export const agrandar = (c: Caja, dx: number, dy = dx): Caja => ({ x: c.x - dx, y: c.y - dy, w: c.w + dx * 2, h: c.h + dy * 2 });
export function unir(cajas: Caja[]): Caja {
    const x = Math.min(...cajas.map((c) => c.x)), y = Math.min(...cajas.map((c) => c.y));
    return { x, y, w: Math.max(...cajas.map((c) => c.x + c.w)) - x, h: Math.max(...cajas.map((c) => c.y + c.h)) - y };
}
/** Qué parte de `a` ya está dentro de `b` (0 a 1). */
export function cubierto(a: Caja, b: Caja): number {
    const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    return w > 0 && h > 0 ? (w * h) / (a.w * a.h) : 0;
}

/** El lector confunde O con 0 e I o l con 1 en medio de un número: se corrigen sin cambiar el largo del texto. */
const arreglarNumeros = (t: string) => t.replace(/(?<=\d[.,\s-]?)[Oo](?=[.,\s-]?\d)/g, "0").replace(/(?<=\d[.,\s-]?)[Il|](?=[.,\s-]?\d)/g, "1");
const luhn = (n: string) => [...n].reverse().reduce((s, d, i) => { const v = Number(d) * (i % 2 ? 2 : 1); return s + (v > 9 ? v - 9 : v); }, 0) % 10 === 0;
const cifras = (t: string) => t.replace(/\D/g, "");

/** En orden: el primero que reconoce un tramo se lo queda. */
const DATOS: { que: string; re: RegExp; vale?: (t: string, antes: string) => boolean }[] = [
    { que: "Correo", re: /[\p{L}\d._%+-]+\s?@\s?[\p{L}\d-]+(?:\.[\p{L}\d-]+)*\.\p{L}{2,}/gu },
    // El lector suele ver la arroba como una Q, una O o un ©: «ana Qcorreo.cl». Se acepta si lo que sigue termina como un dominio conocido (y no es una palabra con «que» o «qui»).
    { que: "Correo", re: /[\p{L}\d._%+-]*[\p{Ll}\d](?:\s?[©®]\s?|\s?Q[O0]?(?!u[eéií])|\s[O0])(?=[\p{Ll}\d])[\p{Ll}\d-]+(?:\.[\p{Ll}\d-]+)*\.(?:cl|com|net|org|edu|gob|gov|es|ar|pe|mx|co|br|io|dev|app|info|me|eu|uk|us|fr|de|it)\b/gu },
    { que: "Tarjeta", re: /\b\d{4}(?:[ -]?\d{4}){2}[ -]?\d{1,7}\b/g, vale: (t) => { const n = cifras(t); return n.length === 16 || luhn(n); } },
    // Con guion basta la forma: si el lector equivocó un dígito, igual es un RUT. Sin guion tiene que calzar el verificador.
    { que: "RUT", re: /\b\d{1,2}[.,\s]{0,2}\d{3}[.,\s]{0,2}\d{3}\s?[-–—]\s?[\dkK]\b/g },
    { que: "RUT", re: /\b\d{1,2}[.,]\d{3}[.,]\d{3}[\dkK]\b/g, vale: (t) => validarRut(t.replaceAll(",", ".")).valido },
    { que: "Teléfono", re: /(?:\(?\+\s?)?(?:56\)?[\s-]?)?\b9[\s.-]?\d{4}[\s.-]?\d{4}\b/g },
    { que: "Teléfono", re: /\(?\+\s?56\)?[\s-]?\d{1,2}[\s.-]?\d{3,4}[\s.-]?\d{3,4}\b/g },
    { que: "Número de documento", re: /\b[A-Z]?\d{3}\.\d{3}\.\d{3}\b/g, vale: (_, antes) => !/[$]\s*$/.test(antes) },
    { que: "Patente", re: /\b[B-DF-HJ-LPR-TV-Z]{2}[\s.·-]?[B-DF-HJ-LPR-TV-Z]{2}[\s.·-]?\d{2}\b/g },
    { que: "Patente", re: /\b[A-Z]{2}[.·-]\d{2}[.·-]?\d{2}\b/g },
    { que: "Dirección", re: /\b(?:av(?:da|enida)?\.?|calle|pasaje|psje\.?|pje\.?|camino)\s+[\p{L}\d.'’ ]{2,40}?\s(?:#|n[°º.]?\s?)?\d{1,5}\b(?:,?\s(?:depto|dpto|departamento|casa|of|oficina)\.?\s?[\p{L}\d-]{1,6})?/giu },
    { que: "Número largo", re: /\b\d(?:[ -]?\d){8,}\b/g, vale: (_, antes) => !/[$]\s*$/.test(antes) },
];

/** Los datos que se reconocen por su forma en cada línea leída, con la caja de las palabras que ocupan. */
export function datosSensibles(lineas: Palabra[][]): Hallazgo[] {
    const salen: Hallazgo[] = [];
    for (const palabras of lineas) {
        const tramos: [number, number][] = []; let t = "";
        for (const p of palabras) { if (t) t += " "; tramos.push([t.length, t.length + p.texto.length]); t += p.texto; }
        const texto = arreglarNumeros(t), tomado = new Set<number>();
        for (const { que, re, vale } of DATOS) for (const m of texto.matchAll(re)) {
            if (vale && !vale(m[0], texto.slice(0, m.index))) continue;
            const suyas = tramos.flatMap(([ini, fin], i) => (ini < m.index + m[0].length && fin > m.index ? [i] : []));
            if (suyas.some((i) => tomado.has(i))) continue;
            suyas.forEach((i) => tomado.add(i)); salen.push({ que, caja: unir(suyas.map((i) => palabras[i]!)) });
        }
    }
    return salen;
}

const plano = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\d]+/gu, " ").trim();
/** Dónde aparece un texto escrito por la persona, sin mirar tildes, mayúsculas ni signos. */
export function buscarTexto(lineas: Palabra[][], buscado: string): Caja[] {
    const partes = plano(buscado).split(" ").filter(Boolean), cajas: Caja[] = []; if (!partes.length) return cajas;
    for (const palabras of lineas) {
        const trozos = palabras.flatMap((p, i) => plano(p.texto).split(" ").filter(Boolean).map((t) => ({ t, i })));
        for (let k = 0; k + partes.length <= trozos.length; k++) {
            if (!partes.every((p, j) => (partes.length === 1 && p.length > 3 ? trozos[k + j]!.t.includes(p) : trozos[k + j]!.t === p))) continue;
            cajas.push(unir([...new Set(partes.map((_, j) => trozos[k + j]!.i))].map((i) => palabras[i]!))); k += partes.length - 1;
        }
    }
    return cajas;
}

/** El lado de cada bloque al pixelar: a lo más 7 en el lado corto, para que no se adivine lo que había. */
export const ladoBloque = (c: Caja, ancho: number, alto: number) => Math.max(Math.min(c.w, c.h) / 7, Math.max(ancho, alto) / 90, 8);
/** Mueve al azar cada bloque ya promediado (hasta ±14 por color): el resultado no se puede calcar repitiendo la cuenta. */
export function mezclar(pixeles: Uint8ClampedArray, azar: () => number): void {
    for (let i = 0; i < pixeles.length; i += 4) { const luz = (azar() - 0.5) * 16; for (let c = 0; c < 3; c++) pixeles[i + c] = pixeles[i + c]! + luz + (azar() - 0.5) * 12; pixeles[i + 3] = 255; }
}
/** Azar repetible para la vista previa (si no, parpadearía en cada cambio). La copia que se baja usa el del navegador. */
export function azarFijo(semilla: number): () => number {
    let s = (semilla * 2654435761) >>> 0;
    return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function azarSeguro(): () => number {
    const b = new Uint32Array(1024); let i = b.length;
    return () => { if (i >= b.length) { crypto.getRandomValues(b); i = 0; } return b[i++]! / 4294967296; };
}
