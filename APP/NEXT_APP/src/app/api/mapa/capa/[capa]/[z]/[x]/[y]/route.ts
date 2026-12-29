import { archivo, ARCHIVOS } from "@/modules/mapa/servidor/estado";
import { numeros, vacia } from "@/modules/mapa/servidor/respuesta";

export const dynamic = "force-dynamic";
const SEMANA = "public, max-age=604800";

/** Una tesela de una capa del terreno: PNG con paleta en las mallas, vectorial en .gz en las zonas. De dónde sale cada una: src/modules/mapa/capas/terreno.json. */
export async function GET(_req: Request, { params }: { params: Promise<{ capa: string; z: string; x: string; y: string }> }) {
    const p = await params, forma = Object.hasOwn(ARCHIVOS, p.capa) ? ARCHIVOS[p.capa] : undefined, n = forma && numeros(p, forma === "png" ? "png" : "gz");
    if (!n) return vacia(404);
    let t: Buffer | null | undefined;
    try { t = await (await archivo(p.capa)).tesela(...n); } catch (e) { console.error(`[mapa] ${p.capa}:`, e instanceof Error ? e.message : "falla"); return vacia(503); }
    // Un 404 no se guarda: esa tesela puede llegar con el próximo despliegue, y una capa de peligro vacía se lee como «aquí no hay».
    if (!t) return t === null ? vacia(204, SEMANA) : vacia(404);
    return new Response(new Uint8Array(t), { headers: { "Content-Type": forma === "png" ? "image/png" : "application/gzip", "Cache-Control": SEMANA, "X-Content-Type-Options": "nosniff" } });
}
