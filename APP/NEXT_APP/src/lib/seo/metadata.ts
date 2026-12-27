import type { Metadata } from "next";
import { compartir } from "./compartir";
import { getToolSeo, TOOL_SEO_SLUGS } from "./tools-content";

export const SITE_URL = "https://devnico.cl";
export const SITE_NAME = "Nicoholas Lopetegui";
/** La cuenta sale del registro: escrita a mano, quedó en «29» cuando ya eran 33. */
export const OFERTA = `Sistemas internos, IA, tiendas en línea y herramientas web a medida. Además, ${TOOL_SEO_SLUGS.length} herramientas gratis y sin registro.`;

export function buildToolMetadata(slug: string): Metadata {
    const entry = getToolSeo(slug);
    const path = `/herramientas/${entry.slug}`;

    return {
        // absolute evita que el template "%s | Nicoholas Lopetegui" del root
        // empuje el title fuera del rango de 50-60 caracteres.
        title: { absolute: entry.title },
        description: entry.description,
        keywords: [entry.primaryKeyword, ...entry.secondaryKeywords],
        alternates: { canonical: path },
        ...compartir({ titulo: entry.title.replace(/ \| (Nicoholas Lopetegui|devnico(\.cl)?)$/, ""), descripcion: entry.description, ruta: path, tarjeta: `herramienta-${entry.slug}` }),
        robots: { index: true, follow: true },
    };
}
