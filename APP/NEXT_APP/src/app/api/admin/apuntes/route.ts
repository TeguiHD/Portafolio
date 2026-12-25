import { NextResponse, type NextRequest } from "next/server";
import { hoyChile } from "@/modules/finance/fechas";
import { autorizaApuntes, responder } from "@/modules/admin/apuntes/api.server";
import { Nuevo, crear } from "@/modules/admin/apuntes/datos.server";
import { leerConsulta } from "@/modules/admin/buscar/consulta";
import { buscar } from "@/modules/admin/buscar/motor";

/** Cuáles calzan con lo escrito, con el mismo motor del buscador del panel. La lista ya está en la página: aquí van solo los ids. */
export async function GET(request: NextRequest) {
    const u = await autorizaApuntes(); if (u instanceof NextResponse) return u;
    const consulta = { ...leerConsulta(request.nextUrl.searchParams.get("q") ?? "", hoyChile()), tipos: ["apunte" as const] };
    const { hallazgos, como } = await buscar({ userId: u.id, role: u.role, permisos: u.permisos, consulta, porTipo: 300 });
    return responder({ calzan: hallazgos.map((h) => ({ id: h.id, trozo: h.trozo })), palabras: consulta.palabras, parecidos: como !== "tal-cual" });
}

export async function POST(request: NextRequest) {
    const u = await autorizaApuntes(); if (u instanceof NextResponse) return u;
    const p = Nuevo.safeParse(await request.json().catch(() => null)); if (!p.success) return responder({ error: p.error.issues[0]?.message ?? "No se pudo guardar." }, 400);
    return responder({ apunte: await crear(u.id, p.data) }, 201);
}
