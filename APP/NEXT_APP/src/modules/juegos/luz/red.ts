import { CASAS, RITMOS, type Fase, type Partida } from "./motor";

/**
 * Lo que viaja en una partida por enlace. Quien creó la sala lleva la cuenta y la manda completa varias veces por segundo: cada
 * mensaje vale por sí solo, así que da igual si uno se pierde. De vuelta le llegan los toques de quien está frente al tablero, con
 * un número para no contarlos dos veces, y las señales que se mandan entre todos.
 */
export interface Foto extends Partida {
    /** Cada foto lleva un número más alto: una atrasada no pisa a la nueva. */
    n: number;
    /** Cuántas partidas van en esta sala. */
    vez: number;
    /** Quiénes juegan, por puesto, y quién de ellos está frente al tablero. */
    gente: number[]; tablero: number;
    /** El último toque contado, y de quién: hasta que aparece aquí, se repite. */
    visto: number; de: number;
    /** Lo último que pasó, para que todos lo vean y lo oigan: su número y si fue una chispa. */
    suceso: number; chispa: boolean;
}
export const SENALES = ["¿Cómo dijiste?", "Ya, listo", "Espera un poco", "No tengo eso"] as const;
export interface Toque { vez: number; casa: number; intento: number; id: number; modulo: number; cual: number }
export interface Senal { id: number; de: number; cual: number }

const FASES: Fase[] = ["jugando", "casa", "tiempo", "fin"];
const entero = (x: unknown, a: number, b: number): x is number => typeof x === "number" && Number.isInteger(x) && x >= a && x <= b;
const leer = (t: string, letra: string, largo: number, cuantos: number): unknown[] | null => {
    if (t[0] !== letra || t.length > largo) return null;
    try { const a: unknown = JSON.parse(t.slice(1)); return Array.isArray(a) && a.length === cuantos ? a : null; } catch { return null; }
};

export const empacar = (f: Foto): string => `E${JSON.stringify([f.n, f.vez, f.semilla, RITMOS.findIndex((r) => r.valor === f.ritmo), f.casa, f.intento, FASES.indexOf(f.fase), f.avance, Math.round(f.queda), Math.round(f.usado), f.chispas, f.gente, f.tablero, f.visto, f.de, f.suceso, f.chispa ? 1 : 0])}`;
export function desempacar(t: string): Foto | null {
    const a = leer(t, "E", 400, 17); if (!a) return null;
    const [n, vez, semilla, ritmo, casa, intento, fase, avance, queda, usado, chispas, gente, tablero, visto, de, suceso, chispa] = a;
    if (!entero(n, 0, 1e9) || !entero(vez, 1, 1e6) || !entero(semilla, 0, 0xffffffff) || !entero(ritmo, 0, RITMOS.length - 1) || !entero(casa, 0, CASAS.length - 1) || !entero(intento, 0, 1e4) || !entero(fase, 0, 3)) return null;
    if (!Array.isArray(avance) || avance.length !== CASAS[casa]!.length || !avance.every((x) => entero(x, 0, 255))) return null;
    if (!entero(queda, 0, 1e6) || !entero(usado, 0, 1e8) || !entero(chispas, 0, 1e5) || !Array.isArray(gente) || !gente.length || gente.length > 4 || !gente.every((x) => entero(x, 0, 7)) || new Set(gente).size !== gente.length || !entero(tablero, 0, 7) || !gente.includes(tablero)) return null;
    if (!entero(visto, 0, 1e9) || !entero(de, 0, 7) || !entero(suceso, 0, 1e9) || !entero(chispa, 0, 1)) return null;
    return { n, vez, semilla, ritmo: RITMOS[ritmo]!.valor, casa, intento, fase: FASES[fase]!, avance: avance as number[], queda, usado, chispas, gente: gente as number[], tablero, visto, de, suceso, chispa: chispa === 1 };
}
export const empacarToque = (t: Toque): string => `T${JSON.stringify([t.vez, t.casa, t.intento, t.id, t.modulo, t.cual])}`;
export function desempacarToque(t: string): Toque | null {
    const a = leer(t, "T", 80, 6); if (!a) return null;
    const [vez, casa, intento, id, modulo, cual] = a;
    return entero(vez, 1, 1e6) && entero(casa, 0, CASAS.length - 1) && entero(intento, 0, 1e4) && entero(id, 1, 1e9) && entero(modulo, 0, 4) && entero(cual, 0, 15) ? { vez, casa, intento, id, modulo, cual } : null;
}
export const empacarSenal = (s: Senal): string => `S${JSON.stringify([s.id, s.de, s.cual])}`;
export function desempacarSenal(t: string): Senal | null {
    const a = leer(t, "S", 40, 3); if (!a) return null;
    const [id, de, cual] = a;
    return entero(id, 1, 1e9) && entero(de, 0, 7) && entero(cual, 0, SENALES.length - 1) ? { id, de, cual } : null;
}
