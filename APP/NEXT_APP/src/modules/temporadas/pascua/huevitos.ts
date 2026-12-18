/**
 * La búsqueda de huevitos de Pascua: uno escondido en cada una de cinco páginas. Lo encontrado se guarda por año en
 * `localStorage["pascua-<año>"]` (lista de rutas). Sin almacenamiento, la cuenta vive en memoria mientras dure la visita.
 */

export interface Escondite {
    ruta: string;
    /** Selector de un elemento ya posicionado de esa página, donde va el huevito. */
    ancla: string;
    /** Dónde va dentro del ancla (insets de CSS). */
    lugar: { top?: string; right?: string; bottom?: string; left?: string };
    /** Color del cascarón. */
    color: string;
}

export const ESCONDITES: readonly Escondite[] = [
    { ruta: "/", ancla: "#rincones", lugar: { top: "9%", right: "5%" }, color: "#c4b5fd" },
    { ruta: "/juegos", ancla: "#como-funciona", lugar: { top: "14%", right: "6%" }, color: "#86efac" },
    { ruta: "/herramientas", ancla: ".ht-destacadas", lugar: { top: "-6px", right: "0" }, color: "#f9a8d4" },
    { ruta: "/blog", ancla: "#radar", lugar: { bottom: "9%", left: "5%" }, color: "#93c5fd" },
    { ruta: "/sobre-mi", ancla: "#trayectoria", lugar: { top: "12%", right: "6%" }, color: "#fde68a" },
];

export const TOTAL = ESCONDITES.length;

/** Se emite en `window` al encontrar un huevito: el pie actualiza la cuenta. */
export const HALLAZGO = "pascua:hallazgo";

const memoria = new Map<number, string[]>();
const validas = new Set(ESCONDITES.map((e) => e.ruta));

/** Las rutas donde ya se encontró el huevito ese año, en el orden en que se encontraron. */
export function encontrados(anio: number): string[] {
    try {
        const lista: unknown = JSON.parse(localStorage.getItem(`pascua-${anio}`) ?? "[]");
        if (Array.isArray(lista)) return lista.filter((r): r is string => typeof r === "string" && validas.has(r));
        return [];
    } catch {
        return memoria.get(anio) ?? [];
    }
}

/** Anota el huevito de esa ruta y devuelve cuántos van ese año. Una ruta sin huevito no cuenta. */
export function marcar(anio: number, ruta: string): number {
    const lista = encontrados(anio);
    if (validas.has(ruta) && !lista.includes(ruta)) lista.push(ruta);
    memoria.set(anio, lista);
    try { localStorage.setItem(`pascua-${anio}`, JSON.stringify(lista)); } catch { /* sin almacenamiento: queda en memoria */ }
    return lista.length;
}
