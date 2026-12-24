import { enPalabras, type Canto, type Cierre, type Mesa, type Respuesta } from "./motor";

/** Lo que pasa en la mesa, en palabras: para leerlo y para quien juega con lector de pantalla. */
export type Modo = "bot" | "enlace" | "cacho";
export const BOTS = ["Don Lucho", "La Meche", "El Rulo", "Doña Pepa", "El Nacho"], COLORES = ["Verde", "Naranjo", "Azul", "Rosado", "Amarillo", "Morado"];
/** Los bots tienen nombre; por enlace, cada persona se reconoce por el color de su cacho. */
export const nombreDe = (modo: Modo, puesto: number, yo: number): string => (puesto === yo ? "Tú" : modo === "bot" ? BOTS[(puesto - 1) % BOTS.length]! : COLORES[puesto % COLORES.length]!);

export const relatarCanto = (quien: string, c: Canto): string => (quien === "Tú" ? `Cantaste ${enPalabras(c)}.` : `${quien} canta ${enPalabras(c)}.`);
export const relatarRespuesta = (quien: string, que: Respuesta): string => (quien === "Tú" ? (que === "duda" ? "Dudaste." : "Calzaste.") : `${quien} ${que === "duda" ? "duda" : "calza"}.`);
/** Cómo terminó la ronda. `corto` va en grande sobre la mesa. */
export function relatarCierre(c: Cierre, nombre: (p: number) => string, mesa: Mesa): { corto: string; largo: string } {
    const hay = `Había ${c.hay === 0 ? "cero" : c.hay}`, p = c.pierde ?? c.recupera!, tu = nombre(p) === "Tú";
    if (c.recupera !== null) return { corto: `${hay}, justo`, largo: `${hay}, justo lo cantado. ${tu ? "Recuperas un dado." : `${nombre(p)} recupera un dado.`}` };
    const fuera = mesa.dados[p] === 0; return { corto: hay, largo: `${hay}. ${tu ? (fuera ? "Pierdes tu último dado." : "Pierdes un dado.") : `${nombre(p)} pierde ${fuera ? "su último dado" : "un dado"}.`}` };
}
