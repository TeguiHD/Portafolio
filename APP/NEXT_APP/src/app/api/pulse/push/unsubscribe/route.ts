import { NextRequest, NextResponse } from "next/server";
import { quitarSuscripcion } from "@/modules/pulse/lib/push-service";
import { fallo, leerPedido } from "../comun";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const d = await leerPedido(request);
    if (d instanceof NextResponse) return d;
    if (typeof d.endpoint !== "string" || !d.endpoint || d.endpoint.length > 600) return NextResponse.json({ error: "Dirección inválida." }, { status: 400 });
    await quitarSuscripcion(d.endpoint);
    return NextResponse.json({ success: true });
  } catch (e) { return fallo("desactivar", e); }
}
