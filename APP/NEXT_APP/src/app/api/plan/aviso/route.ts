import type { NextRequest } from "next/server";
import { abrirClave } from "@/lib/ia-propia/claves.server";
import { logger } from "@/lib/logger";
import { anotarAviso } from "@/lib/plan/ajustes.server";
import { firmaBuena } from "@/lib/plan/firma";
import { bien, leerCuerpo, mal } from "@/lib/plan/http";
import { atenderAviso } from "@/lib/plan/suscripciones.server";

export const dynamic = "force-dynamic";
/**
 * Los avisos de Mercado Pago. Con la firma mala no se toca nada; con la buena, el aviso solo dice qué consultar: el dato se pide a su API.
 * Un error hace que lo manden de nuevo, y repetir uno es inofensivo.
 */
export async function POST(request: NextRequest) {
    const q = request.nextUrl.searchParams, id = q.get("data.id"), secreto = await abrirClave("mercadopago-avisos");
    if (!secreto) return mal(404, "No existe.");
    if (!firmaBuena(request.headers.get("x-signature"), request.headers.get("x-request-id"), id, secreto)) { anotarAviso(false); logger.warn("[plan] Llegó un aviso con la firma mala"); return mal(401, "Firma no válida."); }
    anotarAviso(true);
    const d = await leerCuerpo(request, 20_000), tipo = q.get("type") ?? (typeof d?.type === "string" ? d.type : "");
    if (!id || !/^[\w-]{1,80}$/.test(id)) return bien();
    const r = await atenderAviso(tipo, id); return r === "caida" ? mal(503, "Reintentar.") : bien({ r });
}
