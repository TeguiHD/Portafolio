import { tiempo, tiempoDe } from "@/modules/mapa/servidor/estado";
import { json, vacia } from "@/modules/mapa/servidor/respuesta";
import { binarioDe, CODIFICACIONES, type Codificacion } from "@/modules/mapa/servidor/binario";
import { serieDe } from "@/modules/mapa/servidor/tiempo";
import { CAPAS } from "@/modules/mapa/capas";

export const dynamic = "force-dynamic";

/**
 * Sin parámetros, la cabecera. Con `v` (la versión que trae la cabecera): `k` y `h` dan una capa a una hora en binario, `k` solo da todas
 * las horas, y `nodo` da el pronóstico de un punto de la malla. Una versión no cambia nunca; si ya no está, 404 y se pide otra cabecera.
 */
export async function GET(req: Request) {
    const q = new URL(req.url).searchParams, v = q.get("v"), k = q.get("k"), h = q.get("h"), nodo = q.get("nodo");
    if (v === null) { const d = await tiempo(); return d ? json(d, [d.fuente]) : vacia(503); }
    const capa = CAPAS.find((c) => c.k === k), entero = (x: string | null) => x !== null && /^\d{1,6}$/.test(x) ? Number(x) : null;
    if (!/^\d{10}-\d{3}$/.test(v) || (nodo === null ? !capa || (h !== null && entero(h) === null) : entero(nodo) === null)) return vacia(400);
    const t = await tiempoDe(v); if (!t) return vacia(404);
    const cabeceras = { "Cache-Control": "public, max-age=86400, immutable", "X-Content-Type-Options": "nosniff" };
    if (nodo !== null) { const s = serieDe(t, entero(nodo)!); return s ? Response.json(s, { headers: cabeceras }) : vacia(404); }
    const acepta = (req.headers.get("accept-encoding") ?? "").toLowerCase(), cod: Codificacion = CODIFICACIONES.find((c) => new RegExp(`(^|[ ,])${c}(?! *; *q=0(\\.0*)?( *,|$))`).test(acepta)) ?? "";
    const b = await binarioDe(t, capa!, entero(h), cod); if (!b) return vacia(404);
    return new Response(new Uint8Array(b), { headers: { ...cabeceras, "Content-Type": "application/octet-stream", Vary: "Accept-Encoding", ...(cod && { "Content-Encoding": cod }) } });
}
