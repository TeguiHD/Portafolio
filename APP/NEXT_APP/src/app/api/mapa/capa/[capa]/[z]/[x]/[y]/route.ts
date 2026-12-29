import { archivo, ARCHIVOS } from "@/modules/mapa/servidor/estado";
import { vacia } from "@/modules/mapa/servidor/respuesta";

export const dynamic = "force-dynamic";
const SEMANA = "public, max-age=604800";

/** Una tesela de una capa del terreno: PNG con paleta en las mallas, vectorial en .gz en las zonas. De dónde sale cada una: src/modules/mapa/capas/terreno.json. */
export async function GET(_req: Request, { params }: { params: Promise<{ capa: string; z: string; x: string; y: string }> }) {
    const p = await params, partes = [p.z, p.x, p.y], forma = Object.hasOwn(ARCHIVOS, p.capa) ? ARCHIVOS[p.capa] : undefined;
    if (!forma || !partes.every((s) => /^(0|[1-9]\d{0,5})$/.test(s))) return vacia(404, SEMANA);
    const [z, x, y] = partes.map(Number) as [number, number, number];
    let t: Buffer | null | undefined;
    try { t = await (await archivo(p.capa)).tesela(z, x, y); } catch (e) { console.error(`[mapa] ${p.capa}:`, e instanceof Error ? e.message : "falla"); return vacia(503); }
    if (!t) return vacia(t === null ? 204 : 404, SEMANA);
    return new Response(new Uint8Array(t), { headers: { "Content-Type": forma === "png" ? "image/png" : "application/gzip", "Cache-Control": SEMANA, "X-Content-Type-Options": "nosniff" } });
}
