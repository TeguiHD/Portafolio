import { buscarHerramientas } from "@/components/tools/buscar-herramientas";
import type { PublicToolCatalogEntry } from "@/lib/tool-registry";
import { buscar, palabras, type Entrada, type Preparada } from "./buscar";

const fichas = new WeakMap<Preparada[], { lista: PublicToolCatalogEntry[]; de: Map<PublicToolCatalogEntry, Entrada> }>();
/** Las entradas del sitio con la forma que entiende el buscador del catálogo. Se arman una vez por índice. El nombre de una institución pesa como sus otras palabras: si no, «sistema de inventario» traía tres servicios públicos. */
function comoFichas(l: Preparada[]) {
    let f = fichas.get(l);
    if (!f) {
        const de = new Map(l.map(({ e }) => { const de = e.g === "Índice web chilena"; return [{ name: de ? "" : e.t, slug: "", alias: de ? e.t : e.k, description: e.q ?? "", category: "" } as unknown as PublicToolCatalogEntry, e] as const; }));
        fichas.set(l, (f = { lista: [...de.keys()], de }));
    }
    return f;
}

/**
 * Lo que responde la lupa. Primero lo que calza con todas las palabras. Una frase entera casi nunca calza completa («me despidieron, cuánto me pagan»):
 * ahí responde el buscador del catálogo, que mira las palabras que más dicen, sobre todo el sitio. También perdona lo que se escribe como suena («finikito»).
 */
export function buscarEnSitio(l: Preparada[], consulta: string, cuantos = 24): Entrada[] {
    const entero = buscar(l, consulta, cuantos);
    if (entero.length || !consulta.trim()) return entero;
    const { lista, de } = comoFichas(l), ps = palabras(consulta), hay = buscarHerramientas(lista, consulta, 0.3).map((t) => de.get(t)!);
    // «No respira» o «inundación» ponen primero la emergencia. Si ninguna palabra la nombra va al final: «cambiar clave» no pregunta por la quebrada que «cambia de golpe».
    const urge = l.some((x) => x.ya.some((w) => ps.includes(w))) ? 1 : -1;
    return hay.sort((a, b) => urge * (Number(!!b.ya) - Number(!!a.ya))).slice(0, cuantos);
}
