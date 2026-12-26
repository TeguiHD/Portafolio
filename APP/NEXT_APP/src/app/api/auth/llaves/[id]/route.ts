import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { faltaIdentidad } from "@/lib/identidad.server";
import { ipCliente } from "@/lib/ip-cliente";
import { nombreLlave } from "@/lib/llaves";
import { createNotification } from "@/lib/notificationService";
import { prisma } from "@/lib/prisma";
import { SecurityLogger } from "@/lib/security-logger";

export const dynamic = "force-dynamic";
const no = (error: string, status: number) => NextResponse.json({ error }, { status });
type Contexto = { params: Promise<{ id: string }> };

/** Cambiarle el nombre. Siempre se busca por llave y dueño a la vez: el id de otra cuenta responde igual que uno que no existe. */
export async function PATCH(request: NextRequest, { params }: Contexto) {
    const sesion = await auth();
    if (!sesion?.user?.id) return no("No autorizado.", 401);
    const cuerpo = z.object({ nombre: z.string().max(200) }).safeParse(await request.json().catch(() => null));
    const nombre = cuerpo.success ? nombreLlave(cuerpo.data.nombre) : "";
    if (!nombre) return no("Escribe un nombre para la llave.", 400);
    const { count } = await prisma.passkey.updateMany({ where: { id: (await params).id, userId: sesion.user.id }, data: { name: nombre } });
    return count ? NextResponse.json({ nombre }) : no("Esa llave ya no está.", 404);
}

export async function DELETE(request: NextRequest, { params }: Contexto) {
    const sesion = await auth();
    if (!sesion?.user?.id) return no("No autorizado.", 401);
    // Un panel que quedó abierto no puede dejar a su dueño sin su llave.
    const falta = await faltaIdentidad(); if (falta) return falta;
    const donde = { id: (await params).id, userId: sesion.user.id };
    const llave = await prisma.passkey.findFirst({ where: donde, select: { name: true } });
    if (!llave || !(await prisma.passkey.deleteMany({ where: donde })).count) return no("Esa llave ya no está.", 404);
    // Un equipo perdido puede tener el panel abierto: las sesiones que abrió esa llave se cierran, menos la que la está quitando.
    const { count: cerradas } = await prisma.userSession.updateMany({
        where: { userId: donde.userId, passkeyId: donde.id, isActive: true, NOT: { tokenId: sesion.user.sessionTokenId ?? "" } },
        data: { isActive: false, revokedAt: new Date(), revokeReason: "llave_quitada" },
    });
    const ipAddress = ipCliente(request.headers), userAgent = request.headers.get("user-agent") ?? undefined;
    SecurityLogger.auth({ success: true, userId: sesion.user.id, ipAddress, userAgent, method: "llave_quitada" });
    await createAuditLog({ action: "passkey.deleted", category: "security", userId: sesion.user.id, metadata: { nombre: llave.name, sesionesCerradas: cerradas }, ipAddress, userAgent });
    await createNotification({ type: "PASSWORD_CHANGED", priority: "HIGH", targetUserId: sesion.user.id, title: "Llave de acceso quitada", message: `«${llave.name}» ya no sirve para entrar a tu cuenta.` });
    return NextResponse.json({ ok: true, cerradas });
}
