import crudo from "./datos.json";

/** Las series de /investigacion/bofedal. Las arma scripts/estudio-bofedal/armar.mjs. */
export interface Fila { anio: number; verde: number | null; min: number | null; max: number | null; agua: number | null; riego: number | null }
export const FILAS: Fila[] = crudo.filas, SITIOS: { nombre: string; serie: (number | null)[] }[] = crudo.sitios;
export const INICIO = FILAS[0]!.anio, FIN = FILAS.at(-1)!.anio;
export const num = (v: number) => v.toLocaleString("es-CL", { maximumFractionDigits: 1 });
export const metros = (v: number) => `${num(v)} ${v === 1 ? "metro" : "metros"}`;

/** Un trazo por cada tramo seguido: donde falta el dato, la línea se corta en vez de inventarlo. */
export function trazo(valores: (number | null)[], y: (v: number) => number): string {
    return valores.map((v, i) => (v === null ? "" : `${valores[i - 1] == null ? "M" : "L"}${i} ${+y(v).toFixed(2)}`)).join("");
}
export const linea = (de: (f: Fila) => number | null, y: (v: number) => number) => trazo(FILAS.map(de), y);
/** El margen de cada año, un polígono por tramo seguido. */
export function banda(alto: number): string[] {
    const tramos: Fila[][] = [[]];
    for (const f of FILAS) if (f.min === null || f.max === null) tramos.push([]); else tramos.at(-1)!.push(f);
    return tramos.filter((t) => t.length > 1).map((t) => `M${t.map((f) => `${f.anio - INICIO} ${+(alto - f.max!).toFixed(1)}`).join("L")}L${[...t].reverse().map((f) => `${f.anio - INICIO} ${+(alto - f.min!).toFixed(1)}`).join("L")}Z`);
}
