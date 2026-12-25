import { sinTildes } from "@/modules/admin/buscar/consulta";

export interface Herramienta {
    id: string; slug: string; name: string; description: string | null; icon: string | null; category: string | null;
    isPublic: boolean; isActive: boolean;
    stats: { views: number; uses: number; downloads: number; total: number };
}
export type Visibilidad = "public" | "private" | "disabled";
export type Orden = "sitio" | "usos" | "vistas" | "nombre" | "sin-uso";

export const visibilidad = (t: Pick<Herramienta, "isActive" | "isPublic">): Visibilidad => (!t.isActive ? "disabled" : t.isPublic ? "public" : "private");

/** De cada cien que la abren, cuántos la usan. Sin visitas no hay tasa. */
export const tasa = (t: Herramienta): number | null => (t.stats.views > 0 ? (t.stats.uses / t.stats.views) * 100 : null);

const COMPARA: Record<Exclude<Orden, "sitio">, (a: Herramienta, b: Herramienta) => number> = {
    usos: (a, b) => b.stats.uses - a.stats.uses || b.stats.views - a.stats.views,
    vistas: (a, b) => b.stats.views - a.stats.views || b.stats.uses - a.stats.uses,
    nombre: (a, b) => a.name.localeCompare(b.name, "es"),
    // Las que nadie usa primero; entre ellas, las que más se abren: ahí algo no se entiende.
    "sin-uso": (a, b) => a.stats.uses - b.stats.uses || b.stats.views - a.stats.views,
};

/** Cada palabra tiene que estar en el nombre, la dirección, la descripción o la categoría, con o sin tildes. */
export function filtrar(l: Herramienta[], { busca, ver, orden }: { busca: string; ver: Visibilidad | "todas"; orden: Orden }): Herramienta[] {
    const palabras = sinTildes(busca).split(/\s+/).filter(Boolean);
    const quedan = l.filter((t) => {
        if (ver !== "todas" && visibilidad(t) !== ver) return false;
        const en = sinTildes(`${t.name} ${t.slug} ${t.slug.replace(/-/g, " ")} ${t.description ?? ""} ${t.category ?? ""}`);
        return palabras.every((p) => en.includes(p));
    });
    return orden === "sitio" ? quedan : quedan.sort(COMPARA[orden]);
}
