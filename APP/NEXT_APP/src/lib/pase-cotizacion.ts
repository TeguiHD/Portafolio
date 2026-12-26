import { createHash } from "node:crypto";
import { verifyAccessToken } from "./secure-token";

/** Huella del código vigente, el propio o el del cliente (lo guardado ya es un hash de argon2). Va firmada en el pase. */
export const marcaDeCodigo = (codigo: string) => createHash("sha256").update(codigo).digest("base64url").slice(0, 16);

type ConCodigo = { id: string; accessCode: string | null; client: { accessCode: string | null } | null };

/**
 * ¿El pase que guardó el navegador al escribir el código sirve para esta cotización? Tiene que estar firmado, sin vencer, ser de
 * ese documento y haberse dado con el código que sigue vigente: al cambiarlo, los pases anteriores dejan de abrir.
 */
export function paseVigente(token: string | undefined, quotation: ConCodigo, clientSlug: string, quotationSlug: string): boolean {
    const codigo = quotation.accessCode || quotation.client?.accessCode;
    if (!token || !codigo) return false;
    const { valid, payload } = verifyAccessToken(token);
    return Boolean(valid && payload?.quotationId === quotation.id && payload.clientSlug === clientSlug && payload.quotationSlug === quotationSlug && payload.marca === marcaDeCodigo(codigo));
}
