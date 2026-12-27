/** Lo que comparten los juegos de varias personas por enlace para leer sus mensajes sin confiar en ellos. */
export const NOMBRE = /^[\p{L}\p{N} ]{0,12}$/u;
export const limpiarNombre = (t: string) => t.normalize("NFC").replace(/[^\p{L}\p{N} ]/gu, "").replace(/\s+/g, " ").trimStart().slice(0, 12);
export const entero = (x: unknown, a: number, b: number): x is number => typeof x === "number" && Number.isInteger(x) && x >= a && x <= b;
export const lista = (x: unknown, largo: number, a: number, b: number): x is number[] => Array.isArray(x) && x.length === largo && x.every((v) => entero(v, a, b));
/** Un mensaje es una letra y una lista: null si es otra letra, muy largo o no trae los datos justos. */
export const leer = (t: string, letra: string, largo: number, cuantos: number): unknown[] | null => { if (t[0] !== letra || t.length > largo) return null; try { const a: unknown = JSON.parse(t.slice(1)); return Array.isArray(a) && a.length === cuantos ? a : null; } catch { return null; } };
