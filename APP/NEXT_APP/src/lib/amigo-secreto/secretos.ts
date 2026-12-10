import { createHash, createHmac, randomBytes } from "node:crypto";
import { enteroSeguro } from "../tools/numeros";

/** Sin vocales ni caracteres que se confunden (0/o, 1/l/i): el identificador del grupo se ve en la dirección. */
const ALFABETO = "abcdefghjkmnpqrstuvwxyz23456789";

/** 32 bytes al azar en base64url (43 caracteres). */
export function secretoNuevo(): string {
    return randomBytes(32).toString("base64url");
}

/**
 * El secreto de un participante sale del de organizador: así el enlace de organizador puede volver a mostrar los mismos
 * enlaces aunque el servidor guarde solo huellas.
 */
export function secretoDeParticipante(secretoOrganizador: string, idParticipante: string): string {
    return createHmac("sha256", Buffer.from(secretoOrganizador, "base64url")).update(`amigo:${idParticipante}`).digest("base64url");
}

/** Lo único que se guarda de un secreto. */
export function huella(texto: string): string {
    return createHash("sha256").update(texto).digest("hex");
}

export function idGrupoNuevo(): string {
    let id = "";
    for (let i = 0; i < 10; i++) id += ALFABETO[enteroSeguro(ALFABETO.length)];
    return id;
}

export { enlace, leerFragmento } from "./enlaces";
