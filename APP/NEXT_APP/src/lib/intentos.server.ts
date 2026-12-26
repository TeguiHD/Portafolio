import "server-only";
import { CACHE_KEYS, checkRateLimit, deleteCachedByPattern, getRedisClient, resetRateLimit } from "@/lib/redis";
import { claveUsoIp } from "@/lib/ip-uso";
import { hashIdentifier } from "@/lib/security.server";
import { CONOCIDO_SEGUNDOS, CUENTA, POR_ORIGEN, clavesDeIntento } from "@/lib/auth/politica-ingreso";

/**
 * Contadores de intentos, en Redis: sobreviven a un reinicio de la web (antes los del segundo factor y los del cambio de
 * clave vivían en la memoria del proceso). En producción, sin Redis, checkRateLimit responde que no.
 */
const QUINCE_MIN = 15 * 60;

export interface PermisoIngreso { permitido: boolean; conocido: boolean }

/** Gasta un intento de ingreso y dice si puede seguir. `conocido`: desde ese origen la cuenta ya entró bien alguna vez. */
export async function gastarIntentoIngreso(huellaCorreo: string, ip: string): Promise<PermisoIngreso> {
    const claves = clavesDeIntento(huellaCorreo, ip);
    const porOrigen = await checkRateLimit(claves.porOrigen, POR_ORIGEN.intentos, POR_ORIGEN.segundos);
    if (!porOrigen.allowed) return { permitido: false, conocido: false };
    const conocido = await getRedisClient().then((r) => r.exists(claves.conocido)).then((n) => n > 0, () => false);
    if (conocido) return { permitido: true, conocido };
    const cuenta = await checkRateLimit(claves.cuenta, CUENTA.intentos, CUENTA.segundos);
    return { permitido: cuenta.allowed, conocido };
}

/** Tras entrar bien: borra los contadores y recuerda el origen. */
export async function ingresoCorrecto(huellaCorreo: string, ip: string): Promise<void> {
    const claves = clavesDeIntento(huellaCorreo, ip);
    await Promise.all([
        resetRateLimit(claves.porOrigen),
        resetRateLimit(claves.cuenta),
        getRedisClient().then((r) => r.set(claves.conocido, "1", { EX: CONOCIDO_SEGUNDOS })).catch(() => null),
    ]);
}

/**
 * Lo mismo para lo que abren los clientes (una cotización, su portal): un tope por origen y otro para todos juntos. El segundo
 * no frena a un origen desde el que ya se entró bien; si no, cualquiera con el enlace dejaba al cliente afuera por una hora.
 */
export async function gastarIntentoAcceso(cuenta: string, ip: string, tope: { porOrigen: number; segundos: number; total: number }): Promise<{ permitido: boolean; quedan: number }> {
    const origen = hashIdentifier(claveUsoIp(ip)), uno = await checkRateLimit(`acceso:${cuenta}:${origen}`, tope.porOrigen, tope.segundos);
    if (!uno.allowed) return { permitido: false, quedan: 0 };
    const conocido = await getRedisClient().then((r) => r.exists(`acceso-conocido:${cuenta}:${origen}`)).then((n) => n > 0, () => false);
    const permitido = conocido || (await checkRateLimit(`acceso-total:${cuenta}`, tope.total, 60 * 60)).allowed;
    return { permitido, quedan: permitido ? uno.remaining : 0 };
}
export async function accesoCorrecto(cuenta: string, ip: string): Promise<void> {
    const origen = hashIdentifier(claveUsoIp(ip));
    await Promise.all([resetRateLimit(`acceso:${cuenta}:${origen}`), getRedisClient().then((r) => r.set(`acceso-conocido:${cuenta}:${origen}`, "1", { EX: CONOCIDO_SEGUNDOS })).catch(() => null)]);
}

/** El superadministrador quita la pausa de una cuenta: todos sus contadores, de cualquier origen. */
export async function quitarPausaIngreso(huellaCorreo: string): Promise<void> {
    await resetRateLimit(clavesDeIntento(huellaCorreo, "").cuenta);
    await deleteCachedByPattern(`${CACHE_KEYS.RATE_LIMIT}:ingreso:${huellaCorreo}:*`);
}

/** Comprobar la clave actual (cambiarla, activar el segundo factor): un solo cupo para todas las pantallas que la piden. */
export function gastarIntentoClaveActual(userId: string) {
    return checkRateLimit(`clave-actual:${userId}`, 5, QUINCE_MIN);
}
export const olvidarIntentosClaveActual = (userId: string) => resetRateLimit(`clave-actual:${userId}`);

/** Un código equivocado lo escribe alguien que ya tiene la clave: además del tope corto hay uno que se junta por un mes (NIST pide menos de 100). */
const MFA_SEGUIDOS = 50, MFA_AVISO = 10, MES = 30 * 24 * 60 * 60;
export async function gastarIntentoMfa(userId: string, tipo: "codigo" | "recuperacion" = "codigo") {
    const corto = await checkRateLimit(tipo === "codigo" ? `mfa:${userId}` : `mfa-rec:${userId}`, 5, QUINCE_MIN);
    // Los de recuperación siguen disponibles aunque los otros se hayan agotado: son la salida de quien es dueño de la cuenta.
    if (!corto.allowed || tipo === "recuperacion") return corto;
    const seguidos = await checkRateLimit(`mfa-seguidos:${userId}`, MFA_SEGUIDOS, MES);
    if (MFA_SEGUIDOS - seguidos.remaining === MFA_AVISO) {
        const { createNotification } = await import("@/lib/notificationService");
        void createNotification({ type: "LOGIN_RATE_LIMITED", priority: "HIGH", targetUserId: userId, title: "Alguien con tu clave está probando códigos", message: `Van ${MFA_AVISO} códigos equivocados seguidos. Si no eres tú, cambia tu clave ahora.` });
    }
    return seguidos.allowed ? corto : { ...corto, allowed: false };
}
export const olvidarIntentosMfa = (userId: string) => Promise.all([`mfa:${userId}`, `mfa-rec:${userId}`, `mfa-seguidos:${userId}`].map((c) => resetRateLimit(c)));

/**
 * Un código de 6 dígitos sirve una sola vez (RFC 6238, 5.2): vale 90 segundos, y quien lo viera por encima del hombro podía
 * usarlo otra vez en ese rato. Devuelve false si ya se usó, y también si Redis no responde.
 */
export async function estrenarCodigoMfa(userId: string, codigo: string): Promise<boolean> {
    try {
        const r = await getRedisClient();
        return (await r.set(`mfa-usado:${userId}:${codigo}`, "1", { EX: 120, NX: true })) === "OK";
    } catch {
        return process.env.NODE_ENV !== "production";
    }
}
