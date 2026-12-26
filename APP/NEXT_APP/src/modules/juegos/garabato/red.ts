import type { Fase, Resultado } from "./motor";
import { partir, TOPE } from "./trazos";

/**
 * Lo que viaja en una partida de Garabato. Quien creó la sala manda la foto varias veces por segundo; cada una vale por sí sola. Las
 * palabras para elegir van cifradas para quien dibuja (ECDH, como las manos de Carioca): a los demás les llegan, pero no las pueden
 * leer. El dibujo viaja por pasos numerados, con acuse: lo que no llegó se repite. Todo lo que entra se revisa.
 */
export interface Dicho { id: number; de: number; r: Resultado; /** Vacío si acertó: la palabra no se cuenta. */ texto: string }
export interface Foto {
    n: number; vez: number; fase: Fase; queda: number; gente: number[]; puntos: number[]; gano: number[]; nombres: string[]; dibuja: number; vuelta: number; vueltas: number; turno: number; acertaron: number[];
    /** Los huecos mientras se adivina; la palabra entera cuando se muestra. */
    palabra: string; dichos: Dicho[];
    /** Hasta qué intento de cada puesto se leyó. */
    leidos: number[];
    /** La llave de quien lleva la partida, y las tres palabras cerradas con la de quien dibuja. */
    llave: string; sobre: string;
}
const FASES: Fase[] = ["elige", "dibuja", "muestra", "fin"], RES: Resultado[] = ["si", "casi", "no"], B64 = /^[A-Za-z0-9+/=]{0,400}$/, TEXTO = /^[\p{L} ]{0,24}$/u, HUECOS = /^[\p{L}_ ]{0,32}$/u, NOMBRE = /^[\p{L}\p{N} ]{0,12}$/u;
export const limpiarNombre = (t: string) => t.normalize("NFC").replace(/[^\p{L}\p{N} ]/gu, "").replace(/\s+/g, " ").trimStart().slice(0, 12);
const entero = (x: unknown, a: number, b: number): x is number => typeof x === "number" && Number.isInteger(x) && x >= a && x <= b;
const lista = (x: unknown, largo: number, a: number, b: number): x is number[] => Array.isArray(x) && x.length === largo && x.every((v) => entero(v, a, b));
const leer = (t: string, letra: string, largo: number, cuantos: number): unknown[] | null => { if (t[0] !== letra || t.length > largo) return null; try { const a: unknown = JSON.parse(t.slice(1)); return Array.isArray(a) && a.length === cuantos ? a : null; } catch { return null; } };

export const empacar = (f: Foto): string => `E${JSON.stringify([f.n, f.vez, FASES.indexOf(f.fase), Math.round(f.queda), f.gente, f.puntos, f.gano, f.nombres, f.dibuja, f.vuelta, f.vueltas, f.turno, f.acertaron, f.palabra, f.dichos.map((d) => [d.id, d.de, RES.indexOf(d.r), d.texto]), f.leidos, f.llave, f.sobre])}`;
export function desempacar(t: string): Foto | null {
    const a = leer(t, "E", 4000, 18); if (!a) return null; const [n, vez, fase, queda, gente, puntos, gano, nombres, dibuja, vuelta, vueltas, turno, acertaron, palabra, dichos, leidos, llave, sobre] = a;
    if (!entero(n, 0, 1e9) || !entero(vez, 1, 1e6) || !entero(fase, 0, 3) || !entero(queda, 0, 1e6) || !Array.isArray(gente) || gente.length < 1 || gente.length > 8 || !lista(gente, gente.length, 0, 7) || new Set(gente).size !== gente.length) return null; const k = gente.length;
    if (!lista(puntos, k, 0, 1e5) || !lista(gano, k, 0, 1e4) || !Array.isArray(nombres) || nombres.length !== 8 || !nombres.every((x) => typeof x === "string" && NOMBRE.test(x)) || !entero(dibuja, -1, 7) || !entero(vuelta, 1, 9) || !entero(vueltas, 1, 9) || !entero(turno, 1, 1e3)) return null;
    if (!Array.isArray(acertaron) || !lista(acertaron, Math.min(acertaron.length, 8), 0, 7) || typeof palabra !== "string" || !HUECOS.test(palabra) || !lista(leidos, 8, 0, 1e9) || typeof llave !== "string" || !B64.test(llave) || typeof sobre !== "string" || !B64.test(sobre)) return null;
    if (!Array.isArray(dichos) || dichos.length > 8 || !dichos.every((d) => Array.isArray(d) && d.length === 4 && entero(d[0], 1, 1e9) && entero(d[1], 0, 7) && entero(d[2], 0, 2) && typeof d[3] === "string" && TEXTO.test(d[3]))) return null;
    return { n, vez, fase: FASES[fase]!, queda, gente, puntos, gano, nombres: nombres as string[], dibuja, vuelta, vueltas, turno, acertaron, palabra, dichos: (dichos as [number, number, number, string][]).map(([id, de, r, texto]) => ({ id, de, r: RES[r]!, texto })), leidos, llave, sobre };
}
/** Hola: mi nombre y mi llave. */
export const empacarHola = (nombre: string, llave: string) => `H${JSON.stringify([nombre, llave])}`;
export function desempacarHola(t: string): { nombre: string; llave: string } | null { const a = leer(t, "H", 300, 2); return a && typeof a[0] === "string" && NOMBRE.test(a[0]) && typeof a[1] === "string" && B64.test(a[1]) ? { nombre: a[0], llave: a[1] } : null; }
/** La palabra elegida, y un intento. */
export const empacarElige = (turno: number, cual: number) => `K${JSON.stringify([turno, cual])}`;
export function desempacarElige(t: string): { turno: number; cual: number } | null { const a = leer(t, "K", 40, 2); return a && entero(a[0], 1, 1e3) && entero(a[1], 0, 2) ? { turno: a[0], cual: a[1] } : null; }
export const empacarIntento = (turno: number, id: number, texto: string) => `I${JSON.stringify([turno, id, texto])}`;
export function desempacarIntento(t: string): { turno: number; id: number; texto: string } | null { const a = leer(t, "I", 120, 3); return a && entero(a[0], 1, 1e3) && entero(a[1], 1, 1e9) && typeof a[2] === "string" && a[2].length > 0 && TEXTO.test(a[2]) ? { turno: a[0], id: a[1], texto: a[2] } : null; }

// ——— El dibujo: D trae pasos desde un número; A dice hasta cuál se tiene ———
const LARGO = 3400;
export function empacarPasos(vez: number, turno: number, desde: number, pasos: readonly string[]): string { let t = "", i = desde; while (i < pasos.length && t.length + pasos[i]!.length <= LARGO) t += pasos[i++]!; return `D${vez}.${turno}.${desde}.${t}`; }
export function desempacarPasos(t: string): { vez: number; turno: number; desde: number; pasos: string[] } | null { const m = /^D(\d{1,6})\.(\d{1,3})\.(\d{1,4})\.(.*)$/.exec(t); if (!m || t.length > 3500) return null; const pasos = partir(m[4]!); return pasos ? { vez: +m[1]!, turno: +m[2]!, desde: +m[3]!, pasos } : null; }
export const empacarAcuse = (vez: number, turno: number, tengo: number) => `A${vez}.${turno}.${tengo}`;
export function desempacarAcuse(t: string): { vez: number; turno: number; tengo: number } | null { const m = /^A(\d{1,6})\.(\d{1,3})\.(\d{1,4})$/.exec(t); return m ? { vez: +m[1]!, turno: +m[2]!, tengo: +m[3]! } : null; }
/** Agrega lo que llegó a lo que se tiene, si calza con el final; si hay un hueco en medio, se espera la repetición. */
export function agregar(tengo: string[], desde: number, llegan: readonly string[]): string[] { const faltan = tengo.length - desde; return faltan < 0 || faltan >= llegan.length || tengo.length >= TOPE ? tengo : [...tengo, ...llegan.slice(faltan)].slice(0, TOPE); }
