import type { Fuente } from "../tipos";

/** Cinco minutos en el navegador y en Cloudflare; si alguna fuente falla, uno, para que la recuperación se note luego. */
export const json = (cuerpo: unknown, fuentes: readonly Fuente[]) => jsonPor(cuerpo, fuentes.some((f) => f.falla) ? 60 : 300);
export const jsonPor = (cuerpo: unknown, segundos: number) => Response.json(cuerpo, { headers: { "Cache-Control": `public, max-age=${segundos}`, "X-Content-Type-Options": "nosniff" } });
export const vacia = (estado: number, cache = "no-store") => new Response(null, { status: estado, headers: { "Cache-Control": cache } });
/** Los tres números de una tesela. El último puede traer su extensión: Cloudflare guarda solo lo que termina en una conocida. */
export function numeros(p: { z: string; x: string; y: string }, ext: "gz" | "png"): [number, number, number] | null {
    const partes = [p.z, p.x, p.y.endsWith(`.${ext}`) ? p.y.slice(0, -ext.length - 1) : p.y];
    return partes.every((s) => /^(0|[1-9]\d{0,5})$/.test(s)) ? (partes.map(Number) as [number, number, number]) : null;
}
