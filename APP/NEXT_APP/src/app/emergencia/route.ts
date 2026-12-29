import { headers } from "next/headers";
import { compartir } from "@/lib/seo/compartir";
import { SITE_URL } from "@/lib/seo/metadata";
import { DESCRIPCION, documento, RUTA_EMERGENCIA, TITULO } from "@/modules/emergencia/documento";

/** Por visita solo cambia el nonce de la CSP; lo demás es fijo. Sin él, los dos guiones no correrían. */
export async function GET(): Promise<Response> {
    const imagen = compartir({ titulo: TITULO, descripcion: DESCRIPCION, ruta: RUTA_EMERGENCIA, tarjeta: "emergencia" }).openGraph?.images, tarjeta = Array.isArray(imagen) && typeof imagen[0] === "object" && "url" in imagen[0] ? String(imagen[0].url) : "/tarjetas/emergencia.jpg";
    const nonce = (await headers()).get("x-nonce") ?? "";
    return new Response(documento({ nonce, sitio: SITE_URL, tarjeta: new URL(tarjeta, SITE_URL).href }), { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-cache" } });
}
