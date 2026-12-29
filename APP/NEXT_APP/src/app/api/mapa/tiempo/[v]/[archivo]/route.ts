import { CAPAS } from "@/modules/mapa/capas";
import { binarioDe } from "@/modules/mapa/servidor/binario";
import { tiempoDe } from "@/modules/mapa/servidor/estado";
import { vacia } from "@/modules/mapa/servidor/respuesta";

export const dynamic = "force-dynamic";

/** Una capa del pronóstico a una hora, «viento-0.gz». Termina en .gz para que Cloudflare la guarde: una versión no cambia nunca. */
export async function GET(_req: Request, { params }: { params: Promise<{ v: string; archivo: string }> }) {
    const { v, archivo } = await params, m = /^([a-z]+)-(0|[1-9]\d?)\.gz$/.exec(archivo), capa = m && CAPAS.find((c) => c.k === m[1]);
    if (!/^\d{10}-\d{3}$/.test(v) || !capa) return vacia(400);
    const t = await tiempoDe(v), b = t && (await binarioDe(t, capa, Number(m[2]))); if (!b) return vacia(404);
    return new Response(new Uint8Array(b), { headers: { "Content-Type": "application/gzip", "Cache-Control": "public, max-age=86400, immutable", "X-Content-Type-Options": "nosniff" } });
}
