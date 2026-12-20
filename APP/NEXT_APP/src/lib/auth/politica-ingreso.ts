import { claveUsoIp } from "../ip-uso";

/**
 * Cuántos intentos de ingreso se aceptan y a quién se le cuentan.
 *
 * Antes había un solo tope de 5 por correo: con saber el correo del dueño, cualquiera lo dejaba fuera de su panel con cinco
 * claves al azar cada 15 minutos. Ahora el tope corto es por correo Y origen (la IP, o el /64 de una IPv6), y el de toda la
 * cuenta es amplio. Un origen desde el que esa cuenta ya entró bien no depende del tope de la cuenta: solo del suyo.
 */
export const POR_ORIGEN = { intentos: 5, segundos: 15 * 60 } as const;
export const CUENTA = { intentos: 50, segundos: 15 * 60 } as const;
export const PAUSA_MINUTOS = 15;
/** Cuánto se recuerda un origen conocido. */
export const CONOCIDO_SEGUNDOS = 60 * 24 * 60 * 60;

export function clavesDeIntento(huellaCorreo: string, ip: string): { porOrigen: string; cuenta: string; conocido: string } {
    const origen = claveUsoIp(ip);
    return {
        porOrigen: `ingreso:${huellaCorreo}:${origen}`,
        cuenta: `ingreso:${huellaCorreo}`,
        conocido: `ingreso-conocido:${huellaCorreo}:${origen}`,
    };
}

/** La cuenta se pausa en la base recién al llegar al tope de toda la cuenta, no al de un origen. */
export function debeBloquearCuenta(fallosSeguidos: number): boolean {
    return fallosSeguidos >= CUENTA.intentos;
}
