import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * La firma de los avisos de Mercado Pago: `x-signature: ts=…,v1=…`, donde v1 es HMAC-SHA256 de «id:…;request-id:…;ts:…;» con
 * la clave secreta de los avisos. Un dato que no vino no va en el texto. El identificador es el de la dirección, no el del cuerpo.
 */
export function firmaBuena(cabecera: string | null, pedido: string | null, id: string | null, secreto: string): boolean {
    if (!cabecera || cabecera.length > 300 || !secreto) return false;
    const p = new Map(cabecera.split(",").map((x) => { const k = x.indexOf("="); return [x.slice(0, k).trim(), x.slice(k + 1).trim()] as const; })), ts = p.get("ts"), v1 = p.get("v1");
    if (!ts || !/^\d{8,16}$/.test(ts) || !v1 || !/^[0-9a-f]{64}$/i.test(v1)) return false;
    const texto = `${id ? `id:${/^[a-z0-9]+$/i.test(id) ? id.toLowerCase() : id};` : ""}${pedido ? `request-id:${pedido};` : ""}ts:${ts};`;
    return timingSafeEqual(createHmac("sha256", secreto).update(texto).digest(), Buffer.from(v1, "hex"));
}
