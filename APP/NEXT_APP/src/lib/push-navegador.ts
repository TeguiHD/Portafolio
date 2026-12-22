/**
 * La suscripción de este navegador. Hay una sola por sitio y la comparten los avisos del blog y los del panel: apagar uno
 * no puede cortar el otro, así que solo se suelta cuando nadie más la usa.
 */
export class AvisoError extends Error {}
export const hayAvisos = () => typeof window !== "undefined" && "Notification" in window && "serviceWorker" in navigator && "PushManager" in window;

/**
 * El service worker listo, con plazo. `serviceWorker.ready` no termina nunca si el registro falló (ventana privada de
 * Firefox, almacenamiento bloqueado): la campana se quedaba girando para siempre.
 */
function trabajador(): Promise<ServiceWorkerRegistration> {
    return Promise.race([navigator.serviceWorker.ready, new Promise<never>((_, no) => setTimeout(() => no(new AvisoError("El navegador no dejó preparar los avisos. Recarga la página e inténtalo de nuevo.")), 10_000))]);
}
const bytes = (b64: string) => Uint8Array.from(atob((b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

/** La que ya existe, sin pedir nada. */
export const suscripcionActual = async () => (hayAvisos() ? (await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()) ?? null : null);

/** Pide permiso (si falta) y devuelve la suscripción. Hay que llamarla desde un clic. */
export async function suscribir(): Promise<PushSubscription> {
    const permiso = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
    if (permiso !== "granted") throw new AvisoError("Sin permiso del navegador no se pueden enviar avisos.");
    const r = await fetch("/api/pulse/push/public-key");
    if (!r.ok) throw new AvisoError("Los avisos no están disponibles ahora mismo.");
    const { publicKey } = (await r.json()) as { publicKey: string }, reg = await trabajador();
    return (await reg.pushManager.getSubscription()) ?? reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(publicKey) });
}

const RUTAS = { subscribe: "/api/pulse/push/subscribe", unsubscribe: "/api/pulse/push/unsubscribe", estado: "/api/pulse/push/estado", probar: "/api/pulse/push/probar" } as const;
/** Un pedido a la API de avisos. Siempre lee la respuesta. */
export async function pedirAviso<T>(que: keyof typeof RUTAS, cuerpo: unknown): Promise<T> {
    const r = await fetch(RUTAS[que], { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) }).catch(() => null);
    const d = (await r?.json().catch(() => null)) as (T & { error?: string }) | null | undefined;
    if (!r?.ok || !d) throw new AvisoError(d?.error ?? "No hubo respuesta. Inténtalo de nuevo en un rato.");
    return d;
}

const MARCA = "avisos-panel";
export const marcarPanel = (activo: boolean) => { try { if (activo) localStorage.setItem(MARCA, "1"); else localStorage.removeItem(MARCA); } catch { /* almacenamiento bloqueado */ } };
const usaPanel = () => { try { return localStorage.getItem(MARCA) === "1"; } catch { return false; } };

/** El blog dejó de usarla: se suelta salvo que el panel la necesite. */
export async function soltarBlog(s: PushSubscription) { if (!usaPanel()) await s.unsubscribe(); }
/** El panel dejó de usarla: se suelta salvo que el blog la necesite. */
export async function soltarPanel(s: PushSubscription) {
    marcarPanel(false);
    const { prefs } = await pedirAviso<{ prefs: unknown }>("estado", { endpoint: s.endpoint }).catch(() => ({ prefs: true }));
    if (!prefs) await s.unsubscribe();
}
