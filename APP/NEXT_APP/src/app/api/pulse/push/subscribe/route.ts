import { NextRequest, NextResponse } from "next/server";
import { leerSuscripcion } from "@/lib/push";
import { leerPreferencias } from "@/modules/pulse/lib/avisos";
import { getPulseNewsCached } from "@/modules/pulse/lib/news-service";
import { guardarSuscripcion } from "@/modules/pulse/lib/push-service";
import { fallo, leerPedido } from "../comun";

export const runtime = "nodejs";

/** Activa los avisos en este navegador o cambia sus preferencias. */
export async function POST(request: NextRequest) {
  try {
    const d = await leerPedido(request);
    if (d instanceof NextResponse) return d;
    const s = leerSuscripcion(d.subscription), prefs = leerPreferencias(d.prefs);
    if (!s) return NextResponse.json({ error: "Suscripción inválida." }, { status: 400 });
    const notas = await getPulseNewsCached().then((x) => x.valor, () => []);
    if ((await guardarSuscripcion(s, prefs, notas)) === "lleno") return NextResponse.json({ error: "No hay cupo para más avisos." }, { status: 503 });
    return NextResponse.json({ success: true, prefs });
  } catch (e) { return fallo("activar", e); }
}
