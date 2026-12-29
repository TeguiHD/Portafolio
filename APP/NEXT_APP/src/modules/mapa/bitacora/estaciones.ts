import { aTexto, type Periodo } from "../pagina/periodos";
import CAMBIOS from "./cambios.json" with { type: "json" };
import type { Clave } from "./lector";

/** Comunas donde la medición pasó de una estación a otra: desde qué año manda cada una. De las que no están, siempre fue la misma. */
const L = CAMBIOS as unknown as Partial<Record<Clave, Record<string, [number, number][]>>>;
const enAnio = (l: readonly [number, number][], anio: number) => (l.filter(([desde]) => desde <= anio).at(-1) ?? l[0]!)[1];
const anios = (p: Periodo) => { const a = Number(aTexto(p.de).slice(0, 4)), z = Number(aTexto(p.a).slice(0, 4)); return Array.from({ length: z - a + 1 }, (_, i) => a + i); };

/** Si los dos períodos no salen de las mismas estaciones. */
export function otraEstacion(k: Clave | undefined, comuna: number, a: Periodo, b: Periodo): boolean {
    const l = k && L[k]?.[comuna];
    if (!l) return false;
    const junta = (p: Periodo) => [...new Set(anios(p).map((y) => enAnio(l, y)))].sort().join();
    return junta(a) !== junta(b);
}
