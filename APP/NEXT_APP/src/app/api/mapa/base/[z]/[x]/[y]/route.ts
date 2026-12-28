import { base } from "@/modules/mapa/servidor/estado";
import { vacia } from "@/modules/mapa/servidor/respuesta";

export const dynamic = "force-dynamic";
const SEMANA = "public, max-age=604800";

/** Una tesela vectorial del fondo propio (OpenStreetMap, ODbL). 404 fuera de los niveles o de la cuadrícula; 204 donde no hay nada. */
export async function GET(_req: Request, { params }: { params: Promise<{ z: string; x: string; y: string }> }) {
    const p = await params, partes = [p.z, p.x, p.y]; if (!partes.every((s) => /^(0|[1-9]\d{0,5})$/.test(s))) return vacia(404, SEMANA);
    const [z, x, y] = partes.map(Number) as [number, number, number];
    let t: Buffer | null | undefined;
    try { t = await (await base()).tesela(z, x, y); } catch (e) { console.error("[mapa] fondo:", e instanceof Error ? e.message : "falla"); return vacia(503); }
    if (!t) return vacia(t === null ? 204 : 404, SEMANA);
    return new Response(new Uint8Array(t), { headers: { "Content-Type": "application/vnd.mapbox-vector-tile", "Content-Encoding": "gzip", "Cache-Control": SEMANA, "X-Content-Type-Options": "nosniff" } });
}
