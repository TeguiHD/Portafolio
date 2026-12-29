import type { Fuente } from "../tipos";

/** Cinco minutos en el navegador y en Cloudflare; si alguna fuente falla, uno, para que la recuperación se note luego. */
export function json(cuerpo: unknown, fuentes: readonly Fuente[]) {
    return Response.json(cuerpo, { headers: { "Cache-Control": `public, max-age=${fuentes.some((f) => f.falla) ? 60 : 300}`, "X-Content-Type-Options": "nosniff" } });
}
export const vacia = (estado: number, cache = "no-store") => new Response(null, { status: estado, headers: { "Cache-Control": cache } });
