import { NextResponse, type NextRequest } from "next/server";
import { createAuditLog } from "@/lib/audit";
import { verifySuperAdminForApi } from "@/lib/auth/dal";
import { faltaIdentidad } from "@/lib/identidad.server";
import { ipCliente } from "@/lib/ip-cliente";
import { clavesDelPlan, formaPlan, guardarPlan } from "@/lib/plan/ajustes.server";
import { loQueFalta } from "@/lib/plan/reglas";

export const dynamic = "force-dynamic";
const responder = (d: object, status = 200) => NextResponse.json(d, { status, headers: { "Cache-Control": "private, no-store" } });

/** PUT: si el plan está apagado, en pruebas o abierto, cuánto cuesta y quién vende. */
export async function PUT(request: NextRequest) {
    const s = await verifySuperAdminForApi(); if (!s) return responder({ error: "Solo el superadministrador puede cambiar esto." }, 403);
    const p = formaPlan.safeParse(await request.json().catch(() => null)); if (!p.success) return responder({ error: "Revisa los datos: el precio va de $1.000 a $50.000 y el cupo de 5 a 300 lecturas." }, 400);
    const falta = loQueFalta(p.data, await clavesDelPlan()); if (falta.length) return responder({ error: `Falta: ${falta.join("; ")}.`, falta }, 409);
    const identidad = await faltaIdentidad(); if (identidad) return identidad;
    await guardarPlan(p.data);
    const { estado, precio, lecturas } = p.data;
    await createAuditLog({ action: "plan.settings.updated", category: "security", userId: s.user.id, metadata: { estado, precio, lecturas }, ipAddress: ipCliente(request.headers), userAgent: request.headers.get("user-agent")?.slice(0, 500) ?? undefined });
    return responder({ ajustes: p.data });
}
