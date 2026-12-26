import { NextResponse } from "next/server";
import { getIndicePrograma } from "@/modules/pulse/lib/radar-service";

export const dynamic = "force-dynamic";

/** Los nombres que sugiere el buscador del radar. Se filtran en el navegador: lo que se va escribiendo no llega aquí. */
export async function GET() {
    try {
        return NextResponse.json({ programas: await getIndicePrograma() }, { headers: { "Cache-Control": "public, max-age=21600, s-maxage=43200" } });
    } catch {
        return NextResponse.json({ error: "La lista no está disponible ahora." }, { status: 503, headers: { "Cache-Control": "no-store" } });
    }
}
