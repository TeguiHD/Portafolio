import { claveUsoIp } from "./ip-uso";

/** El tope que el proxy aplica a una ruta. `categoria` es la de los ajustes dinámicos (EnforcementExecutor) y los
 * registros; `cuenta` es el contador: una por cada tope y ventana distintos. */
export interface ReglaLimite { categoria: "auth" | "finance" | "admin" | "api" | "page"; cuenta: string; limite: number; ventanaMs: number }

const MINUTO = 60_000;

/**
 * La regla de una ruta. Antes el tope y el contador salían de dos funciones distintas: /api/admin usaba el contador de
 * toda la API con el tope de admin (50/min), y en /api/auth la sesión (30/min) y entrar (10/min) compartían
 * contador. Ahora cada tope cuenta aparte (25-11-2026).
 */
export function reglaLimite(ruta: string): ReglaLimite {
    if (ruta.startsWith("/api/auth")) {
        // La lista de formas de entrar se pide antes de cada intento: con el contador de entrar, cada clave gastaba dos.
        if (/\/(signout|csrf|session|providers)/.test(ruta)) return { categoria: "auth", cuenta: "auth-sesion", limite: 30, ventanaMs: MINUTO };
        // La página de acceso pide un reto al abrirse: con el contador de entrar, recargarla gastaba los intentos de la clave.
        if (ruta === "/api/auth/llaves/entrar") return { categoria: "auth", cuenta: "auth-llaves", limite: 20, ventanaMs: MINUTO };
        // El perfil lee la lista cada vez que se abre y todo lo suyo pide sesión: no gasta los intentos de entrar.
        if (ruta === "/api/auth/llaves" || ruta.startsWith("/api/auth/llaves/")) return { categoria: "auth", cuenta: "llaves-perfil", limite: 40, ventanaMs: MINUTO };
        return { categoria: "auth", cuenta: "auth", limite: 10, ventanaMs: MINUTO };
    }
    if (ruta.startsWith("/api/finance/ocr")) return { categoria: "finance", cuenta: "ocr", limite: 10, ventanaMs: MINUTO };
    if (ruta.startsWith("/api/finance")) return { categoria: "api", cuenta: "finance", limite: 100, ventanaMs: MINUTO };
    if (ruta.startsWith("/api/admin")) return { categoria: "admin", cuenta: "admin", limite: 50, ventanaMs: MINUTO };
    // El amigo secreto cuenta aparte: un grupo entero en el mismo Wi-Fi agotaría los 100 por minuto de toda la API.
    if (ruta.startsWith("/api/amigo-secreto")) return { categoria: "api", cuenta: "amigo", limite: 240, ventanaMs: MINUTO };
    // Los avisos de Mercado Pago llegan todos de las mismas pocas direcciones: con el contador general, un día movido los rechazaría.
    if (ruta === "/api/plan/aviso") return { categoria: "api", cuenta: "plan-aviso", limite: 300, ventanaMs: MINUTO };
    // Una pantalla del mapa pide unas 12 teselas del fondo, y al arrastrar vienen más: con el contador general, un paseo por Chile lo agotaba.
    if (ruta.startsWith("/api/mapa/mundo/") || ruta.startsWith("/api/mapa/base/") || ruta.startsWith("/api/mapa/capa/")) return { categoria: "api", cuenta: "mapa-base", limite: 600, ventanaMs: MINUTO };
    // Cada hora del pronóstico es un pedido: recorrer las 48 del viento, la temperatura y la lluvia pasaba de 100 en un minuto.
    if (ruta.startsWith("/api/mapa/")) return { categoria: "api", cuenta: "mapa", limite: 300, ventanaMs: MINUTO };
    // Para entregar un par de fotos de satélite se bajan unos 8 MB: va aparte y con poco.
    if (ruta === "/api/planeta/fotos") return { categoria: "api", cuenta: "planeta-fotos", limite: 20, ventanaMs: MINUTO };
    // Cada persona baja cuatro archivos al entrar y dos por cada lugar: un curso entero en la misma red agotaba los 100 de toda la API.
    if (ruta.startsWith("/api/planeta/")) return { categoria: "api", cuenta: "planeta", limite: 300, ventanaMs: MINUTO };
    if (ruta.startsWith("/api/")) return { categoria: "api", cuenta: "api", limite: 100, ventanaMs: MINUTO };
    return { categoria: "page", cuenta: "page", limite: 100, ventanaMs: MINUTO };
}

/**
 * La clave del límite de pedidos del proxy: quién (una IPv4 tal cual, una IPv6 por su prefijo /64) y qué contador. Con la
 * IPv6 completa, quien tiene un /64 (lo normal en una conexión) cambiaba el final de la dirección en cada pedido y no
 * llegaba nunca al límite (24-11-2026).
 */
export function claveLimiteProxy(ip: string, ruta: string): string {
    return `ratelimit:${claveUsoIp(ip)}:${reglaLimite(ruta).cuenta}`;
}

/**
 * Si este pedido es el primero sobre el tope en su ventana: solo ese suma una falta. Antes sumaba cada pedido
 * rechazado, y tres rechazos en el mismo minuto bloqueaban 15 min; ahora hacen falta tres minutos excedidos.
 */
export function esPrimerExceso(cuenta: number, limite: number): boolean {
    return cuenta === limite + 1;
}

/** Cuántos contadores caben en memoria cuando no hay Redis: unos 2 MB. */
export const TOPE_CONTADORES = 10_000;
/**
 * Hace lugar antes de anotar a alguien nuevo: salen los vencidos y, si siguen siendo muchos, el décimo más antiguo. Sin esto,
 * con Redis caído, cada dirección que pasaba por el sitio dejaba su contador para siempre.
 */
export function hacerLugar<T>(contadores: Map<string, T>, vencido: (c: T) => boolean, tope = TOPE_CONTADORES): void {
    if (contadores.size < tope) return;
    for (const [k, c] of contadores) if (vencido(c)) contadores.delete(k);
    if (contadores.size < tope) return;
    let sobran = Math.ceil(tope / 10);
    for (const k of contadores.keys()) { if (sobran-- <= 0) break; contadores.delete(k); }
}
