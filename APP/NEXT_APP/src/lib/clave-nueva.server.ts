import "server-only";
import { AuditActions, createAuditLog } from "@/lib/audit";
import { problemaClave } from "@/lib/auth/nivel";
import { gastarIntentoClaveActual, olvidarIntentosClaveActual } from "@/lib/intentos.server";
import { ipCliente } from "@/lib/ip-cliente";
import { createNotification } from "@/lib/notificationService";
import { prisma } from "@/lib/prisma";
import { hashPassword, verifyPassword } from "@/lib/security.server";
import { consultarFiltracion } from "@/lib/tools/filtradas";

/**
 * ¿La clave aparece en una filtración conocida? Se mandan los 5 primeros caracteres de su huella, nunca la clave. Si el servicio
 * no contesta en 3 segundos se sigue: el largo ya protege, y un servicio ajeno caído no puede impedir cambiar una clave.
 */
export async function claveFiltrada(clave: string): Promise<boolean> {
    return consultarFiltracion(clave, AbortSignal.timeout(3000)).then((n) => n > 0, () => false);
}
export const FILTRADA = "Esa clave aparece en filtraciones conocidas: es de las primeras que prueban. Elige otra.";

export type Cambio = { ok: true } | { ok: false; error: string; status: number };

/** Cambiar la propia clave, desde el perfil o cuando era temporal. Pide la actual: con una sesión robada no basta. */
export async function cambiarClavePropia({ userId, correo, tokenId, actual, nueva, cabeceras }: { userId: string; correo: string; tokenId?: string; actual: string; nueva: string; cabeceras: Headers }): Promise<Cambio> {
    const no = (error: string, status = 400): Cambio => ({ ok: false, error, status });
    const usuario = await prisma.user.findUnique({ where: { id: userId }, select: { password: true, mfaEnabled: true } });
    if (!usuario) return no("Tu sesión venció. Entra de nuevo.", 401);
    if (!(await gastarIntentoClaveActual(userId)).allowed) return no("Demasiados intentos. Espera quince minutos.", 429);
    const ipAddress = ipCliente(cabeceras), userAgent = cabeceras.get("user-agent")?.slice(0, 500) ?? undefined;
    if (!(await verifyPassword(actual, usuario.password))) {
        await createAuditLog({ action: AuditActions.PASSWORD_CHANGE_FAILED, category: "security", userId, metadata: { motivo: "clave actual incorrecta" }, ipAddress, userAgent });
        return no("La clave actual no es correcta.");
    }
    const problema = problemaClave(nueva, { actual, correo, dosPasos: usuario.mfaEnabled }) ?? ((await claveFiltrada(nueva)) ? FILTRADA : null);
    // La actual estaba bien: equivocarse eligiendo la nueva no gasta intentos.
    await olvidarIntentosClaveActual(userId);
    if (problema) return no(problema);

    const password = await hashPassword(nueva), ahora = new Date();
    // Las dos cosas o ninguna: la clave vieja pudo circular, y las sesiones que abrió se cierran con ella. Queda solo esta.
    const [, cerradas] = await prisma.$transaction([
        prisma.user.update({ where: { id: userId }, data: { password, mustChangePassword: false, passwordChangedAt: ahora } }),
        prisma.userSession.updateMany({ where: { userId, isActive: true, NOT: { tokenId: tokenId ?? "" } }, data: { isActive: false, revokedAt: ahora, revokeReason: "password_changed" } }),
    ]);
    await createAuditLog({ action: AuditActions.PASSWORD_CHANGED, category: "security", userId, metadata: { sesionesCerradas: cerradas.count }, ipAddress, userAgent });
    await createNotification({ type: "PASSWORD_CHANGED", priority: "HIGH", targetUserId: userId, title: "Cambió la clave de tu cuenta", message: "Si no la cambiaste tú, entra con tu llave de acceso y cámbiala de nuevo, o avisa a quien administra el panel." });
    return { ok: true };
}
