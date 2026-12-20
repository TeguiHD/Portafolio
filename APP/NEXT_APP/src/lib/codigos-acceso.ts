import { createHash, randomBytes, randomInt } from "node:crypto";

/** Sin I, O, 0 ni 1: se dictan por teléfono y se copian a mano. */
export const ALFABETO_CODIGO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const LARGO_CODIGO = 10;

/**
 * La contraseña inicial del portal de un cliente nuevo. Con ella se leen y se firman sus propuestas: sale del generador
 * criptográfico (antes, del generador común de JavaScript, que se puede predecir) y lleva 50 bits en vez de 30.
 */
export function codigoDeCliente(): string {
    return Array.from({ length: LARGO_CODIGO }, () => ALFABETO_CODIGO[randomInt(ALFABETO_CODIGO.length)]).join("");
}

/**
 * El código para compartir un cliente con otra persona del panel: 256 bits al azar en hexadecimal. Antes iba en base64url,
 * que usa «-» como letra: al canjearlo se quitaban los guiones de separación y también los del código, y casi la mitad no
 * servía. Al ser aleatorio y largo basta guardar su SHA-256, y se busca directo en vez de probar argon2 contra cada código.
 */
export function crearCodigoCompartir(): { codigo: string; visible: string } {
    const codigo = randomBytes(32).toString("hex");
    return { codigo, visible: codigo.match(/.{8}/g)!.join("-") };
}

export function limpiarCodigoCompartir(entrada: string): string {
    return entrada.toLowerCase().replace(/[^a-f0-9]/g, "");
}

export function huellaCompartir(codigo: string): string {
    return `sha256:${createHash("sha256").update(codigo).digest("hex")}`;
}
