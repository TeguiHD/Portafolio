import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import type { AuthenticationResponseJSON } from "@simplewebauthn/server";
import { createAuditLog } from "@/lib/audit";
import { verifySessionForApi } from "@/lib/auth/dal";
import { anotarIdentidad, identidadHasta } from "@/lib/identidad.server";
import { estrenarCodigoMfa, gastarIntentoClaveActual, gastarIntentoMfa, olvidarIntentosClaveActual, olvidarIntentosMfa } from "@/lib/intentos.server";
import { ipCliente } from "@/lib/ip-cliente";
import { comprobarEntrada, opcionesEntrada } from "@/lib/llaves.server";
import { verifyMFA } from "@/lib/mfa";
import { prisma } from "@/lib/prisma";
import { SecurityLogger } from "@/lib/security-logger";
import { verifyPassword } from "@/lib/security.server";

export const dynamic = "force-dynamic";
const SIN_GUARDAR = { "Cache-Control": "private, no-store" };
const no = (error: string, status: number) => NextResponse.json({ error }, { status, headers: SIN_GUARDAR });

/** ¿Sigue valiendo la última confirmación? Si no, con qué se puede confirmar. */
export async function GET() {
    const s = await verifySessionForApi(); if (!s) return no("No autorizado", 401);
    const [hasta, llaves] = await Promise.all([identidadHasta(), prisma.passkey.count({ where: { userId: s.user.id } })]);
    return NextResponse.json({ hasta: hasta?.toISOString() ?? null, llave: llaves > 0, con: s.user.mfaEnabled ? "codigo" : "clave" }, { headers: SIN_GUARDAR });
}

/** El reto para confirmar con una llave de acceso. */
export async function POST() {
    const s = await verifySessionForApi(); if (!s) return no("No autorizado", 401);
    try { return NextResponse.json(await opcionesEntrada(), { headers: SIN_GUARDAR }); } catch { return no("Las llaves de acceso no están disponibles ahora. Usa el código de tu app.", 503); }
}

const Pedido = z.union([
    z.object({ codigo: z.string().regex(/^\d{6}$/) }),
    z.object({ clave: z.string().min(1).max(1024) }),
    z.object({ llave: z.object({ id: z.string().min(1).max(2048), response: z.object({ clientDataJSON: z.string().max(8192) }).passthrough() }).passthrough() }),
]);

/** Confirma con una llave de la cuenta o con el código de la app. La clave sirve solo si la cuenta no tiene los dos pasos: no los rodea. */
export async function PUT(request: NextRequest) {
    const s = await verifySessionForApi(); if (!s) return no("No autorizado", 401);
    const pedido = Pedido.safeParse(await request.json().catch(() => null)); if (!pedido.success) return no("Falta el código, la clave o la llave.", 400);
    const id = s.user.id, ipAddress = ipCliente(request.headers), userAgent = request.headers.get("user-agent") ?? "";
    const con = "codigo" in pedido.data ? "codigo" : "clave" in pedido.data ? "clave" : "llave";
    // El mismo cupo que el segundo paso al entrar: adivinar aquí no da intentos extra.
    if (!(await (con === "clave" ? gastarIntentoClaveActual(id) : gastarIntentoMfa(id))).allowed) return no("Demasiados intentos. Espera 15 minutos.", 429);

    let vale = false;
    if ("codigo" in pedido.data) {
        const u = await prisma.user.findUnique({ where: { id }, select: { mfaEnabled: true, mfaSecret: true } });
        vale = Boolean(u?.mfaEnabled && u.mfaSecret && verifyMFA(u.mfaSecret, pedido.data.codigo) && await estrenarCodigoMfa(id, pedido.data.codigo));
    } else if ("clave" in pedido.data) {
        const u = await prisma.user.findUnique({ where: { id }, select: { mfaEnabled: true, password: true } });
        vale = Boolean(u && !u.mfaEnabled && await verifyPassword(pedido.data.clave, u.password));
    } else {
        const r = await comprobarEntrada(pedido.data.llave as unknown as AuthenticationResponseJSON);
        vale = r.como === "ok" && r.userId === id;
    }
    if (!vale) {
        SecurityLogger.auth({ success: false, userId: id, ipAddress, userAgent, reason: `identidad_${con}` });
        return no(con === "codigo" ? "El código no coincide. Escribe el que muestra ahora tu app." : con === "clave" ? "La clave no es correcta." : "Esa llave no es de esta cuenta.", 400);
    }
    await Promise.all([con === "clave" ? olvidarIntentosClaveActual(id) : olvidarIntentosMfa(id), anotarIdentidad()]);
    await createAuditLog({ action: "identity.confirmed", category: "security", userId: id, metadata: { con }, ipAddress, userAgent });
    return NextResponse.json({ hasta: (await identidadHasta())?.toISOString() ?? null }, { headers: SIN_GUARDAR });
}
