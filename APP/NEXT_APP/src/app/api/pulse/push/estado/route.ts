import { NextRequest, NextResponse } from "next/server";
import { leerGuardada } from "@/modules/pulse/lib/push-service";
import { fallo, leerPedido } from "../comun";

export const runtime = "nodejs";

/** Las preferencias guardadas de este navegador (su dirección de avisos es secreta: solo él la conoce). */
export async function POST(request: NextRequest) {
  try {
    const d = await leerPedido(request);
    if (d instanceof NextResponse) return d;
    const g = typeof d.endpoint === "string" && d.endpoint.length <= 600 ? await leerGuardada(d.endpoint) : null;
    return NextResponse.json({ prefs: g?.prefs ?? null });
  } catch (e) { return fallo("estado", e); }
}
