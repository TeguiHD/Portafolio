import { createHash } from "node:crypto";
import { ipCliente } from "./ip-cliente";
import { readSecret } from "./leer-secreto";

/**
 * Con qué se cuenta a una persona en el uso de herramientas. Una IPv4 tal cual; una IPv6 por su prefijo /64, porque
 * los teléfonos y computadores cambian a diario la parte final (direcciones temporales): sin esto, quien vuelve cinco
 * días seguidos contaba como cinco personas. Se guarda con hash, nunca en claro.
 */
export function claveUsoIp(ip: string): string {
    if (!ip.includes(":")) return ip;
    const [izq, der = ""] = ip.toLowerCase().split("::");
    const a = izq ? izq.split(":") : [], b = der ? der.split(":") : [];
    const completa = ip.includes("::") ? [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill("0"), ...b] : a;
    return completa.slice(0, 4).map((h) => h.replace(/^0+(?=.)/, "")).join(":");
}

/**
 * Lo que se guarda en ToolUsage.ip: una huella con la clave del servidor. Antes se mezclaba con un texto fijo que está en el
 * código público, y como las IPv4 son pocas se podía volver a la dirección probándolas todas; con la clave, no. Las visitas
 * anteriores se convirtieron con el mismo cálculo (la huella vieja más la clave), así que cada persona sigue contando igual.
 */
export function ipParaUso(ip: string): string {
    const clave = readSecret("encryption-key", "ENCRYPTION_KEY") || "solo-desarrollo";
    const anterior = createHash("sha256").update(claveUsoIp(ip) + "salt-for-privacy").digest("hex").substring(0, 16);
    return createHash("sha256").update(anterior + clave).digest("hex").substring(0, 24);
}

/**
 * Con qué se cuenta a quien pide en un límite de tasa: la misma regla (/64 en IPv6). Con la dirección completa, quien tiene
 * IPv6 cambiaba la parte final en cada pedido y el tope no llegaba nunca.
 */
export const origenLimite = (h: Headers): string => claveUsoIp(ipCliente(h));

/**
 * Para los topes que cuidan algo de todos (una cuota del día, el espacio del registro): en IPv6 cuenta la red /48. A una casa le pueden dar 256
 * redes /64, y con la regla de arriba una sola persona se llevaba lo de las demás. Las claves de acceso siguen por /64: ahí un /48 sería dejar
 * afuera a los vecinos.
 */
export const redDe = (ip: string): string => claveUsoIp(ip).split(":").slice(0, 3).join(":");
export const redLimite = (h: Headers): string => redDe(ipCliente(h));

/** Con qué escribe Redis a quien cuenta: una huella con la clave del servidor, para que la dirección no quede anotada ni por un minuto. */
export const huellaDe = (quien: string): string => createHash("sha256").update(quien + (readSecret("encryption-key", "ENCRYPTION_KEY") || "solo-desarrollo")).digest("hex").substring(0, 24);
