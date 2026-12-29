import { headers } from "next/headers";
import { compartir } from "@/lib/seo/compartir";
import { SITE_URL } from "@/lib/seo/metadata";
import { DESCRIPCION, documentoKit, RUTA_KIT, TITULO } from "@/modules/emergencia/kit/documento";

/** La lista base, igual para todos: lo que cada quien anota se queda en su equipo. Por visita cambian el nonce y los precios, que caducan. */
export async function GET(): Promise<Response> {
    const imagen = compartir({ titulo: TITULO, descripcion: DESCRIPCION, ruta: RUTA_KIT, tarjeta: "emergencia-kit" }).openGraph?.images, tarjeta = Array.isArray(imagen) && typeof imagen[0] === "object" && "url" in imagen[0] ? String(imagen[0].url) : "/tarjetas/emergencia-kit.jpg";
    const nonce = (await headers()).get("x-nonce") ?? "";
    return new Response(documentoKit({ nonce, sitio: SITE_URL, tarjeta: new URL(tarjeta, SITE_URL).href, hoy: new Date().toISOString().slice(0, 10) }), { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-cache" } });
}
