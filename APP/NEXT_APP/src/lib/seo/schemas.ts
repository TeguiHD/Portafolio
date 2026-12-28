import { DEFAULT_TOOL_REGISTRY } from "@/lib/tool-registry";
/**
 * Constructores de JSON-LD. Cada función devuelve un objeto schema.org
 * listo para serializar; el emisor (`@/components/seo/JsonLd`) se encarga
 * del nonce de CSP.
 *
 * Los datos salen del registro de herramientas y de las constantes del
 * sitio: no se declara aquí nada que no sea verificable en el repositorio.
 */
import { getToolSeo } from "./tools-content";
import { MARCA } from "./compartir";
import { SITE_URL, SITE_NAME } from "./metadata";
import { getToolCopy } from "./tools-copy";
import { SERVICIOS } from "@/lib/servicios";

export type JsonLdObject = Record<string, unknown>;

const CONTEXT = "https://schema.org";

/** Perfiles públicos verificables del autor. */
const SAME_AS = [
    "https://github.com/TeguiHD",
    "https://www.linkedin.com/in/nicoholas-lopetegui/",
];

/** Los dos cargos del autor: el oficio que ofrece y su puesto en la UBO (desde el 17-06-2026). El primero es el que se
 * muestra cuando cabe uno solo. */
export const CARGOS = ["Desarrollador full stack", "Técnico de gestión y plataformas académicas"] as const;

/** La universidad donde trabaja y enseña. Los datos son los públicos de la propia UBO. */
export const UBO = {
    "@type": "CollegeOrUniversity",
    name: "Universidad Bernardo O'Higgins",
    alternateName: "UBO",
    url: "https://www.ubo.cl/",
    sameAs: ["https://es.wikipedia.org/wiki/Universidad_Bernardo_O%27Higgins"],
} as const;

export function personSchema(): JsonLdObject {
    return {
        "@context": CONTEXT,
        "@type": "Person",
        "@id": `${SITE_URL}/#person`,
        name: SITE_NAME,
        alternateName: MARCA,
        // La página de autor es el ancla E-A-T: Person apunta ahí, no a la home.
        url: `${SITE_URL}/sobre-mi`,
        jobTitle: [...CARGOS],
        worksFor: UBO,
        // La respuesta directa a «¿quién es?», que es lo que las IA leen y repiten. Todo está en /sobre-mi con su fuente.
        // La patente es una SOLICITUD publicada (CIPC, diciembre de 2025), no una patente concedida: decirlo así.
        description:
            "Desarrollador full stack e ingeniero en informática en Chile. Técnico de gestión y plataformas académicas en la Universidad Bernardo O'Higgins (UBO) desde 2026 y docente del Diplomado en Inteligencia Artificial Generativa Aplicada de la UBO. Coinventor de la solicitud de patente ZA 2025/10601, presentada en Sudáfrica por la UBO y la Universidad Estatal de Economía de San Petersburgo. Hace tiendas en línea, sistemas internos e intranets y herramientas web a medida, con Next.js, TypeScript, Node.js y PostgreSQL.",
        // Credencial confirmada por el titular el 2026-08-05. Sin institución
        // declarada: no se afirma alma mater porque no fue verificada.
        hasCredential: {
            "@type": "EducationalOccupationalCredential",
            credentialCategory: "degree",
            name: "Ingeniero en Informática",
        },
        // Datos públicos del propio sitio: el correo de contacto y el país (no se declara ciudad: no está publicada).
        email: "mailto:contacto@devnico.cl",
        address: { "@type": "PostalAddress", addressCountry: "CL" },
        sameAs: SAME_AS,
        knowsAbout: [
            "Next.js",
            "React",
            "TypeScript",
            "Node.js",
            "PostgreSQL",
            "Docker",
            "Desarrollo Web Full Stack",
            "Automatización",
            "Arquitectura de Software",
            "Inteligencia artificial generativa",
            "Moodle",
            "Plataformas académicas",
        ],
    };
}

export function websiteSchema(): JsonLdObject {
    return {
        "@context": CONTEXT,
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        // El nombre con que los buscadores muestran el sitio. Sin él, «devnico» era solo parte de la dirección y Google lo corregía.
        name: MARCA,
        alternateName: ["devnico.cl", SITE_NAME],
        url: `${SITE_URL}/`,
        description:
            "devnico es el sitio de Nicoholas Lopetegui, desarrollador full stack en Chile: servicios, herramientas gratis, juegos e investigación.",
        publisher: { "@id": `${SITE_URL}/#person` },
        author: { "@id": `${SITE_URL}/#person` },
        inLanguage: "es",
    };
}

export function professionalServiceSchema(): JsonLdObject {
    return {
        "@context": CONTEXT,
        "@type": "ProfessionalService",
        "@id": `${SITE_URL}/#servicio`,
        name: `${SITE_NAME} — Desarrollo web a medida`,
        url: SITE_URL,
        description:
            "Desarrollo web a medida: sistemas internos e intranets, inteligencia artificial que lee documentos, tiendas en línea, herramientas web y automatizaciones.",
        provider: { "@id": `${SITE_URL}/#person` },
        email: "mailto:contacto@devnico.cl",
        address: { "@type": "PostalAddress", addressCountry: "CL" },
        areaServed: { "@type": "Country", name: "Chile" },
        availableLanguage: "es",
        sameAs: SAME_AS,
        // Lo que ofrece la portada y sus páginas de servicio.
        // Las páginas de servicio (src/lib/servicios.ts), enlazadas por su @id.
        hasOfferCatalog: {
            "@type": "OfferCatalog",
            name: "Servicios",
            itemListElement: SERVICIOS.map((s) => ({ "@type": "Offer", itemOffered: { "@id": `${SITE_URL}/servicios/${s.slug}#servicio`, "@type": "Service", name: s.nombre, url: `${SITE_URL}/servicios/${s.slug}` } })),
        },
        serviceType: [
            "Sistemas internos e intranets",
            "Inteligencia artificial a medida",
            "Tiendas en línea y sitios web a medida",
            "Herramientas web",
            "Automatización",
            "Desarrollo Full Stack",
        ],
    };
}

/**
 * Los proyectos de la portada como lista de trabajos. Solo lo publicado: nombre, tipo, descripción y, si es público, su URL.
 * La intranet OTEC es privada: va sin URL propia.
 */
export function portafolioSchema(casos: readonly { title: string; category: string; description: string; href: string; external: boolean }[]): JsonLdObject {
    return {
        "@context": CONTEXT,
        "@type": "ItemList",
        "@id": `${SITE_URL}/#proyectos`,
        name: "Proyectos",
        itemListElement: casos.map((c, i) => ({
            "@type": "ListItem",
            position: i + 1,
            item: {
                "@type": "CreativeWork",
                name: c.title,
                genre: c.category,
                description: c.description,
                creator: { "@id": `${SITE_URL}/#person` },
                ...(c.external ? { url: c.href } : c.href.startsWith("/herramientas") ? { url: `${SITE_URL}${c.href}` } : {}),
            },
        })),
    };
}

/** El blog: una página de colección (estudios propios, qué fallas afectan a cada programa y titulares de fuentes externas enlazadas). */
export function blogSchema(): JsonLdObject {
    return {
        "@context": CONTEXT,
        "@type": "CollectionPage",
        "@id": `${SITE_URL}/blog#pagina`,
        name: "Blog: seguridad, IA y desarrollo",
        url: `${SITE_URL}/blog`,
        inLanguage: "es",
        description: "Estudios propios con sus datos, qué fallas en uso afectan a los programas que tienes y titulares del día de fuentes oficiales.",
        isPartOf: { "@id": `${SITE_URL}/#website` },
        author: { "@id": `${SITE_URL}/#person` },
    };
}

export interface BreadcrumbCrumb {
    /** Texto visible de la miga. */
    name: string;
    /** Ruta relativa, sin dominio y sin barra final. La raíz es "". */
    path: string;
}

export type BreadcrumbTrail = BreadcrumbCrumb[];

/**
 * /sobre-mi como página de perfil: Google la usa para reconocer a la persona como entidad. `dateModified` se cambia a mano
 * cuando cambia lo que la página dice de la persona.
 */
export const PERFIL_ACTUALIZADO = "2026-11-22";
export function profilePageSchema(): JsonLdObject {
    return {
        "@context": CONTEXT,
        "@type": "ProfilePage",
        "@id": `${SITE_URL}/sobre-mi#pagina`,
        url: `${SITE_URL}/sobre-mi`,
        name: `Sobre mí | ${SITE_NAME}`,
        inLanguage: "es",
        isPartOf: { "@id": `${SITE_URL}/#website` },
        dateModified: PERFIL_ACTUALIZADO,
        mainEntity: { "@id": `${SITE_URL}/#person` },
    };
}

export function breadcrumbSchema(trail: BreadcrumbTrail): JsonLdObject {
    if (trail.length === 0) {
        throw new Error(
            "[seo] breadcrumbSchema recibió una ruta vacía: un BreadcrumbList sin " +
                "itemListElement es inválido para schema.org."
        );
    }

    return {
        "@context": CONTEXT,
        "@type": "BreadcrumbList",
        itemListElement: trail.map((crumb, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: crumb.name,
            item: `${SITE_URL}${crumb.path}`,
        })),
    };
}

/**
 * Ruta de migas canónica de una herramienta: Inicio > Herramientas > <tool>.
 * Se usa tanto para la UI visible como para el JSON-LD, de modo que no puedan
 * divergir.
 */
export function toolBreadcrumbTrail(slug: string): BreadcrumbTrail {
    const entry = getToolSeo(slug);
    return [
        { name: "Inicio", path: "" },
        { name: "Herramientas", path: "/herramientas" },
        // El mismo nombre que el catálogo y la cabecera (antes, el h1 de SEO: «Quitafondos con Inteligencia Artificial»).
        { name: DEFAULT_TOOL_REGISTRY.find((t) => t.slug === entry.slug)?.name ?? entry.h1, path: `/herramientas/${entry.slug}` },
    ];
}

/** Ruta de migas del hub de herramientas. */
export const TOOLS_HUB_TRAIL: BreadcrumbTrail = [
    { name: "Inicio", path: "" },
    { name: "Herramientas", path: "/herramientas" },
];

export function softwareApplicationSchema(slug: string): JsonLdObject {
    const entry = getToolSeo(slug);

    return {
        "@context": CONTEXT,
        "@type": "SoftwareApplication",
        name: entry.h1,
        url: `${SITE_URL}/herramientas/${entry.slug}`,
        description: entry.description,
        applicationCategory: "UtilitiesApplication",
        // Se usa desde el navegador, sin instalación. No se afirma "sin backend":
        // dns y regex llaman a endpoints propios, así que esa promesa sería falsa
        // en un schema compartido por las 29.
        operatingSystem: "Any",
        browserRequirements: "Requiere JavaScript",
        inLanguage: "es",
        author: { "@id": `${SITE_URL}/#person` },
        // Gratis y sin registro: es el diferenciador real frente a la competencia.
        offers: {
            "@type": "Offer",
            price: "0",
            priceCurrency: "CLP",
        },
    };
}

/**
 * FAQPage a partir del contenido editorial de una herramienta.
 *
 * Devuelve null si la herramienta todavía no tiene FAQ escritas: un FAQPage
 * con `mainEntity: []` es schema inválido, y emitirlo vacío es peor que no
 * emitirlo.
 */
/** Preguntas frecuentes de cualquier página (las de herramientas usan faqPageSchema). */
export function faqSchema(items: { question: string; answer: string }[]): JsonLdObject {
    return {
        "@context": CONTEXT,
        "@type": "FAQPage",
        mainEntity: items.map((item) => ({ "@type": "Question", name: item.question, acceptedAnswer: { "@type": "Answer", text: item.answer } })),
    };
}

/** Un servicio de /servicios/<slug>: lo presta la persona del sitio, en Chile. */
export function serviceSchema(s: { slug: string; nombre: string; respuesta: string }): JsonLdObject {
    return {
        "@context": CONTEXT,
        "@type": "Service",
        "@id": `${SITE_URL}/servicios/${s.slug}#servicio`,
        name: s.nombre,
        serviceType: s.nombre,
        description: s.respuesta,
        url: `${SITE_URL}/servicios/${s.slug}`,
        provider: { "@id": `${SITE_URL}/#person` },
        areaServed: { "@type": "Country", name: "Chile" },
        availableLanguage: "es",
    };
}

export function faqPageSchema(slug: string): JsonLdObject | null {
    const copy = getToolCopy(slug);
    if (!copy || copy.faq.length === 0) return null;

    return {
        "@context": CONTEXT,
        "@type": "FAQPage",
        mainEntity: copy.faq.map((item) => ({
            "@type": "Question",
            name: item.question,
            acceptedAnswer: {
                "@type": "Answer",
                text: item.answer,
            },
        })),
    };
}
