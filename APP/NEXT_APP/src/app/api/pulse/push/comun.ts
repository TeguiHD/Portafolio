import { NextRequest, NextResponse } from "next/server";
import { claveUsoIp } from "@/lib/ip-uso";
import { ipCliente } from "@/lib/ip-cliente";
import { checkRateLimit } from "@/lib/redis";
import { hashIdentifier } from "@/lib/security.server";

/** Cuerpo chico y JSON, pedido desde el propio sitio y con un tope por conexión: nadie llena la base desde afuera. */
export async function leerPedido(request: NextRequest): Promise<Record<string, unknown> | NextResponse> {
  const sitio = request.headers.get("sec-fetch-site");
  if (sitio && sitio !== "same-origin") return NextResponse.json({ error: "Pedido no permitido." }, { status: 403 });
  const { allowed } = await checkRateLimit(`avisos:${hashIdentifier(claveUsoIp(ipCliente(request.headers)))}`, 30, 600);
  if (!allowed) return NextResponse.json({ error: "Demasiados cambios seguidos. Prueba en unos minutos." }, { status: 429 });
  const crudo = await request.text().catch(() => "");
  if (crudo.length > 4000) return NextResponse.json({ error: "Pedido demasiado grande." }, { status: 413 });
  try { const d: unknown = JSON.parse(crudo); if (d && typeof d === "object" && !Array.isArray(d)) return d as Record<string, unknown>; } catch { /* no era JSON */ }
  return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
}
export const fallo = (donde: string, e: unknown) => { console.error(`[Avisos] ${donde}:`, e); return NextResponse.json({ error: "No se pudo completar. Inténtalo de nuevo en un rato." }, { status: 500 }); };
