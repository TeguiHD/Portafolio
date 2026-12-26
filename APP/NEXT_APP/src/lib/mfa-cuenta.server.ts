import "server-only";
import { createAuditLog } from "@/lib/audit";
import { estrenarCodigoMfa, gastarIntentoClaveActual, gastarIntentoMfa, olvidarIntentosClaveActual, olvidarIntentosMfa } from "@/lib/intentos.server";
import { ipCliente } from "@/lib/ip-cliente";
import { initializeMFASetup, useRecoveryCode, verifyMFA } from "@/lib/mfa";
import { createNotification } from "@/lib/notificationService";
import { prisma } from "@/lib/prisma";
import { getRedisClient } from "@/lib/redis";
import { SecurityLogger } from "@/lib/security-logger";
import { verifyPassword } from "@/lib/security.server";

/**
 * Activar, cambiar de app o quitar la verificación en dos pasos. Lo que se está configurando espera en Redis 15 minutos y pasa a
 * la cuenta recién cuando la app nueva da un código bueno: a medio camino, la app anterior sigue sirviendo.
 */
export interface Quien { userId: string; correo: string; tokenId?: string; cabeceras: Headers }
export type Resultado<T = object> = ({ ok: true } & T) | { ok: false; error: string; status: number };
const no = (error: string, status = 400) => ({ ok: false as const, error, status });

const PENDIENTE_SEGUNDOS = 15 * 60, clavePendiente = (userId: string) => `mfa:pendiente:${userId}`;
const lugar = (h: Headers) => ({ ipAddress: ipCliente(h), userAgent: h.get("user-agent")?.slice(0, 500) ?? undefined });

/** Un código de recuperación sirve una sola vez, también si llegan dos pedidos juntos: se saca de la lista solo si nadie la tocó. */
export async function gastarCodigoRecuperacion(userId: string, codigo: string, guardados: string[]): Promise<boolean> {
    const r = useRecoveryCode(codigo, guardados);
    if (!r.valid) return false;
    const { count } = await prisma.user.updateMany({ where: { id: userId, mfaRecoveryCodes: { equals: guardados } }, data: { mfaRecoveryCodes: r.remainingCodes } });
    return count === 1;
}

/** La clave actual y, si la cuenta ya tiene los dos pasos, un código de la app o uno de recuperación (el teléfono se puede perder). */
async function comprobarDueno(q: Quien, clave: string, codigo: string): Promise<Resultado<{ activos: boolean }>> {
    const u = await prisma.user.findUnique({ where: { id: q.userId }, select: { password: true, mfaEnabled: true, mfaSecret: true, mfaRecoveryCodes: true } });
    if (!u) return no("Tu sesión venció. Entra de nuevo.", 401);
    if (!(await gastarIntentoClaveActual(q.userId)).allowed) return no("Demasiados intentos. Espera 15 minutos.", 429);
    if (!(await verifyPassword(clave, u.password))) {
        SecurityLogger.auth({ success: false, userId: q.userId, ipAddress: lugar(q.cabeceras).ipAddress, reason: "dos_pasos_clave_incorrecta" });
        return no("La contraseña no es correcta.");
    }
    if (u.mfaEnabled && u.mfaSecret) {
        const deApp = /^\d{6}$/.test(codigo);
        if (!codigo) return no("Escribe el código de 6 dígitos de tu app, o uno de recuperación.");
        if (!(await gastarIntentoMfa(q.userId, deApp ? "codigo" : "recuperacion")).allowed) return no("Demasiados intentos. Espera 15 minutos.", 429);
        const vale = deApp ? verifyMFA(u.mfaSecret, codigo) && await estrenarCodigoMfa(q.userId, codigo) : await gastarCodigoRecuperacion(q.userId, codigo.toUpperCase(), u.mfaRecoveryCodes);
        if (!vale) {
            SecurityLogger.auth({ success: false, userId: q.userId, ipAddress: lugar(q.cabeceras).ipAddress, reason: "dos_pasos_codigo_incorrecto" });
            return no("El código no coincide. Escribe el que muestra ahora tu app, o uno de recuperación sin usar.");
        }
        await olvidarIntentosMfa(q.userId);
    }
    await olvidarIntentosClaveActual(q.userId);
    return { ok: true, activos: u.mfaEnabled };
}

export async function empezar(q: Quien, clave: string, codigo: string): Promise<Resultado<{ qrCodeURI: string; manualEntryKey: string; recoveryCodes: string[] }>> {
    const dueno = await comprobarDueno(q, clave, codigo);
    if (!dueno.ok) return dueno;
    const nuevo = initializeMFASetup(q.correo);
    await (await getRedisClient()).set(clavePendiente(q.userId), JSON.stringify({ secreto: nuevo.encryptedSecret, recuperacion: nuevo.recoveryHashes }), { EX: PENDIENTE_SEGUNDOS });
    return { ok: true, qrCodeURI: nuevo.qrCodeURI, manualEntryKey: nuevo.manualEntryKey, recoveryCodes: nuevo.recoveryCodes };
}

export async function confirmar(q: Quien, codigo: string): Promise<Resultado<{ cerradas: number }>> {
    const redis = await getRedisClient(), guardado = await redis.get(clavePendiente(q.userId));
    if (!guardado) return no("Pasaron más de 15 minutos: empieza de nuevo para ver otro código QR.", 409);
    if (!(await gastarIntentoMfa(q.userId)).allowed) return no("Demasiados intentos. Espera 15 minutos.", 429);
    const { secreto, recuperacion } = JSON.parse(guardado) as { secreto: string; recuperacion: string[] };
    // Aquí vale solo un código de la app: es la prueba de que quedó bien configurada.
    if (!(verifyMFA(secreto, codigo) && await estrenarCodigoMfa(q.userId, codigo))) return no("El código no coincide. Escribe el que muestra ahora tu app.");
    const ahora = new Date(), esta = q.tokenId ?? "";
    // Quien estuviera dentro con la clave robada queda fuera en el mismo paso; esta sesión sube de nivel.
    const [, cerradas] = await prisma.$transaction([
        prisma.user.update({ where: { id: q.userId }, data: { mfaSecret: secreto, mfaRecoveryCodes: recuperacion, mfaEnabled: true, mfaVerifiedAt: ahora } }),
        prisma.userSession.updateMany({ where: { userId: q.userId, isActive: true, NOT: { tokenId: esta } }, data: { isActive: false, revokedAt: ahora, revokeReason: "mfa_enabled" } }),
        prisma.userSession.updateMany({ where: { tokenId: esta, isActive: true, passkeyId: null }, data: { ingreso: "dos_pasos", confirmadaEn: ahora } }),
    ]);
    await Promise.all([redis.del(clavePendiente(q.userId)), olvidarIntentosMfa(q.userId)]);
    await anotar(q, "mfa.enabled", cerradas.count, "Activaste la verificación en dos pasos", "Desde ahora entrar pide también el código de tu app. Si no fuiste tú, entra con tu llave de acceso y revisa tu cuenta.");
    return { ok: true, cerradas: cerradas.count };
}

export async function quitar(q: Quien, clave: string, codigo: string, problemaDeClave: (clave: string) => Promise<string | null>): Promise<Resultado> {
    const dueno = await comprobarDueno(q, clave, codigo);
    if (!dueno.ok) return dueno;
    if (!dueno.activos) return no("La verificación en dos pasos ya no está activa.", 409);
    // La clave pasa a ser lo único que se pide: tiene que aguantar sola.
    const problema = await problemaDeClave(clave);
    if (problema) return no(problema, 409);
    const ahora = new Date(), esta = q.tokenId ?? "";
    const [, cerradas] = await prisma.$transaction([
        prisma.user.update({ where: { id: q.userId }, data: { mfaEnabled: false, mfaSecret: null, mfaRecoveryCodes: [], mfaVerifiedAt: null, mfaBackupEmail: null } }),
        prisma.userSession.updateMany({ where: { userId: q.userId, isActive: true, NOT: { tokenId: esta } }, data: { isActive: false, revokedAt: ahora, revokeReason: "mfa_disabled" } }),
    ]);
    await anotar(q, "mfa.disabled", cerradas.count, "Quitaste la verificación en dos pasos", "Para entrar basta ahora con la clave. Si no fuiste tú, cámbiala y vuelve a activarla.");
    return { ok: true };
}

async function anotar(q: Quien, action: "mfa.enabled" | "mfa.disabled", sesionesCerradas: number, title: string, message: string): Promise<void> {
    const { ipAddress, userAgent } = lugar(q.cabeceras);
    SecurityLogger.auth({ success: true, userId: q.userId, ipAddress, userAgent, method: action });
    await createAuditLog({ action, category: "security", userId: q.userId, metadata: { sesionesCerradas }, ipAddress, userAgent });
    await createNotification({ type: "PASSWORD_CHANGED", priority: "HIGH", targetUserId: q.userId, title, message });
}
