import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createAuditLog } from "@/lib/audit";
import { verifySuperAdminForApi } from "@/lib/auth/dal";
import { faltaIdentidad } from "@/lib/identidad.server";
import { guardarClave, quitarClave, verClave } from "@/lib/ia-propia/claves.server";
import { ipCliente } from "@/lib/ip-cliente";
import { leerPlan } from "@/lib/plan/ajustes.server";
import { probarMercadoPago } from "@/lib/plan/mercadopago.server";
import { claveMercadoMal } from "@/lib/plan/reglas";
import { hayQuienPague } from "@/lib/plan/suscripciones.server";
import { checkRateLimit } from "@/lib/redis";

/** Las dos claves de Mercado Pago. Entran, se cifran y no vuelven a salir: ni a la página, ni a los registros, ni a la auditoría. */
export const dynamic = "force-dynamic";
const responder = (d: object, status = 200) => NextResponse.json(d, { status, headers: { "Cache-Control": "private, no-store" } }), SIN_PERMISO = { error: "Solo el superadministrador puede cambiar esto." };
const cual = z.object({ cual: z.enum(["mercadopago", "mercadopago-avisos"]) });
const anotar = (request: NextRequest, userId: string, action: string, c: string) => createAuditLog({ action, category: "security", userId, metadata: { cual: c === "mercadopago" ? "Cobro" : "Avisos" }, ipAddress: ipCliente(request.headers), userAgent: request.headers.get("user-agent")?.slice(0, 500) ?? undefined });

export async function PUT(request: NextRequest) {
    const s = await verifySuperAdminForApi(); if (!s) return responder(SIN_PERMISO, 403);
    const p = cual.extend({ clave: z.string().max(400).transform((c) => c.trim()) }).safeParse(await request.json().catch(() => null)); if (!p.success) return responder({ error: "Pega la clave completa." }, 400);
    const mal = claveMercadoMal(p.data.cual, p.data.clave); if (mal) return responder({ error: mal }, 400);
    if (p.data.cual === "mercadopago" && p.data.clave.startsWith("TEST-") && (await leerPlan()).estado === "abierto") return responder({ error: "El plan está abierto: con una clave de prueba nadie pagaría de verdad." }, 409);
    const falta = await faltaIdentidad(); if (falta) return falta;
    await guardarClave(p.data.cual, p.data.clave); await anotar(request, s.user.id, "plan.key.saved", p.data.cual);
    return responder({ clave: await verClave(p.data.cual) });
}
export async function DELETE(request: NextRequest) {
    const s = await verifySuperAdminForApi(); if (!s) return responder(SIN_PERMISO, 403);
    const p = cual.safeParse(await request.json().catch(() => null)); if (!p.success) return responder({ error: "Falta decir cuál." }, 400);
    if ((await leerPlan()).estado !== "apagado") return responder({ error: "Primero apaga el plan." }, 409);
    if (await hayQuienPague()) return responder({ error: "Hay suscripciones activas: sin la clave no se podrían cancelar ni devolver." }, 409);
    const falta = await faltaIdentidad(); if (falta) return falta;
    await quitarClave(p.data.cual); await anotar(request, s.user.id, "plan.key.removed", p.data.cual); return responder({ clave: null });
}
/** POST: pregunta algo que no cambia nada, para saber si la clave de cobro sirve. */
export async function POST() {
    const s = await verifySuperAdminForApi(); if (!s) return responder(SIN_PERMISO, 403);
    if (!(await checkRateLimit(`plan:probar:${s.user.id}`, 10, 600)).allowed) return responder({ error: "Ya la probaste varias veces. Espera unos minutos." }, 429);
    const r = await probarMercadoPago();
    return responder(r.ok ? { bien: true } : { bien: false, error: r.falla === "sin-clave" ? "Primero guarda la clave." : r.falla === "caida" ? "Mercado Pago no respondió. Prueba de nuevo." : "Mercado Pago no aceptó la clave. Revisa que esté completa y que la aplicación sea de Suscripciones." });
}
