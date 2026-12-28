import type { CasoIA } from "@/lib/ia";
import type { JsonLdObject } from "@/lib/seo/schemas";
import { SITE_URL } from "@/lib/seo/metadata";
import { portadaIA } from "@/lib/portadas-ia";

/** Ancho y alto de las capturas en public/ia (la grande; las de 640 y 960 px tienen la misma proporción). */
export const CAPTURA_IA: [number, number] = [1280, 720];

/** Los datos estructurados de un caso: una aplicación web gratis, hecha por el dueño del sitio. */
export function aplicacionSchema(c: CasoIA): JsonLdObject {
    const url = `${SITE_URL}/ia/${c.slug}`;
    return {
        "@context": "https://schema.org",
        "@type": "WebApplication",
        "@id": `${url}#app`,
        name: c.nombre,
        description: c.descripcion,
        url,
        image: `${SITE_URL}${portadaIA(c.slug)}`,
        inLanguage: "es",
        applicationCategory: "MultimediaApplication",
        operatingSystem: "Cualquiera con un navegador actual",
        browserRequirements: c.permiso === "microphone" ? "Micrófono (opcional) y WebAssembly" : c.permiso === "camera" ? "Cámara (opcional) y WebAssembly" : ["boleta", "colorea", "encuentra", "letra-chica"].includes(c.slug) ? "WebAssembly" : "WebAssembly y WebGL 2",
        isAccessibleForFree: true,
        offers: { "@type": "Offer", price: "0", priceCurrency: "CLP" },
        author: { "@id": `${SITE_URL}/#person` },
    };
}
