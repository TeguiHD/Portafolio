import { base } from "@/modules/mapa/servidor/estado";
import { numeros, vacia } from "@/modules/mapa/servidor/respuesta";

export const dynamic = "force-dynamic";
const SEMANA = "public, max-age=604800";

/** Una tesela vectorial del fondo propio (OpenStreetMap, ODbL), en .gz como viene en el archivo. 404 fuera de los niveles o de la cuadrícula; 204 donde no hay nada. */
export async function GET(_req: Request, { params }: { params: Promise<{ z: string; x: string; y: string }> }) {
    const n = numeros(await params, "gz"); if (!n) return vacia(404);
    let t: Buffer | null | undefined;
    try { t = await (await base()).tesela(...n); } catch (e) { console.error("[mapa] fondo:", e instanceof Error ? e.message : "falla"); return vacia(503); }
    // Un 404 no se guarda: esa tesela puede llegar con el próximo despliegue, y una capa de peligro vacía se lee como «aquí no hay».
    if (!t) return t === null ? vacia(204, SEMANA) : vacia(404);
    return new Response(new Uint8Array(t), { headers: { "Content-Type": "application/gzip", "Cache-Control": SEMANA, "X-Content-Type-Options": "nosniff" } });
}
