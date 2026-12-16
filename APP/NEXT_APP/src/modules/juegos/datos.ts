import { ORIGEN_JUEGOS, type Juego } from "@/lib/juegos";
import type { JsonLdObject } from "@/lib/seo/schemas";
import { SITE_URL } from "@/lib/seo/metadata";

/** Ancho y alto de cada captura en public/juegos (la grande; la de 640 px tiene la misma proporción). */
export const CAPTURA: Record<Juego["slug"], [number, number]> = { openttd: [1280, 800], freedoom: [1280, 960] };

export const FUENTES_JUEGOS = `${ORIGEN_JUEGOS}/fuentes/`;

/** Los datos estructurados de un juego: gratis, en español y en el navegador. */
export function videoGameSchema(j: Juego): JsonLdObject {
    const url = `${SITE_URL}/juegos/${j.slug}`;
    return {
        "@context": "https://schema.org",
        "@type": "VideoGame",
        "@id": `${url}#juego`,
        name: j.nombre,
        description: j.descripcion,
        url,
        image: `${SITE_URL}/juegos/${j.slug}.avif`,
        inLanguage: "es",
        genre: j.genero,
        playMode: "SinglePlayer",
        gamePlatform: ["Navegador web", "Computador", "Tablet", "Teléfono"],
        applicationCategory: "Game",
        operatingSystem: "Cualquiera con un navegador actual",
        isAccessibleForFree: true,
        offers: { "@type": "Offer", price: "0", priceCurrency: "CLP" },
        author: { "@type": "Organization", name: j.licencias[0].proyecto.replace(/ [\d.]+$/, ""), url: j.licencias[0].sitio },
    };
}
