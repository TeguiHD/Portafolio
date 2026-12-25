import { createHmac } from "node:crypto";
import { getSecretKey } from "../secure-token";

/** Cuántas caras hay para el chat: las combinaciones de animal y color que ninguna persona del listado puede tener. */
export const CARAS_CHAT = 24;

/**
 * La cara con que cada lado de una conversación ve al otro. Sale de una clave del servidor, así que siempre es la misma
 * para esa conversación y no se puede calcular desde afuera. No tiene nada que ver con la del listado del grupo: esa
 * delataría a quien escribe.
 */
export function caraEnChat(idConversacion: string, deQuienRegala: boolean): number {
    const h = createHmac("sha256", getSecretKey()).update(`amigo-secreto.cara.v1.${idConversacion}`).digest();
    const regala = h.readUInt32BE(0) % CARAS_CHAT;
    // Las dos caras de una misma conversación son distintas.
    return deQuienRegala ? regala : (regala + 1 + (h.readUInt32BE(4) % (CARAS_CHAT - 1))) % CARAS_CHAT;
}
