/** Lo que el paso aparte deja escrito y la web entrega: cortes de ruta de los países que los publican con permiso de uso. */
import type { Minuto } from "../tipos";

export const SIN_CORTES = "Ahora no contesta ninguna fuente de cortes. No sabemos si hay caminos cerrados.";
export interface CorteDicho {
    id: string;
    e: "cerrado" | "a-medias";
    titulo: string; lugar: string; /** «Lo informa la DGT». */ de: string;
    /** Hora del aviso; null si la fuente no la da. */
    t: Minuto | null;
    nota: string; pais: string; enlace: string | null;
}
export interface CorteMundo extends CorteDicho { la: number; lo: number }
export interface Cortes {
    hecho: Minuto; /** Última lectura que resultó. */ hasta: Minuto | null;
    miradas: number; paises: string[]; /** Las que no contestan, por su nombre. */ caidas: string[];
    cerrados: number; aMedias: number; /** Obras, eventos y cierres de temporada: se cuentan aparte. */ obras: number; /** La fuente no da el punto. */ sinLugar: number;
    lista: CorteMundo[];
    /** Rutas y pasos hacia Chile, vistos por Argentina: es lo único de acá que hoy se puede contar. No todos traen un punto. */
    aChile: CorteDicho[];
}
export const ARCHIVO = "cortes.json";

const corto = (x: unknown, n = 300): x is string => typeof x === "string" && x.length <= n, entero = (x: unknown) => Number.isInteger(x) && (x as number) >= 0;
const bienDicho = (c: CorteDicho) => c && [c.id, c.titulo, c.lugar, c.de, c.nota, c.pais].every((s) => corto(s)) && (c.t === null || entero(c.t)) && (c.e === "cerrado" || c.e === "a-medias") && (c.enlace === null || (corto(c.enlace, 700) && c.enlace.startsWith("https://")));
/** Lo escrito por otro proceso se revisa entero antes de mandarlo a la página. */
export function leeCortes(t: string): Cortes {
    const x = JSON.parse(t) as Partial<Cortes>;
    const bien =
        [x.hecho, x.miradas, x.cerrados, x.aMedias, x.obras, x.sinLugar].every(entero) && (x.hasta === null || entero(x.hasta)) && [x.paises, x.caidas].every((l) => Array.isArray(l) && l.length <= 100 && l.every((s) => corto(s))) &&
        Array.isArray(x.lista) && x.lista.length <= 1000 &&
        x.lista.every((c) => bienDicho(c) && Math.abs(c.la) <= 90 && Math.abs(c.lo) <= 180) &&
        Array.isArray(x.aChile) && x.aChile.length <= 50 && x.aChile.every(bienDicho);
    if (!bien) throw new Error("archivo de cortes ilegible");
    return x as Cortes;
}
