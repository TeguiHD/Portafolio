import { NextRequest, NextResponse } from "next/server";
import { climaDe } from "@/modules/pulse/lib/clima";
import { lugarPorNombre, lugarPorPunto, type Lugar } from "@/modules/pulse/lib/lugar";

const CIUDAD = "Santiago, Chile";
/** Lo más largo que se acepta como nombre de ciudad. */
const LARGO = 60;

const numero = (v: string | null, tope: number): number | null => { const n = v?.trim() ? Number(v) : NaN; return Math.abs(n) <= tope ? n : null; };

/**
 * Solo dos caminos: las coordenadas que da el navegador cuando la persona da permiso, o la ciudad que escribe. La dirección IP no se usa para
 * adivinar dónde está. Un nombre que no se conoce responde 404: no se cambia en silencio por Santiago.
 */
function lugarDe(p: URLSearchParams): Lugar | null {
    const la = numero(p.get("lat"), 90), lo = numero(p.get("lon"), 180);
    return la !== null && lo !== null ? lugarPorPunto(la, lo) : lugarPorNombre((p.get("city")?.trim() || CIUDAD).slice(0, LARGO));
}

export async function GET(request: NextRequest) {
    const p = request.nextUrl.searchParams, lugar = lugarDe(p);
    if (!lugar) return NextResponse.json({ error: "No encontré esa ciudad." }, { status: 404 });
    try {
        const data = await climaDe(lugar, process.env.MUNDO_DIR ?? "");
        if (!data) return NextResponse.json({ error: "No hay pronóstico para esta hora." }, { status: 503, headers: { "Cache-Control": "no-store" } });
        // La respuesta a una ubicación es de una sola persona: no pasa por la copia compartida.
        const compartida = !p.has("lat") && !p.has("lon");
        return NextResponse.json({ data, generatedAt: new Date().toISOString() }, { headers: { "Cache-Control": compartida ? "public, s-maxage=600, stale-while-revalidate=1800" : "private, no-store" } });
    } catch (e) {
        console.error("[clima]", e instanceof Error ? e.message : "falla");
        return NextResponse.json({ error: "No se pudo leer el pronóstico." }, { status: 500 });
    }
}
