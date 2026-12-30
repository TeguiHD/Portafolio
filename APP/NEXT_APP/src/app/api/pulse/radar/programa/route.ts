import { NextResponse, type NextRequest } from "next/server";
import { huellaDe, origenLimite } from "@/lib/ip-uso";
import { checkRateLimit } from "@/lib/redis";
import { getFichaPrograma } from "@/modules/pulse/lib/radar-service";

export const runtime = "nodejs";
const CABECERAS = { "Cache-Control": "no-store" };
const no = (error: string, status: number, extra: Record<string, string> = {}) => NextResponse.json({ error }, { status, headers: { ...CABECERAS, ...extra } });

/**
 * `{ id }` (una clave del índice) o `{ q }` (un nombre escrito): las fallas y las versiones de ese programa. Va por POST para que
 * lo que alguien usa no quede escrito en la dirección, que es lo que anotan los registros de los servidores.
 */
export async function POST(request: NextRequest) {
    const sitio = request.headers.get("sec-fetch-site");
    if (sitio && sitio !== "same-origin") return no("Pedido no permitido.", 403);
    const propio = await checkRateLimit(`radar:${huellaDe(origenLimite(request.headers))}`, 30, 60);
    if (!propio.allowed) return no("Muchas búsquedas seguidas. Espera un minuto.", 429, { "Retry-After": String(propio.resetIn) });
    if (Number(request.headers.get("content-length") ?? 0) > 1000) return no("Ese nombre es muy largo.", 413);
    const d = await request.text().then((t) => (t.length > 1000 ? null : JSON.parse(t) as unknown)).catch(() => null);
    const { id, q } = (d && typeof d === "object" ? d : {}) as { id?: unknown; q?: unknown };
    if (typeof id !== "string" && typeof q !== "string") return no("Escribe el nombre de un programa.", 400);
    try {
        // Entre todas las visitas, 40 preguntas por minuto a la base europea: lo que ya se buscó hoy no cuenta.
        const ficha = await getFichaPrograma({ id: typeof id === "string" ? id.slice(0, 200) : null, q: typeof q === "string" ? q.slice(0, 200) : null }, async () => (await checkRateLimit("radar:afuera", 40, 60)).allowed);
        if (ficha === "espera") return no("Hay muchas búsquedas en este momento. Espera un minuto.", 429, { "Retry-After": "60" });
        return ficha ? NextResponse.json(ficha, { headers: CABECERAS }) : no("No reconocí ese nombre. Usa letras y números, entre 2 y 60.", 404);
    } catch {
        return no("Las fuentes no respondieron. Prueba en un rato.", 503);
    }
}
