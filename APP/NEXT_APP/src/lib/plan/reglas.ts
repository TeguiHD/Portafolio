/**
 * Las reglas del plan pagado, sin base de datos ni red: qué días cubre un pago, qué estado es cada uno de Mercado Pago, cómo es
 * la clave de una cuenta y qué falta para poder abrirlo. Las usan el servidor, las páginas y las pruebas.
 */
export type EstadoPlan = "apagado" | "prueba" | "abierto";
export type EstadoSuscripcion = "pendiente" | "activa" | "pausada" | "cancelada";
export type EstadoPago = "aprobado" | "devuelto" | "otro";
/** La versión de /plan/condiciones que se acepta al suscribirse. Si cambian, cambia la fecha. */
export const CONDICIONES = "2026-12-26";

export interface Vendedor { nombre: string; rut: string; domicilio: string; correo: string }
export interface AjustesPlan { estado: EstadoPlan; /** Pesos al mes, con IVA. */ precio: number; /** Lecturas con IA al mes. */ lecturas: number; vendedor: Vendedor }
export const PRECIO = { min: 1000, max: 50_000 }, LECTURAS = { min: 5, max: 300 };
export const PLAN_BASE: AjustesPlan = { estado: "apagado", precio: 2990, lecturas: 30, vendedor: { nombre: "", rut: "", domicilio: "", correo: "" } };

/** Lo que cobra Mercado Pago por una suscripción en Chile con el dinero a 10 días: 2,89 % más IVA (diciembre de 2026). */
export const COMISION = 0.0289 * 1.19;
export const pesos = (n: number) => `$${Math.round(n).toLocaleString("es-CL")}`;

const DIA = 86_400_000;
/** Si el cobro del mes se atrasa, Mercado Pago lo reintenta: mientras tanto se sigue entrando. */
export const GRACIA_DIAS = 3, ARREPENTIRSE_DIAS = 10;

/** El mismo día del mes siguiente; si no existe (31 de enero), el último de ese mes. */
export function mesDespues(d: Date): Date {
    const r = new Date(d), dia = r.getUTCDate(); r.setUTCDate(1); r.setUTCMonth(r.getUTCMonth() + 1);
    r.setUTCDate(Math.min(dia, new Date(Date.UTC(r.getUTCFullYear(), r.getUTCMonth() + 1, 0)).getUTCDate())); return r;
}
export interface Pagado { estado: string; fecha: Date }
/** Hasta cuándo está pagado: un mes desde el último pago que sigue en pie. null si no hay ninguno. */
export function pagadoHasta(pagos: Pagado[]): Date | null {
    const f = pagos.filter((p) => p.estado === "aprobado").map((p) => mesDespues(p.fecha).getTime()); return f.length ? new Date(Math.max(...f)) : null;
}
export function vigente(s: { estado: string; pagos: Pagado[] }, ahora = new Date()): boolean {
    const h = pagadoHasta(s.pagos); return !!h && ahora.getTime() < h.getTime() + (s.estado === "activa" ? GRACIA_DIAS * DIA : 0);
}
/** Los primeros 10 días desde el primer pago se puede deshacer todo. Solo si hay un único pago: después ya no es un arrepentimiento. Los rechazados no cuentan. */
export function puedeArrepentirse(pagos: Pagado[], ahora = new Date()): boolean {
    const p = pagos.filter((x) => x.estado !== "otro"); return p.length === 1 && p[0]!.estado === "aprobado" && ahora.getTime() - p[0]!.fecha.getTime() < ARREPENTIRSE_DIAS * DIA;
}

/** Los estados de una suscripción (preapproval) en Mercado Pago. «canceled» y «cancelled» aparecen los dos en su documentación. */
export const estadoDeMP = (s: unknown): EstadoSuscripcion | null => (s === "authorized" ? "activa" : s === "pending" ? "pendiente" : s === "paused" ? "pausada" : s === "cancelled" || s === "canceled" ? "cancelada" : null);
export const estadoDePago = (s: unknown): EstadoPago => (s === "approved" ? "aprobado" : s === "refunded" || s === "charged_back" || s === "cancelled" ? "devuelto" : "otro");

// ── La clave de la cuenta ──
/** Sin vocales ni letras que se confunden. 20 de estas son unos 96 bits: no se adivina. */
export const ALFABETO_CLAVE = "bcdfghjkmnpqrstvwxyz23456789", LARGO_CLAVE = 20;
export const conGuiones = (c: string) => c.match(/.{1,5}/g)?.join("-") ?? "";
/** La clave como se guarda, aunque la peguen con espacios, guiones o mayúsculas. null si no tiene la forma. */
export function limpiarClave(texto: unknown): string | null {
    if (typeof texto !== "string" || texto.length > 60) return null;
    const c = texto.toLowerCase().replace(/[\s\u2010-\u2015-]/g, ""); return c.length === LARGO_CLAVE && [...c].every((x) => ALFABETO_CLAVE.includes(x)) ? c : null;
}

// ── Abrirlo ──
/** RUT chileno con su dígito verificador. */
export function rutBueno(texto: string): boolean {
    const r = texto.replace(/[.\s-]/g, "").toUpperCase(), m = /^(\d{7,8})([\dK])$/.exec(r); if (!m) return false;
    let suma = 0, f = 2; for (const d of [...m[1]!].reverse()) { suma += Number(d) * f; f = f === 7 ? 2 : f + 1; }
    const v = 11 - (suma % 11); return m[2] === (v === 11 ? "0" : v === 10 ? "K" : String(v));
}
const CORREO = /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/;
export const correoBueno = (c: string) => c.length <= 120 && CORREO.test(c);
/** Qué falta para pasar a un estado. La ley pide que quien compra sepa a quién le compra. */
export function loQueFalta(a: AjustesPlan, claves: { cobro: { deverdad: boolean } | null; avisos: boolean }, estado: EstadoPlan = a.estado): string[] {
    if (estado === "apagado") return [];
    const f: string[] = []; if (!claves.cobro) f.push("La clave de cobro de Mercado Pago"); else if (estado === "abierto" && !claves.cobro.deverdad) f.push("Una clave de cobro de producción: la guardada es de prueba");
    if (!claves.avisos) f.push("La clave secreta de los avisos");
    if (estado === "abierto") { const v = a.vendedor; if (!v.nombre || !v.domicilio || !rutBueno(v.rut) || !correoBueno(v.correo)) f.push("Los datos de quien vende: nombre, RUT, domicilio y correo"); }
    return f;
}
/** Las claves de prueba de Mercado Pago empiezan con TEST-. Las de una cuenta de prueba también son APP_USR-: eso solo se sabe al cobrar. */
export const claveDeVerdad = (c: string) => c.startsWith("APP_USR-");
export function claveMercadoMal(cual: "mercadopago" | "mercadopago-avisos", clave: string): string | null {
    if (!clave) return "Pega la clave.";
    if (cual === "mercadopago") return /^(APP_USR|TEST)-[A-Za-z0-9-]{30,200}$/.test(clave) ? null : "El «Access Token» empieza con APP_USR- o TEST-. Está en «Tus integraciones», en Credenciales.";
    if (/^(APP_USR|TEST)-/.test(clave)) return "Esa es la clave de cobro. Aquí va la clave secreta de «Webhooks».";
    return /^[A-Za-z0-9]{32,128}$/.test(clave) ? null : "La clave secreta está incompleta o trae algo de más. Cópiala de nuevo desde «Webhooks».";
}
