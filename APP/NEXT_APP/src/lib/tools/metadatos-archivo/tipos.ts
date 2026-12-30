import type { GrupoDato } from "../metadatos-foto";

/** Lo que un archivo cuenta sin que se vea al abrirlo. */
export interface Dato { nombre: string; valor: string; grupo: GrupoDato }
export interface Lectura {
    datos: Dato[];
    /** Dónde se grabó o se tomó, en grados. */
    lugar: { lat: number; lon: number } | null;
    /** Lo que sí se ve o se puede recuperar y la limpieza no toca: comentarios, hojas ocultas, texto borrado. */
    avisos: string[];
}
export const VACIA = (): Lectura => ({ datos: [], lugar: null, avisos: [] });
/** «danado»: no se entiende o viene cortado. «clave»: pide contraseña. «viejo»: un formato que no se sabe limpiar. */
export class NoSePuede extends Error { constructor(public readonly falla: "danado" | "clave" | "viejo") { super(falla); this.name = "NoSePuede"; } }
