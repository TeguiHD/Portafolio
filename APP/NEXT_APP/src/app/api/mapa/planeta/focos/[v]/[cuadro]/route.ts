import { cuadro } from "@/modules/mapa/servidor/planeta";
import { vacia } from "@/modules/mapa/servidor/respuesta";

export const dynamic = "force-dynamic";

/** Los focos de calor de un cuadro del mundo. La versión va en la dirección: lo que hay en ella no cambia nunca. */
export async function GET(_: Request, { params }: { params: Promise<{ v: string; cuadro: string }> }) {
    const p = await params;
    const b = p.cuadro.endsWith(".gz") ? await cuadro(p.v, p.cuadro.slice(0, -3)) : null;
    if (!b) return vacia(404, "public, max-age=60");
    return new Response(new Uint8Array(b), { headers: { "Content-Type": "application/gzip", "Cache-Control": "public, max-age=604800, immutable", "X-Content-Type-Options": "nosniff" } });
}
