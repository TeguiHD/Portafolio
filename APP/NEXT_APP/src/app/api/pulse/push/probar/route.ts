import { NextRequest, NextResponse } from "next/server";
import { enviar } from "@/lib/push";
import { armarAviso, armarResumen } from "@/modules/pulse/lib/avisos";
import { getPulseNewsCached } from "@/modules/pulse/lib/news-service";
import { leerGuardada } from "@/modules/pulse/lib/push-service";
import { fallo, leerPedido } from "../comun";

export const runtime = "nodejs";

/** Un aviso de muestra, ahora, solo a quien lo pide: así se ve cómo llega antes de esperar uno de verdad. */
export async function POST(request: NextRequest) {
  try {
    const d = await leerPedido(request);
    if (d instanceof NextResponse) return d;
    const g = typeof d.endpoint === "string" && d.endpoint.length <= 600 ? await leerGuardada(d.endpoint) : null;
    if (!g) return NextResponse.json({ error: "Este navegador no tiene avisos activos." }, { status: 404 });
    const { valor: notas } = await getPulseNewsCached(), nota = notas.find((n) => (g.prefs.temas as string[]).includes(n.category));
    const carga = (g.prefs.ritmo === "diario" ? armarResumen(notas, g.prefs, new Date()) : null) ?? (nota ? armarAviso(nota) : { titulo: "Así llegan los avisos", cuerpo: "Este es de prueba.", url: "/blog", etiqueta: "prueba" });
    return (await enviar(g, carga, { horas: 1 })) === "ok" ? NextResponse.json({ success: true }) : NextResponse.json({ error: "El servicio de avisos de tu navegador no lo aceptó." }, { status: 502 });
  } catch (e) { return fallo("probar", e); }
}
