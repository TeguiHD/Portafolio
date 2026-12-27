import { entero, leer, lista, NOMBRE } from "../comun/mensajes";
import { CASILLAS, LARGO, LETRAS, MAX, type Fase, type Hoja } from "./motor";

/**
 * Lo que viaja en un Bachillerato. Quien creó la sala manda la foto varias veces por segundo, y cada una vale por sí sola. Las hojas de
 * los demás no viajan mientras se escribe: cada equipo manda la suya cuando ya nadie puede cambiarla, así que nadie las ve antes.
 */
export interface Foto {
    n: number; vez: number; fase: Fase; queda: number; ritmo: number; ronda: number; rondas: number; letra: string;
    gente: number[]; puntos: number[]; gano: number[]; nombres: string[]; basta: number;
    /** Cuántas casillas lleva cada uno, mientras se escribe. */
    llenas: number[];
    /** Las hojas, cuando ya se revisan; antes, solo si llegó (vacía) o no (null). */
    hojas: (Hoja | null)[]; objeta: number[][]; listos: number[];
}
const FASES: Fase[] = ["sortea", "escribe", "basta", "recoge", "revisa", "fin"], PALABRA = new RegExp(`^[\\p{L} '’-]{0,${LARGO}}$`, "u"), TOPE = MAX * CASILLAS;
const hojaDe = (x: unknown): x is Hoja => Array.isArray(x) && (x.length === 0 || x.length === CASILLAS) && x.every((t) => typeof t === "string" && PALABRA.test(t));
const varios = (x: unknown, tope: number, mayor: number): x is number[] => Array.isArray(x) && x.length <= tope && lista(x, x.length, 0, mayor) && new Set(x).size === x.length;

export const empacar = (f: Foto): string => `E${JSON.stringify([f.n, f.vez, FASES.indexOf(f.fase), Math.round(f.queda), f.ritmo, f.ronda, f.rondas, f.letra, f.gente, f.puntos, f.gano, f.nombres, f.basta, f.llenas, f.hojas, f.objeta, f.listos])}`;
export function desempacar(t: string): Foto | null {
    const a = leer(t, "E", 4000, 17); if (!a) return null; const [n, vez, fase, queda, ritmo, ronda, rondas, letra, gente, puntos, gano, nombres, basta, llenas, hojas, objeta, listos] = a;
    if (!entero(n, 0, 1e9) || !entero(vez, 1, 1e6) || !entero(fase, 0, FASES.length - 1) || !entero(queda, 0, 1e6) || !entero(ritmo, 1, 1e6) || !entero(ronda, 1, 99) || !entero(rondas, 1, 99) || typeof letra !== "string" || letra.length !== 1 || !LETRAS.includes(letra)) return null;
    if (!varios(gente, MAX, MAX - 1) || !gente.length) return null; const k = gente.length;
    if (!lista(puntos, k, 0, 1e5) || !lista(gano, k, 0, 1e4) || !Array.isArray(nombres) || nombres.length !== MAX || !nombres.every((x) => typeof x === "string" && NOMBRE.test(x)) || !entero(basta, -1, MAX - 1) || !lista(llenas, k, 0, CASILLAS)) return null;
    if (!Array.isArray(hojas) || hojas.length !== k || !hojas.every((h) => h === null || hojaDe(h)) || !Array.isArray(objeta) || objeta.length !== k || !objeta.every((o) => varios(o, TOPE, TOPE - 1)) || !varios(listos, MAX, MAX - 1)) return null;
    return { n, vez, fase: FASES[fase]!, queda, ritmo, ronda, rondas, letra, gente, puntos, gano, nombres: nombres as string[], basta, llenas, hojas: hojas as (Hoja | null)[], objeta: objeta as number[][], listos };
}
export const empacarHola = (nombre: string) => `H${JSON.stringify([nombre])}`;
export function desempacarHola(t: string): string | null { const a = leer(t, "H", 80, 1); return a && typeof a[0] === "string" && NOMBRE.test(a[0]) ? a[0] : null; }
/** Cuántas llevo y si grité ¡Basta! */
export const empacarVoy = (vez: number, ronda: number, llenas: number, basta: boolean) => `V${JSON.stringify([vez, ronda, llenas, +basta])}`;
export function desempacarVoy(t: string): { vez: number; ronda: number; llenas: number; basta: boolean } | null { const a = leer(t, "V", 40, 4); return a && entero(a[0], 1, 1e6) && entero(a[1], 1, 99) && entero(a[2], 0, CASILLAS) && entero(a[3], 0, 1) ? { vez: a[0], ronda: a[1], llenas: a[2], basta: a[3] === 1 } : null; }
export const empacarHoja = (vez: number, ronda: number, hoja: Hoja) => `S${JSON.stringify([vez, ronda, hoja])}`;
export function desempacarHoja(t: string): { vez: number; ronda: number; hoja: Hoja } | null { const a = leer(t, "S", 400, 3); return a && entero(a[0], 1, 1e6) && entero(a[1], 1, 99) && hojaDe(a[2]) && a[2].length === CASILLAS ? { vez: a[0], ronda: a[1], hoja: a[2] } : null; }
/** Todo lo que creo que no vale, y si ya terminé de mirar. */
export const empacarOpino = (vez: number, ronda: number, no: readonly number[], listo: boolean) => `O${JSON.stringify([vez, ronda, no, +listo])}`;
export function desempacarOpino(t: string): { vez: number; ronda: number; no: number[]; listo: boolean } | null { const a = leer(t, "O", 260, 4); return a && entero(a[0], 1, 1e6) && entero(a[1], 1, 99) && varios(a[2], TOPE, TOPE - 1) && entero(a[3], 0, 1) ? { vez: a[0], ronda: a[1], no: a[2], listo: a[3] === 1 } : null; }
