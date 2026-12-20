import "server-only";
import { CACHE_KEYS, checkRateLimit, deleteCachedByPattern, getRedisClient, resetRateLimit } from "@/lib/redis";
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

export function gastarIntentoMfa(userId: string) {
    return checkRateLimit(`mfa:${userId}`, 5, QUINCE_MIN);
}
export const olvidarIntentosMfa = (userId: string) => resetRateLimit(`mfa:${userId}`);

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
