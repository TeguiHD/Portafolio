import type { Metadata } from "next";

/** El nombre del sitio: el mismo en los datos estructurados, al compartir y en la app instalada. */
export const MARCA = "devnico";

/** El título con el nombre del sitio, si cabe: Google corta cerca de los 60 caracteres y ya muestra el nombre arriba del resultado. */
export const conMarca = (titulo: string): string => (titulo.length + 13 <= 62 ? `${titulo} | devnico.cl` : titulo);

/** La descripción para el buscador: las primeras oraciones que caben antes de que Google corte. La primera va siempre, aunque sea larga. */
export function queQuepa(texto: string, tope = 160): string {
    if (texto.length <= tope) return texto;
    const oraciones = texto.split(/(?<=[.?!]) (?=[«¿¡A-ZÁÉÍÓÚÑ\d])/);
    let r = oraciones[0]!;
    for (const o of oraciones.slice(1)) { if (r.length + 1 + o.length > tope) break; r += ` ${o}`; }
    return r;
}

/** Sube cuando cambian las imágenes de `public/tarjetas` (las hace `scripts/tarjetas.mjs`): las redes guardan la anterior por su dirección. */
const VERSION = 3;

/**
 * Lo que se ve al pegar un enlace en WhatsApp, LinkedIn, X o un correo: el título, el texto y la imagen de esa página.
 * Next reemplaza `openGraph` entero (no lo mezcla con el del sitio), así que toda página que lo defina pasa por aquí. Las
 * imágenes van en JPEG de 1200 × 630: varias aplicaciones de mensajería no muestran AVIF.
 */
export function compartir({ titulo, descripcion, ruta, tarjeta, tipo = "website", idioma = "es_CL" }: { titulo: string; descripcion: string; ruta: string; tarjeta: string; tipo?: "website" | "article"; idioma?: "es_CL" | "en_US" }): Pick<Metadata, "openGraph" | "twitter"> {
    const imagen = { url: `/tarjetas/${tarjeta}.jpg?v=${VERSION}`, width: 1200, height: 630, type: "image/jpeg", alt: titulo };
    return {
        openGraph: { type: tipo, locale: idioma, siteName: MARCA, url: ruta, title: titulo, description: descripcion, images: [imagen] },
        twitter: { card: "summary_large_image", title: titulo, description: descripcion, images: [imagen] },
    };
}
