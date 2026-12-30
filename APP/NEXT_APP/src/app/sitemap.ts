import type { MetadataRoute } from "next";
import { TOOLS_SEO } from "@/lib/seo/tools-content";
import { SITE_URL } from "@/lib/seo/metadata";
import { SERVICIOS } from "@/lib/servicios";
import { JUEGOS } from "@/lib/juegos";
import { CASOS_IA } from "@/lib/ia";
import { LINEAS } from "@/lib/investigacion";
import { ACTUALIZADA, RUTA_3D } from "@/modules/taller3d/datos";
import { RUTA_DECISIONES } from "@/lib/decisiones";
import { FALLAS, RUTA_FALLAS, RUTA_INCIDENTS } from "@/lib/fallas";
import { RUTA_MANUAL, rutaFicha, SOLO_OFICIAL } from "@/modules/manual/documento";
import { FICHAS } from "@/modules/manual/fichas";
import { seIndexa } from "@/lib/indice/buscadores";
import { CATEGORIAS, CORREO, EDICION, RUTA, categoriaPorId } from "@/lib/indice/datos";

export default function sitemap(): MetadataRoute.Sitemap {
    // Use editorial dates only when a significant content update is known.
    const publicRefresh = new Date("2026-09-06");

    const core: MetadataRoute.Sitemap = [
        { url: SITE_URL, lastModified: publicRefresh, changeFrequency: "monthly", priority: 1.0 },
        {
            url: `${SITE_URL}/herramientas`,
            changeFrequency: "weekly",
            priority: 0.9,
        },
        { url: `${SITE_URL}/blog`, changeFrequency: "weekly", priority: 0.6 },
        { url: `${SITE_URL}/ar`, lastModified: publicRefresh, changeFrequency: "monthly", priority: 0.6 },
        {
            url: `${SITE_URL}/sobre-mi`,
            changeFrequency: "monthly",
            priority: 0.7,
        },
        // El estudio detrás de cada parte del sitio (24-11-2026).
        { url: `${SITE_URL}/como-se-hizo`, lastModified: new Date("2026-12-27"), changeFrequency: "monthly", priority: 0.7 },
        // Lo que ha fallado, y la portada en inglés (27-12-2026).
        ...[RUTA_FALLAS, "/en", RUTA_INCIDENTS].map((ruta) => ({ url: `${SITE_URL}${ruta}`, lastModified: new Date(FALLAS[0]!.fecha), changeFrequency: "monthly" as const, priority: 0.7 })),
        // Qué se comparó, qué se midió y qué costó cada decisión (27-12-2026).
        { url: `${SITE_URL}${RUTA_DECISIONES}`, lastModified: new Date("2026-12-28"), changeFrequency: "monthly", priority: 0.7 },
        { url: `${SITE_URL}/emergencia`, lastModified: new Date("2026-12-29"), changeFrequency: "monthly", priority: 0.8 },
        { url: `${SITE_URL}/emergencia/kit`, lastModified: new Date("2026-12-29"), changeFrequency: "monthly", priority: 0.8 },
        { url: `${SITE_URL}${RUTA_MANUAL}`, lastModified: new Date("2026-12-29"), changeFrequency: "monthly", priority: 0.8 },
        ...["comida", "frases"].map((id) => ({ url: `${SITE_URL}${rutaFicha(id)}`, lastModified: new Date("2026-12-30"), changeFrequency: "monthly" as const, priority: 0.7 })),
        ...SOLO_OFICIAL.map((o) => ({ url: `${SITE_URL}${rutaFicha(o.id)}`, lastModified: new Date("2026-12-30"), changeFrequency: "monthly" as const, priority: 0.6 })),
        ...FICHAS.filter((f) => !f.borrador).map((f) => ({ url: `${SITE_URL}${rutaFicha(f.id)}`, lastModified: new Date(f.revisada), changeFrequency: "monthly" as const, priority: 0.7 })),
        { url: `${SITE_URL}/eclipse`, lastModified: new Date("2026-12-30"), changeFrequency: "weekly", priority: 0.9 },
        { url: `${SITE_URL}/planeta`, lastModified: new Date("2026-12-29"), changeFrequency: "monthly", priority: 0.8 },
        { url: `${SITE_URL}/mapa`, lastModified: new Date("2026-12-28"), changeFrequency: "hourly", priority: 0.8 },
        { url: `${SITE_URL}/laboratorio`, lastModified: new Date("2026-12-28"), changeFrequency: "monthly", priority: 0.7 },
        // La esquina 3D por dentro y la ruta para aprender (22-12-2026).
        { url: `${SITE_URL}${RUTA_3D}`, lastModified: new Date(ACTUALIZADA), changeFrequency: "monthly", priority: 0.7 },
        { url: `${SITE_URL}/contacto`, lastModified: new Date("2026-12-09"), changeFrequency: "yearly", priority: 0.5 },
    ];

    const tools: MetadataRoute.Sitemap = Object.values(TOOLS_SEO).map((entry) => ({
        url: `${SITE_URL}/herramientas/${entry.slug}`,
        lastModified: new Date(entry.lastModified),
        changeFrequency: "monthly" as const,
        priority: 0.8,
    }));

    // Páginas de servicio (22-11-2026): responden la pregunta de quien busca contratar.
    const servicios: MetadataRoute.Sitemap = [
        { url: `${SITE_URL}/servicios`, lastModified: new Date("2026-12-26"), changeFrequency: "monthly", priority: 0.8 },
        ...SERVICIOS.map((s) => ({ url: `${SITE_URL}/servicios/${s.slug}`, lastModified: new Date("2026-12-26"), changeFrequency: "monthly" as const, priority: 0.9 })),
    ];

    // Índice de la Web Chilena (jugada 4): el informe, su método, el revisor, los rankings y una ficha por institución.
    const medicion = new Date(EDICION.medidoHasta ?? "2026-11-23");
    const indice: MetadataRoute.Sitemap = [
        { url: `${SITE_URL}${RUTA}`, lastModified: medicion, changeFrequency: "monthly", priority: 0.9 },
        { url: `${SITE_URL}${RUTA}/metodologia`, lastModified: medicion, changeFrequency: "yearly", priority: 0.5 },
        { url: `${SITE_URL}${RUTA}/prensa`, lastModified: new Date(CORREO.despues), changeFrequency: "monthly", priority: 0.8 },
        { url: `${SITE_URL}${RUTA}/dmarc`, lastModified: new Date("2026-12-27"), changeFrequency: "monthly", priority: 0.8 },
        { url: `${SITE_URL}${RUTA}/revisa-tu-sitio`, lastModified: medicion, changeFrequency: "yearly", priority: 0.7 },
        ...CATEGORIAS.map((c) => ({ url: `${SITE_URL}${RUTA}/${c.ruta}`, lastModified: medicion, changeFrequency: "monthly" as const, priority: 0.7 })),
        ...EDICION.sitios.filter(seIndexa).map((x) => ({ url: `${SITE_URL}${RUTA}/${categoriaPorId(x.categoria)!.ruta}/${x.slug}`, lastModified: medicion, changeFrequency: "monthly" as const, priority: 0.4 })),
    ];

    const legal: MetadataRoute.Sitemap = [
        { url: `${SITE_URL}/privacidad`, changeFrequency: "yearly", priority: 0.3 },
        { url: `${SITE_URL}/terminos`, changeFrequency: "yearly", priority: 0.3 },
    ];

    // Juegos: los propios e Hypersomnia, desde JUEGOS.
    const juegos: MetadataRoute.Sitemap = [
        { url: `${SITE_URL}/juegos`, lastModified: new Date("2026-12-18"), changeFrequency: "monthly", priority: 0.7 },
        ...JUEGOS.map((j) => ({ url: `${SITE_URL}/juegos/${j.slug}`, lastModified: new Date("2026-12-18"), changeFrequency: "monthly" as const, priority: 0.7 })),
    ];

    // Casos de IA, desde CASOS_IA (las páginas de cada caso enlazan a las demás: cambian juntas).
    const ia: MetadataRoute.Sitemap = [
        { url: `${SITE_URL}/ia`, lastModified: new Date("2026-12-18"), changeFrequency: "monthly", priority: 0.7 },
        ...CASOS_IA.map((c) => ({ url: `${SITE_URL}/ia/${c.slug}`, lastModified: new Date("2026-12-18"), changeFrequency: "monthly" as const, priority: 0.7 })),
    ];

    // Investigación: la portada y las líneas abiertas. La reservada no va: pide una clave.
    const investigacion: MetadataRoute.Sitemap = ["/investigacion", ...LINEAS.map((l) => l.ruta)]
        .map((ruta) => ({ url: `${SITE_URL}${ruta}`, lastModified: new Date("2026-12-20"), changeFrequency: "monthly" as const, priority: 0.7 }));
    investigacion.push({ url: `${SITE_URL}/en/poisoning`, lastModified: new Date("2026-12-26"), changeFrequency: "monthly", priority: 0.7 });
    return [...core, ...servicios, ...indice, ...tools, ...juegos, ...ia, ...investigacion, ...legal];
}
