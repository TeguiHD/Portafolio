/**
 * Los dos nombres de la dirección de una cotización (/cotizacion/<cliente>/<cotización>), o null si no tienen la forma con que
 * se generan. Las acciones del servidor los reciben del navegador y los usan en claves de Redis: sin este filtro, uno de 1 MB
 * inventado en cada llamada bastaba para llenarlo.
 */
const FORMA = /^[a-z0-9-]{1,120}$/;
export function slugsDeCotizacion(cliente: unknown, cotizacion: unknown): { cliente: string; cotizacion: string } | null {
    return typeof cliente === "string" && typeof cotizacion === "string" && FORMA.test(cliente) && FORMA.test(cotizacion) ? { cliente, cotizacion } : null;
}
