import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { hoyEnChile } from "@/lib/ia-propia/index.server";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { SITE_URL } from "@/lib/seo/metadata";
import { cancelarPreaprobacion, crearPreaprobacion, devolverPago, paginaDePago, verFactura, verFacturas, verPago, verPreaprobacion, type FacturaMP } from "./mercadopago.server";
import { CONDICIONES, estadoDeMP, estadoDePago, pagadoHasta, puedeArrepentirse, vigente, type AjustesPlan } from "./reglas";

/**
 * Las suscripciones. Lo que manda es lo que responde la API de Mercado Pago: ni el navegador ni un aviso pueden activar nada, solo
 * pedir que se consulte. Una suscripción calza si trae nuestra referencia, el monto con que se creó y pesos chilenos.
 */
const CON_PAGOS = { pagos: { orderBy: { fecha: "desc" } } } as const satisfies Prisma.PlanSuscripcionInclude;
export type Suscripcion = Prisma.PlanSuscripcionGetPayload<{ include: typeof CON_PAGOS }>;
export type Resultado = "lista" | "no-es" | "caida";
const DIA = 86_400_000, HORA = 3_600_000;

/** Un cobro de Mercado Pago como se guarda aquí, o null si todavía no hay pago o no es de esta suscripción. */
function aPago(f: FacturaMP, s: { id: string; mpId: string; monto: number; prueba: boolean }) {
    const p = f.payment, fecha = f.debit_date ?? f.date_created; if (!p?.id || !p.status || !fecha || (f.preapproval_id && f.preapproval_id !== s.mpId)) return null;
    const calza = (f.transaction_amount == null || f.transaction_amount === s.monto) && (f.currency_id == null || f.currency_id === "CLP");
    if (!calza) logger.warn("[plan] Un cobro no calza con la suscripción", { suscripcion: s.id });
    return { id: p.id, suscripcionId: s.id, monto: Math.round(f.transaction_amount ?? s.monto), estado: calza ? estadoDePago(p.status) : "otro", prueba: s.prueba, fecha };
}

/** Pregunta a Mercado Pago cómo está una suscripción y guarda lo que responda. */
export async function sincronizar(mpId: string): Promise<Resultado> {
    const r = await verPreaprobacion(mpId); if (!r.ok) return r.falla === "no-esta" ? "no-es" : "caida";
    const m = r.d, s = m.external_reference ? await prisma.planSuscripcion.findUnique({ where: { id: m.external_reference }, include: CON_PAGOS }) : null;
    if (!s || m.id !== mpId || (s.mpId && s.mpId !== m.id)) return "no-es";
    const estado = estadoDeMP(m.status);
    if (!estado || m.auto_recurring?.transaction_amount !== s.monto || m.auto_recurring.currency_id !== "CLP") { logger.warn("[plan] Una suscripción no calza con la nuestra", { suscripcion: s.id }); return "no-es"; }
    const f = await verFacturas(m.id); if (!f.ok && f.falla !== "no-esta") return "caida";
    const pagos = (f.ok ? f.d : []).map((x) => aPago(x, { ...s, mpId: m.id })).filter((x) => x !== null), ultimo = pagos.filter((p) => p.estado === "aprobado").sort((a, b) => b.fecha.getTime() - a.fecha.getTime())[0];
    // La lista de cobros puede no enterarse de una devolución o un desconocimiento: el pago mismo sí lo dice.
    if (ultimo) { const p = await verPago(ultimo.id); if (p.ok) ultimo.estado = estadoDePago(p.d.status); }
    const devueltos = new Set(s.pagos.filter((p) => p.devueltoEn).map((p) => p.id)), ahora = new Date();
    for (const p of pagos) {
        const e = devueltos.has(p.id) ? "devuelto" : p.estado, nuevo = e === "devuelto" && !devueltos.has(p.id) ? { devueltoEn: ahora } : {};
        await prisma.planPago.upsert({ where: { id: p.id }, create: { ...p, estado: e, ...nuevo }, update: { estado: e, ...nuevo } });
    }
    await prisma.planSuscripcion.update({ where: { id: s.id }, data: { mpId: m.id, estado, revisadaEn: ahora, proximoCobro: estado === "activa" ? m.next_payment_date ?? null : null, ...(estado === "cancelada" && !s.canceladaEn ? { canceladaEn: ahora } : {}) } });
    return "lista";
}

/** Lo que trae un aviso ya verificado. "no-es" es de otra cosa de la misma cuenta de Mercado Pago: se da por recibido. */
export async function atenderAviso(tipo: string, id: string): Promise<Resultado> {
    if (tipo === "subscription_preapproval") return sincronizar(id);
    if (tipo === "subscription_authorized_payment") { const f = await verFactura(id); return f.ok ? (f.d.preapproval_id ? sincronizar(f.d.preapproval_id) : "no-es") : f.falla === "no-esta" ? "no-es" : "caida"; }
    if (tipo === "payment") { const p = await prisma.planPago.findUnique({ where: { id: id.slice(0, 40) }, select: { suscripcion: { select: { mpId: true } } } }); return p?.suscripcion?.mpId ? sincronizar(p.suscripcion.mpId) : "no-es"; }
    return "no-es";
}

const deLaCuenta = (cuentaId: string) => prisma.planSuscripcion.findMany({ where: { cuentaId }, include: CON_PAGOS, orderBy: { creadaEn: "desc" }, take: 20 });
/** Cuánto se confía en lo guardado: poco mientras se espera un pago, un día cuando todo está en orden. */
function vieja(s: Suscripcion, ahora: number): boolean {
    if (!s.mpId || (s.estado === "cancelada" && !vigente(s))) return false;
    const hace = ahora - (s.revisadaEn?.getTime() ?? 0); return hace > (s.estado === "pendiente" ? (ahora - s.creadaEn.getTime() < 2 * DIA ? 5_000 : DIA) : vigente(s) ? DIA : HORA);
}
/** Las suscripciones de una cuenta, puestas al día si hace falta. `yaMismo`: viene volviendo de pagar. */
export async function suscripcionesDe(cuentaId: string, yaMismo = false): Promise<Suscripcion[]> {
    const l = await deLaCuenta(cuentaId), ahora = Date.now(), revisar = l.filter((s) => s.mpId && (vieja(s, ahora) || (yaMismo && s.estado !== "cancelada" && ahora - (s.revisadaEn?.getTime() ?? 0) > 3_000))).slice(0, 3);
    if (!revisar.length) return l;
    await Promise.all(revisar.map((s) => sincronizar(s.mpId!))); return deLaCuenta(cuentaId);
}
/** La que importa mostrar: la vigente, si no la activa, si no la última. */
export const laPrincipal = (l: Suscripcion[]): Suscripcion | null => l.find((s) => vigente(s)) ?? l.find((s) => s.estado === "activa" || s.estado === "pausada") ?? l[0] ?? null;

export type Fallo = { error: string; status: number };
/** Lo que demora, a lo más, abrir la página de pago. Pasado esto, una suscripción sin número de Mercado Pago quedó a medias. */
const ABRIENDO = 2 * 60_000;
const OTRA_ABIERTA: Fallo = { error: "Ya se está abriendo la página de pago en otra pestaña. Espera un momento y vuelve a intentarlo.", status: 409 };
const SIN_RESPUESTA: Fallo = { error: "Mercado Pago no respondió. Vuelve a intentarlo en un minuto.", status: 502 };

/** Crea la suscripción en Mercado Pago y devuelve la página donde se paga. */
export async function empezar(cuentaId: string, correo: string, plan: AjustesPlan): Promise<{ url: string } | Fallo> {
    const l = await suscripcionesDe(cuentaId, true);
    if (l.some((s) => s.estado === "activa" || s.estado === "pausada")) return { error: "Esta cuenta ya tiene una suscripción activa.", status: 409 };
    // Una página de pago abandonada seguiría sirviendo: se cierra antes de abrir otra, para que nadie pague dos veces.
    for (const s of l.filter((x) => x.estado === "pendiente" && x.mpId)) { const r = await cancelarPreaprobacion(s.mpId!); if (!r.ok && r.falla === "caida") return SIN_RESPUESTA; await prisma.planSuscripcion.update({ where: { id: s.id }, data: { estado: "cancelada", canceladaEn: new Date() } }); }
    await prisma.planSuscripcion.deleteMany({ where: { cuentaId, estado: "pendiente", mpId: null, creadaEn: { lt: new Date(Date.now() - ABRIENDO) } } });
    // Dos pestañas a la vez: la base deja una sola pendiente por cuenta, así que la segunda no alcanza a abrir otra página de pago.
    const s = await prisma.planSuscripcion.create({ data: { cuentaId, monto: plan.precio, prueba: plan.estado !== "abierto", condiciones: CONDICIONES }, select: { id: true } })
        .catch((e: unknown) => { if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return null; throw e; });
    if (!s) return OTRA_ABIERTA;
    const r = await crearPreaprobacion({ referencia: s.id, correo, monto: plan.precio, motivo: "Plan mensual de devnico.cl", vuelta: `${SITE_URL}/plan/cuenta?vuelta=1` }), url = r.ok ? paginaDePago(r.d.init_point) : null;
    if (!r.ok || !url) {
        await prisma.planSuscripcion.delete({ where: { id: s.id } });
        if (r.ok) return SIN_RESPUESTA;
        return r.falla === "rechazo" ? { error: "Mercado Pago no aceptó ese correo. Usa el de tu cuenta de Mercado Pago.", status: 400 } : r.falla === "caida" ? SIN_RESPUESTA : { error: "Por ahora no se puede pagar. Ya quedó avisado.", status: 503 };
    }
    await prisma.planSuscripcion.update({ where: { id: s.id }, data: { mpId: r.d.id } }); return { url };
}

/** Deja de cobrar. Lo ya pagado sigue sirviendo hasta que se cumpla. */
export async function cancelar(cuentaId: string): Promise<true | Fallo> {
    const l = (await deLaCuenta(cuentaId)).filter((s) => s.mpId && s.estado !== "cancelada"); if (!l.length) return { error: "No hay nada que cancelar.", status: 409 };
    for (const s of l) {
        const r = await cancelarPreaprobacion(s.mpId!);
        // Si ya estaba cancelada allá, la rechaza: se pregunta cómo quedó antes de dar por hecho nada.
        if (!r.ok || estadoDeMP(r.d.status) !== "cancelada") { await sincronizar(s.mpId!); const q = await prisma.planSuscripcion.findUnique({ where: { id: s.id }, select: { estado: true } }); if (q?.estado !== "cancelada") return { error: "Mercado Pago no confirmó la cancelación. Inténtalo de nuevo; también puedes cancelarla en tu cuenta de Mercado Pago, en Suscripciones.", status: 502 }; continue; }
        await prisma.planSuscripcion.update({ where: { id: s.id }, data: { estado: "cancelada", canceladaEn: new Date(), proximoCobro: null } });
    }
    return true;
}

/** Devuelve un pago entero. Repetirlo no devuelve dos veces: va con la misma llave. */
export async function devolver(pagoId: string): Promise<true | Fallo> {
    const r = await devolverPago(pagoId); if (!r.ok) return r.falla === "caida" ? SIN_RESPUESTA : { error: "Mercado Pago no aceptó la devolución. Puede faltar saldo en la cuenta que vende.", status: 502 };
    await prisma.planPago.update({ where: { id: pagoId }, data: { estado: "devuelto", devueltoEn: new Date() } }); return true;
}
/** El derecho a arrepentirse: cancela y devuelve el único pago, dentro del plazo. */
export async function arrepentirse(cuentaId: string): Promise<true | Fallo> {
    const s = (await suscripcionesDe(cuentaId, true)).find((x) => puedeArrepentirse(x.pagos)); if (!s) return { error: "Ya no está dentro del plazo para devolver el pago.", status: 409 };
    if (s.estado !== "cancelada") { const c = await cancelar(cuentaId); if (c !== true) return c; }
    const d = await devolver(s.pagos.find((p) => p.estado === "aprobado")!.id); return d === true ? true : { ...d, error: `La suscripción quedó cancelada, pero falta la devolución. ${d.error}` };
}

// ── Las lecturas del mes ──
/** El primer día del mes en Chile: el cupo parte de nuevo ese día. */
export const mesDeHoy = () => { const d = hoyEnChile(); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)); };
/** Aparta una lectura. En una sola orden a la base: dos pedidos a la vez no pasan del tope. */
export async function apartar(cuentaId: string, tope: number): Promise<boolean> {
    const mes = mesDeHoy();
    return (await prisma.$executeRaw`INSERT INTO "PlanUso" ("cuentaId", "mes", "lecturas") VALUES (${cuentaId}, ${mes}::date, 1) ON CONFLICT ("cuentaId", "mes") DO UPDATE SET "lecturas" = "PlanUso"."lecturas" + 1 WHERE "PlanUso"."lecturas" < ${tope}`) === 1;
}
export const devolverLectura = async (cuentaId: string): Promise<void> => { await prisma.planUso.updateMany({ where: { cuentaId, mes: mesDeHoy(), lecturas: { gt: 0 } }, data: { lecturas: { decrement: 1 } } }); };
export const usadas = async (cuentaId: string): Promise<number> => (await prisma.planUso.findUnique({ where: { cuentaId_mes: { cuentaId, mes: mesDeHoy() } }, select: { lecturas: true } }))?.lecturas ?? 0;

/** Lo que la página de la cuenta muestra: nada de Mercado Pago salvo el número de cada pago. */
export interface VistaCuenta {
    vigente: boolean; estado: string | null; monto: number | null; hasta: string | null; proximoCobro: string | null; puedeCancelar: boolean; puedeDevolver: boolean; esperandoPago: boolean;
    usadas: number; pagos: { id: string; fecha: string; monto: number; estado: string }[];
}
export async function vistaDe(cuentaId: string, yaMismo = false): Promise<VistaCuenta> {
    const l = await suscripcionesDe(cuentaId, yaMismo), s = laPrincipal(l), pagos = l.flatMap((x) => x.pagos).sort((a, b) => b.fecha.getTime() - a.fecha.getTime()), v = l.some((x) => vigente(x));
    return {
        vigente: v, estado: s?.estado ?? null, monto: s?.monto ?? null, hasta: (s && pagadoHasta(s.pagos))?.toISOString() ?? null, proximoCobro: s?.proximoCobro?.toISOString() ?? null,
        puedeCancelar: l.some((x) => x.estado === "activa" || x.estado === "pausada"), puedeDevolver: l.some((x) => puedeArrepentirse(x.pagos)), esperandoPago: !v && s?.estado === "pendiente",
        usadas: await usadas(cuentaId), pagos: pagos.slice(0, 12).map((p) => ({ id: p.id, fecha: p.fecha.toISOString(), monto: p.monto, estado: p.estado })),
    };
}
/** Si alguien sigue pagando, su cuenta tiene que abrir aunque el plan esté apagado: para usar lo pagado y para cancelar. */
export const hayQuienPague = async (): Promise<boolean> => (await prisma.planSuscripcion.count({ where: { estado: { in: ["activa", "pausada"] } }, take: 1 })) > 0;
