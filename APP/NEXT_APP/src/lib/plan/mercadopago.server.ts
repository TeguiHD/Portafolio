import "server-only";
import { z } from "zod";
import { logger } from "@/lib/logger";
import { abrirClave } from "@/lib/ia-propia/claves.server";

/**
 * Lo que el plan usa de la API de Mercado Pago: crear una suscripción sin medio de pago (la persona paga en la página de ellos),
 * consultarla, ver sus cobros, cancelarla y devolver un pago. Toda respuesta se revisa con zod antes de creerle.
 */
const API = "https://api.mercadopago.com";
/** Para las pruebas: un servicio falso en esta misma máquina. Cualquier otra dirección se ignora. */
const base = () => (/^http:\/\/127\.0\.0\.1:\d+$/.test(process.env.MERCADOPAGO_API_URL ?? "") ? process.env.MERCADOPAGO_API_URL! : API);

const numero = z.union([z.number(), z.string().transform(Number)]), id = z.union([z.string().max(80), z.number()]).transform(String), fecha = z.string().max(40).transform((s) => new Date(s)).refine((d) => !Number.isNaN(d.getTime()));
const Preaprobacion = z.object({ id: z.string().min(4).max(80), status: z.string(), external_reference: id.nullish(), init_point: z.string().max(600).nullish(), next_payment_date: fecha.nullish().catch(null), auto_recurring: z.object({ transaction_amount: numero, currency_id: z.string() }).nullish() });
const Factura = z.object({ id, preapproval_id: z.string().max(80).nullish(), debit_date: fecha.nullish().catch(null), date_created: fecha.nullish().catch(null), transaction_amount: numero.nullish(), currency_id: z.string().nullish(), payment: z.object({ id: id.nullish(), status: z.string().nullish() }).nullish() });
const Facturas = z.object({ paging: z.object({ total: z.number() }).nullish(), results: z.array(Factura) });
const Pago = z.object({ id, status: z.string(), external_reference: id.nullish(), live_mode: z.boolean().nullish(), transaction_amount: numero.nullish(), date_approved: fecha.nullish().catch(null) });
export type PreaprobacionMP = z.output<typeof Preaprobacion>;
export type FacturaMP = z.output<typeof Factura>;

export type Falla = "sin-clave" | "clave" | "rechazo" | "no-esta" | "caida";
export type Respuesta<T> = { ok: true; d: T } | { ok: false; falla: Falla };

async function pedir<T>(forma: z.ZodType<T>, metodo: "GET" | "POST" | "PUT", ruta: string, cuerpo?: object, unica?: string): Promise<Respuesta<T>> {
    const clave = await abrirClave("mercadopago"); if (!clave) return { ok: false, falla: "sin-clave" };
    const que = ruta.split(/[/?]/)[1];
    try {
        const r = await fetch(base() + ruta, {
            method: metodo, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(12_000),
            headers: { Authorization: `Bearer ${clave}`, ...(cuerpo ? { "Content-Type": "application/json" } : {}), ...(unica ? { "X-Idempotency-Key": unica } : {}) }, body: cuerpo && JSON.stringify(cuerpo),
        });
        const d = await r.json().catch(() => null) as unknown;
        if (!r.ok) { logger.warn("[plan] Mercado Pago no aceptó", { metodo, que, estado: r.status }); return { ok: false, falla: r.status === 401 || r.status === 403 ? "clave" : r.status === 404 ? "no-esta" : r.status < 500 ? "rechazo" : "caida" }; }
        const p = forma.safeParse(d); if (p.success) return { ok: true, d: p.data };
        logger.warn("[plan] Mercado Pago respondió algo que no se entiende", { metodo, que, donde: p.error.issues[0]?.path.join(".") }); return { ok: false, falla: "caida" };
    } catch { logger.warn("[plan] Sin respuesta de Mercado Pago", { metodo, que }); return { ok: false, falla: "caida" }; }
}
const en = encodeURIComponent;

export const crearPreaprobacion = (d: { referencia: string; correo: string; monto: number; motivo: string; vuelta: string }) => pedir(Preaprobacion, "POST", "/preapproval", {
    reason: d.motivo, external_reference: d.referencia, payer_email: d.correo, back_url: d.vuelta, status: "pending", auto_recurring: { frequency: 1, frequency_type: "months", transaction_amount: d.monto, currency_id: "CLP" },
}, d.referencia);
export const verPreaprobacion = (mpId: string) => pedir(Preaprobacion, "GET", `/preapproval/${en(mpId)}`);
export async function cancelarPreaprobacion(mpId: string): Promise<Respuesta<PreaprobacionMP>> {
    // Su documentación escribe el estado de las dos formas: si rechaza una, se prueba la otra.
    const r = await pedir(Preaprobacion, "PUT", `/preapproval/${en(mpId)}`, { status: "cancelled" }); return r.ok || r.falla !== "rechazo" ? r : pedir(Preaprobacion, "PUT", `/preapproval/${en(mpId)}`, { status: "canceled" });
}
const POR_PAGINA = 50;
/** Los últimos cobros de una suscripción. */
export async function verFacturas(mpId: string): Promise<Respuesta<FacturaMP[]>> {
    const de = (o: number) => pedir(Facturas, "GET", `/authorized_payments/search?preapproval_id=${en(mpId)}&limit=${POR_PAGINA}&offset=${o}`), r = await de(0); if (!r.ok) return r;
    const total = r.d.paging?.total ?? 0; if (total <= POR_PAGINA) return { ok: true, d: r.d.results };
    const u = await de(total - POR_PAGINA); return u.ok ? { ok: true, d: [...r.d.results, ...u.d.results] } : u;
}
export const verFactura = (f: string) => pedir(Factura, "GET", `/authorized_payments/${en(f)}`);
export const verPago = (p: string) => pedir(Pago, "GET", `/v1/payments/${en(p)}`);
export const devolverPago = (p: string) => pedir(z.object({ id, status: z.string().nullish() }), "POST", `/v1/payments/${en(p)}/refunds`, {}, `devolver-${p}`);

/** A dónde se manda a pagar: solo a una página de Mercado Pago. */
export function paginaDePago(url: string | null | undefined): string | null {
    try { const u = new URL(url ?? ""); return (u.protocol === "https:" && /(^|\.)mercadopago\.(cl|com)$/.test(u.hostname)) || (base() !== API && u.origin === base()) ? u.href : null; } catch { return null; }
}

/** Una consulta que no cambia nada, para saber si la clave de cobro sirve. */
export const probarMercadoPago = () => pedir(z.object({ results: z.array(z.unknown()) }), "GET", "/preapproval/search?limit=1");
