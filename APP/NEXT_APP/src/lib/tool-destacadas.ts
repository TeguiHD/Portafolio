import { DEFAULT_TOOL_REGISTRY } from "./tool-registry";

/**
 * Las 6 destacadas de /herramientas (y la lista corta de la portada en el celular) cuando el uso real no alcanza para
 * ordenarlas: las de uso más amplio y las que no están en todas partes.
 */
export const DESTACADAS_RESPALDO = ["qr", "quitar-fondo", "comprimir-imagen", "claves", "metadatos", "impuestos"] as const;

/** Visitas distintas (IP con hash) en 30 días para que una herramienta entre a las destacadas por uso. */
export const UMBRAL_SESIONES = 5;

/**
 * Agentes de usuario que no son una persona en un navegador: navegadores sin interfaz, robots y clientes de línea de
 * comandos o de librerías. (Los navegadores automatizados que se hacen pasar por Chrome normal no registran: los
 * frena `navigator.webdriver` en el cliente.) «unknown» es lo que guarda la API cuando no llega ninguno.
 * Es una expresión de PostgreSQL (`~*`) y de JavaScript a la vez.
 */
export const AGENTES_AUTOMATIZADOS = "headless|playwright|puppeteer|selenium|bot|crawler|spider|curl|wget|python|go-http|java/|httpclient|okhttp|axios|node-fetch|undici|^unknown$";

const CUANTAS = 6;
const DIAS_NUEVA = 21;
const MAXIMO_NUEVAS = 3;

export interface Destacadas { slugs: string[]; porUso: boolean }

/**
 * Las que pasan el umbral van primero, por uso; los huecos se llenan con el respaldo y, si faltara (herramientas
 * ocultas en el panel), con el resto del catálogo en su orden. Solo si las 6 salen de datos se puede decir «las más usadas».
 */
export function elegirDestacadas(conteos: { slug: string; sesiones: number }[], publicas: string[]): Destacadas {
    const visibles = new Set(publicas);
    const porUso = [...conteos]
        .filter((c) => c.sesiones >= UMBRAL_SESIONES && visibles.has(c.slug))
        .sort((a, b) => b.sesiones - a.sesiones)
        .map((c) => c.slug);
    const slugs: string[] = [];
    for (const s of [...porUso, ...DESTACADAS_RESPALDO, ...publicas]) {
        if (slugs.length === CUANTAS) break;
        if (visibles.has(s) && !slugs.includes(s)) slugs.push(s);
    }
    return { slugs, porUso: porUso.length >= CUANTAS };
}

type Conteos = { slug: string; sesiones: number }[];

/**
 * Lector con memoria del ranking: las visitas que llegan a la vez comparten una sola consulta, un resultado vale
 * `vigencia` ms y, si la consulta falla (sin base), no se reintenta hasta pasados `espera` ms: antes cada visita esperaba
 * el plazo de la base dos veces seguidas. Nunca lanza: sin datos devuelve [] (va el orden de respaldo).
 */
export function crearLectorRanking(leer: () => Promise<Conteos>, { vigencia, espera }: { vigencia: number; espera: number }) {
    let guardado: { hasta: number; conteos: Conteos } | null = null;
    let enCurso: Promise<Conteos> | null = null;
    return async (): Promise<Conteos> => {
        if (guardado && guardado.hasta > Date.now()) return guardado.conteos;
        enCurso ??= leer()
            .then((conteos) => { guardado = { hasta: Date.now() + vigencia, conteos }; return conteos; })
            .catch(() => { guardado = { hasta: Date.now() + espera, conteos: [] }; return [] as Conteos; })
            .finally(() => { enCurso = null; });
        return enCurso;
    };
}

/** Las que llevan «Nueva»: las tres últimas publicadas, durante tres semanas. Marcar medio catálogo es no marcar ninguna. */
export function lasNuevas<T extends { slug: string; publicada?: string }>(registro: readonly T[], hoy: Date): string[] {
    const dias = (t: T) => (hoy.getTime() - new Date(t.publicada!).getTime()) / 86_400_000;
    return registro.filter((t) => t.publicada && dias(t) >= 0 && dias(t) <= DIAS_NUEVA)
        .sort((a, b) => b.publicada!.localeCompare(a.publicada!)).slice(0, MAXIMO_NUEVAS).map((t) => t.slug);
}

/** Las relacionadas de una herramienta que siguen visibles en el catálogo (una oculta en el panel no se sugiere). */
export function relacionadasDe(slug: string, publicas: string[]): string[] {
    const visibles = new Set(publicas);
    return (DEFAULT_TOOL_REGISTRY.find((t) => t.slug === slug)?.relacionadas ?? []).filter((s) => visibles.has(s));
}
