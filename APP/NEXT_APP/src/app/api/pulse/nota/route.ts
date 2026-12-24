import { NextRequest, NextResponse } from "next/server";
import { buscarNota, loEsencial, ultimasDeLaFuente } from "@/modules/pulse/lib/nota-service";

/**
 * Lo que la ficha del blog pide al abrirse. `?n=<clave>` responde al momento con lo último de la fuente; con `&leer=1`, lo
 * esencial del artículo, que puede tardar unos segundos la primera vez. La clave solo sirve para notas de la tanda actual.
 */
export async function GET(request: NextRequest) {
    const p = request.nextUrl.searchParams;
    try {
        const nota = await buscarNota(p.get("n") ?? "");
        if (!nota) return NextResponse.json({ error: "Esa nota ya no está en la tanda." }, { status: 404, headers: { "Cache-Control": "no-store" } });
        if (p.get("leer") !== "1") return NextResponse.json({ recientes: ultimasDeLaFuente(nota) }, { headers: { "Cache-Control": "public, max-age=300, s-maxage=600" } });
        const puntos = await loEsencial(nota);
        // Sin puntos no se guarda en el camino: la próxima visita puede tener más suerte.
        return NextResponse.json({ puntos }, { headers: { "Cache-Control": puntos.length ? "public, max-age=3600, s-maxage=86400" : "no-store" } });
    } catch {
        return NextResponse.json({ error: "No se pudo leer la nota." }, { status: 503, headers: { "Cache-Control": "no-store" } });
    }
}
