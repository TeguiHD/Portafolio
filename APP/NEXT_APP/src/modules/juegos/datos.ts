import type { Juego, SlugJuego } from "@/lib/juegos";
import { portada } from "@/lib/portadas-juegos";
import type { JsonLdObject } from "@/lib/seo/schemas";
import { SITE_URL } from "@/lib/seo/metadata";

/** Ancho y alto de cada captura en public/juegos (la grande; las de 640 y 960 px tienen la misma proporción). */
export const CAPTURA: Partial<Record<SlugJuego, [number, number]>> = { "taca-taca": [1280, 720], "guerra-de-agua": [1280, 720], pool: [1280, 720], rayuela: [1280, 720], dudo: [1280, 720], carioca: [1280, 720], "se-corto-la-luz": [1280, 720], solitario: [1280, 720], garabato: [1280, 720], bachillerato: [1280, 720], "batalla-naval": [1280, 720], "cinco-letras": [1280, 720], "antes-o-despues": [1280, 720], "la-feria": [1280, 720], "turno-de-noche": [1280, 720], comuna: [1280, 720], pichanga: [1280, 720], volantines: [1280, 720], empalme: [1280, 720], colectivo: [1280, 720], gato: [1280, 720], "cuatro-en-linea": [1280, 720], ajedrez: [1280, 720], buscaminas: [1280, 720], sudoku: [1280, 720], damas: [1280, 720], reversi: [1280, 720], hypersomnia: [1280, 720] };

/** Los datos estructurados de un juego: gratis y en el navegador. Autor: el dueño del sitio, o el proyecto que lo hace. */
export function videoGameSchema(j: Juego): JsonLdObject {
    const url = `${SITE_URL}/juegos/${j.slug}`;
    const proyecto = j.creditos[0];
    return {
        "@context": "https://schema.org",
        "@type": "VideoGame",
        "@id": `${url}#juego`,
        name: j.nombre,
        description: j.descripcion,
        url,
        image: `${SITE_URL}${portada(j.slug)}`,
        inLanguage: j.tipo === "propio" ? "es" : "en",
        genre: j.genero,
        playMode: j.slug === "volantines" ? ["SinglePlayer", "MultiPlayer"] : j.multijugador ? ["SinglePlayer", "CoOp", "MultiPlayer"] : j.tipo === "propio" ? "SinglePlayer" : ["SinglePlayer", "MultiPlayer"],
        gamePlatform: j.tipo === "propio" ? ["Navegador web", "Computador", "Tablet", "Teléfono"] : ["Navegador web", "Computador"],
        applicationCategory: "Game",
        operatingSystem: "Cualquiera con un navegador actual",
        isAccessibleForFree: true,
        offers: { "@type": "Offer", price: "0", priceCurrency: "CLP" },
        author: j.tipo === "propio" || !proyecto
            ? { "@id": `${SITE_URL}/#person` }
            : { "@type": "Organization", name: proyecto.proyecto.replace(/ [\d.]+$/, ""), url: proyecto.sitio },
    };
}
