import { NextResponse, type NextRequest } from "next/server";
import { createAuditLog } from "@/lib/audit";
import { verifySuperAdminForApi } from "@/lib/auth/dal";
import { faltaIdentidad } from "@/lib/identidad.server";
import { formaAjustes, guardarAjustes } from "@/lib/ia-propia/index.server";
import { ipCliente } from "@/lib/ip-cliente";

export const dynamic = "force-dynamic";
const responder = (d: object, status = 200) => NextResponse.json(d, { status, headers: { "Cache-Control": "private, no-store" } });

/** PUT: quién responde primero, con qué modelos, para qué y hasta cuánto se gasta. */
export async function PUT(request: NextRequest) {
    const s = await verifySuperAdminForApi(); if (!s) return responder({ error: "Solo el superadministrador puede cambiar esto." }, 403);
    const p = formaAjustes.safeParse(await request.json().catch(() => null));
    if (!p.success) return responder({ error: "Revisa los topes: hasta 20 dólares al día y 200 al mes." }, 400);
    const falta = await faltaIdentidad(); if (falta) return falta;
    await guardarAjustes(p.data);
    await createAuditLog({ action: "ai.settings.updated", category: "security", userId: s.user.id, metadata: { ...p.data }, ipAddress: ipCliente(request.headers), userAgent: request.headers.get("user-agent")?.slice(0, 500) ?? undefined });
    return responder({ ajustes: p.data });
}
