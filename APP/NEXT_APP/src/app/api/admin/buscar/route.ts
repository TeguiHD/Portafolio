import { NextRequest, NextResponse } from "next/server";
import { faltaDosPasos } from "@/lib/politica-acceso.server";
import { verifySessionForApi } from "@/lib/auth/dal";
import { getUserEffectivePermissions } from "@/lib/permission-check";
import { hoyChile } from "@/modules/finance/fechas";
import { leerConsulta } from "@/modules/admin/buscar/consulta";
import { buscar } from "@/modules/admin/buscar/motor";

/** GET /api/admin/buscar?q= — lo mismo que la página Buscar, con los mejores cuatro de cada tipo. Cada tipo sale solo con el permiso de su sección. */
export async function GET(request: NextRequest) {
    const sesion = await verifySessionForApi();
    if (!sesion) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    if (await faltaDosPasos(sesion.user.mfaEnabled)) return NextResponse.json({ error: "Activa la verificación en dos pasos" }, { status: 403 });

    const q = (request.nextUrl.searchParams.get("q") ?? "").trim(), consulta = leerConsulta(q, hoyChile());
    if (q.length < 2) return NextResponse.json({ resultados: [] });
    try {
        const { id: userId, role } = sesion.user;
        const { hallazgos, cuenta, como } = await buscar({ userId, role, permisos: await getUserEffectivePermissions(userId, role), consulta });
        return NextResponse.json({ resultados: hallazgos, cuenta, como, dicho: consulta.dicho, palabras: consulta.palabras }, { headers: { "Cache-Control": "private, no-store" } });
    } catch (error) {
        console.error("[Buscar] No se pudo buscar:", error);
        return NextResponse.json({ error: "No se pudo buscar" }, { status: 500 });
    }
}
