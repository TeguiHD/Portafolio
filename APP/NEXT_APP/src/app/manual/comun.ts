import { headers } from "next/headers";
import { compartir } from "@/lib/seo/compartir";
import { SITE_URL } from "@/lib/seo/metadata";

/** Lo que cambia por visita: el nonce y la dirección de la imagen para compartir. */
export async function datos(ruta: string, titulo: string, descripcion: string) {
    const imagen = compartir({ titulo, descripcion, ruta, tarjeta: "manual" }).openGraph?.images, uno = Array.isArray(imagen) && typeof imagen[0] === "object" && "url" in imagen[0] ? String(imagen[0].url) : "/tarjetas/manual.jpg";
    return { nonce: (await headers()).get("x-nonce") ?? "", sitio: SITE_URL, tarjeta: new URL(uno, SITE_URL).href };
}
export const pagina = (html: string) => new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-cache" } });
