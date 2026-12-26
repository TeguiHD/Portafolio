import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createAuditLog } from "@/lib/audit";
import { verifySessionForApi } from "@/lib/auth/dal";
import { faltaIdentidad } from "@/lib/identidad.server";
import { ipCliente } from "@/lib/ip-cliente";
import { guardarExigeDosPasos } from "@/lib/politica-acceso.server";

export const dynamic = "force-dynamic";
const no = (error: string, status: number) => NextResponse.json({ error }, { status });

/** PUT: exigir, o dejar de exigir, los dos pasos a todas las cuentas del panel. Solo el superadministrador. */
export async function PUT(request: NextRequest) {
    const s = await verifySessionForApi();
    if (!s) return no("No autorizado", 401);
    if (s.user.role !== "SUPERADMIN") return no("Solo el superadministrador puede cambiar esto.", 403);
    const pedido = z.object({ exige: z.boolean() }).safeParse(await request.json().catch(() => null));
    if (!pedido.success) return no("Falta decir si se exige.", 400);
    const { exige } = pedido.data;
    // Exigirlos sin tenerlos dejaría a quien lo pide fuera de esta misma página.
    if (exige && !s.user.mfaEnabled) return no("Activa primero los dos pasos en tu propia cuenta.", 409);
    const falta = await faltaIdentidad(); if (falta) return falta;
    await guardarExigeDosPasos(exige);
    await createAuditLog({ action: exige ? "mfa.required" : "mfa.optional", category: "security", userId: s.user.id, ipAddress: ipCliente(request.headers), userAgent: request.headers.get("user-agent")?.slice(0, 500) ?? undefined });
    return NextResponse.json({ exige });
}
