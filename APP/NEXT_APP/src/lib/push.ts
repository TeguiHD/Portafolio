import { createHash } from "node:crypto";
import { sendNotification, setVapidDetails, type PushSubscription } from "web-push";
import type { Carga } from "@/modules/pulse/lib/avisos";

/** Notificaciones del navegador: lo común entre los avisos del blog y los del panel. */
export interface Suscripcion { endpoint: string; expirationTime?: number | null; keys: { p256dh: string; auth: string } }

/**
 * Servicios de notificación de los navegadores. El endpoint se guarda y más tarde el servidor le hace una petición, así
 * que solo se aceptan estos: cualquier URL valdría para convertir el servidor en un reenviador de peticiones.
 */
const SERVICIOS = ["fcm.googleapis.com", "updates.push.services.mozilla.com", "web.push.apple.com"];
function servicioConocido(endpoint: string): boolean {
    let u: URL;
    try { u = new URL(endpoint); } catch { return false; }
    const host = u.hostname.toLowerCase();
    return u.protocol === "https:" && !u.port && !u.username && (SERVICIOS.includes(host) || host.endsWith(".notify.windows.com") || host.endsWith(".push.apple.com"));
}
/** Clave de la suscripción: base64url, con un largo razonable. */
const claveValida = (v: unknown, max: number): v is string => typeof v === "string" && v.length > 0 && v.length <= max && /^[A-Za-z0-9_-]+=*$/.test(v);

/** Solo los campos que se usan, o null si algo no calza. */
export function leerSuscripcion(x: unknown): Suscripcion | null {
    const s = (x && typeof x === "object" ? x : {}) as Partial<Suscripcion>;
    if (typeof s.endpoint !== "string" || s.endpoint.length > 600 || !servicioConocido(s.endpoint) || !claveValida(s.keys?.auth, 64) || !claveValida(s.keys?.p256dh, 200)) return null;
    return { endpoint: s.endpoint, keys: { auth: s.keys.auth, p256dh: s.keys.p256dh } };
}

export const idDe = (endpoint: string) => createHash("sha256").update(endpoint).digest("hex");

function vapid() {
    const publica = process.env.WEB_PUSH_VAPID_PUBLIC_KEY, privada = process.env.WEB_PUSH_VAPID_PRIVATE_KEY;
    return publica && privada ? { publica, privada, contacto: process.env.WEB_PUSH_CONTACT_EMAIL || "contacto@devnico.cl" } : null;
}
export const pushConfigurado = () => vapid() !== null;
export const clavePublica = () => vapid()?.publica ?? "";

/** `ida`: el navegador ya no existe para el servicio (hay que borrar la suscripción). Nunca lanza. */
export async function enviar(s: Suscripcion, carga: Carga, { horas = 6, urgente = false } = {}): Promise<"ok" | "ida" | "fallo"> {
    const v = vapid();
    if (!v) return "fallo";
    try {
        setVapidDetails(`mailto:${v.contacto}`, v.publica, v.privada);
        await sendNotification(s as PushSubscription, JSON.stringify(carga), { TTL: horas * 3600, urgency: urgente ? "high" : "normal", timeout: 10_000, topic: idDe(carga.etiqueta).slice(0, 32) });
        return "ok";
    } catch (e) {
        const estado = (e as { statusCode?: number })?.statusCode;
        return estado === 404 || estado === 410 ? "ida" : "fallo";
    }
}
