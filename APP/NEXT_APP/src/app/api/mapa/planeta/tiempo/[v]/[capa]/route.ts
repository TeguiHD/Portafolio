import { capaDeTiempo } from "@/modules/mapa/servidor/planeta";
import { vacia } from "@/modules/mapa/servidor/respuesta";

export const dynamic = "force-dynamic";

/** Una capa del pronóstico mundial a una hora. La corrida va en la dirección: lo que hay en ella no cambia nunca. */
export async function GET(_: Request, { params }: { params: Promise<{ v: string; capa: string }> }) {
    const p = await params, b = await capaDeTiempo(p.v, p.capa);
    if (!b) return vacia(404, "public, max-age=60");
    return new Response(new Uint8Array(b), { headers: { "Content-Type": "application/gzip", "Cache-Control": "public, max-age=604800, immutable", "X-Content-Type-Options": "nosniff" } });
}
