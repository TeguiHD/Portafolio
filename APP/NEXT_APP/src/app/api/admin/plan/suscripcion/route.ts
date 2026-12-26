import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createAuditLog } from "@/lib/audit";
import { verifySuperAdminForApi } from "@/lib/auth/dal";
import { faltaIdentidad } from "@/lib/identidad.server";
import { ipCliente } from "@/lib/ip-cliente";
import { cambiarClave } from "@/lib/plan/cuentas.server";
import { conGuiones } from "@/lib/plan/reglas";
import { cancelar, devolver, sincronizar } from "@/lib/plan/suscripciones.server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
const responder = (d: object, status = 200) => NextResponse.json(d, { status, headers: { "Cache-Control": "private, no-store" } });
const forma = z.object({ id: z.string().min(1).max(60), accion: z.enum(["revisar", "cancelar", "devolver", "clave"]), pago: z.string().max(40).optional() });

/** Lo que el dueño puede hacer con la suscripción de alguien: ponerla al día, cancelarla, devolver un pago o darle otra clave a su cuenta. */
export async function POST(request: NextRequest) {
    const u = await verifySuperAdminForApi(); if (!u) return responder({ error: "Solo el superadministrador puede hacer esto." }, 403);
    const p = forma.safeParse(await request.json().catch(() => null)); if (!p.success) return responder({ error: "Falta decir qué hacer." }, 400);
    const { accion } = p.data, s = await prisma.planSuscripcion.findUnique({ where: { id: p.data.id }, select: { id: true, cuentaId: true, mpId: true } }); if (!s) return responder({ error: "Esa suscripción ya no existe." }, 404);
    const anotar = (action: string, metadata: Record<string, string>) => createAuditLog({ action, category: "security", userId: u.user.id, metadata, ipAddress: ipCliente(request.headers), userAgent: request.headers.get("user-agent")?.slice(0, 500) ?? undefined });
    if (accion === "revisar") { const r = s.mpId ? await sincronizar(s.mpId) : "no-es"; return r === "lista" ? responder({ bien: true }) : responder({ error: r === "caida" ? "Mercado Pago no respondió." : "Mercado Pago no tiene esa suscripción, o no calza con la de aquí." }, 502); }
    const falta = await faltaIdentidad(); if (falta) return falta;
    if (accion === "cancelar") { const r = await cancelar(s.cuentaId); if (r !== true) return responder({ error: r.error }, r.status); await anotar("plan.subscription.cancelled", { suscripcion: s.id }); return responder({ bien: true }); }
    if (accion === "devolver") {
        const pago = p.data.pago ? await prisma.planPago.findFirst({ where: { id: p.data.pago, suscripcionId: s.id, estado: "aprobado" }, select: { id: true } }) : null; if (!pago) return responder({ error: "Ese pago no se puede devolver." }, 409);
        const r = await devolver(pago.id); if (r !== true) return responder({ error: r.error }, r.status); await anotar("plan.payment.refunded", { pago: pago.id }); return responder({ bien: true });
    }
    const clave = await cambiarClave(s.cuentaId); await anotar("plan.account.rekeyed", { suscripcion: s.id }); return responder({ clave: conGuiones(clave) });
}
