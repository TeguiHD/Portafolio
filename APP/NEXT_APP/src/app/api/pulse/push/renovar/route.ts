import { NextRequest, NextResponse } from "next/server";
import { leerSuscripcion } from "@/lib/push";
import { renovarSuscripcion } from "@/modules/pulse/lib/push-service";
import { fallo, leerPedido } from "../comun";

export const runtime = "nodejs";

/** Lo llama el service worker cuando el navegador cambia la dirección de avisos por su cuenta. */
export async function POST(request: NextRequest) {
  try {
    const d = await leerPedido(request);
    if (d instanceof NextResponse) return d;
    const nueva = leerSuscripcion(d.nueva);
    if (!nueva || typeof d.anterior !== "string" || d.anterior.length > 600) return NextResponse.json({ error: "Suscripción inválida." }, { status: 400 });
    return NextResponse.json({ success: await renovarSuscripcion(d.anterior, nueva) });
  } catch (e) { return fallo("renovar", e); }
}
