import { prisma } from "@/lib/prisma";
import { caraEnChat } from "./caras";
import type { SesionAmigo } from "./sesion";
import { LIMITES, limpiarTexto } from "./validar";

/**
 * El chat del amigo secreto: cada persona tiene dos conversaciones, con quien le toca regalar («regalo») y con quien le
 * regala («recibo»). Regla de este archivo: a quien recibe nunca le llega nada que identifique a quien le escribe (ni su
 * nombre, ni su identificador, ni su cara del listado), y quien organiza no puede leer ninguna.
 */
export const LADOS = ["regalo", "recibo"] as const;
export type Lado = (typeof LADOS)[number];
export const esLado = (x: unknown): x is Lado => LADOS.includes(x as Lado);

export interface Mensaje { n: number; mio: boolean; texto: string; cuando: string }
export interface Conversacion {
    /** La cara del otro lado y la propia, tal como se ven en esta conversación. */
    cara: number;
    miCara: number;
    mensajes: Mensaje[];
    /** Cuántos del otro lado no se han leído. */
    sinLeer: number;
    /** Quién la tiene en silencio: mientras tanto no pasa ningún mensaje, en ninguna dirección. */
    silencio: "mio" | "suyo" | null;
}
export type Chat = Record<Lado, Conversacion>;
export type Cursores = Record<Lado, number>;

const MIEMBRO = { id: true, readAsGiver: true, readAsReceiver: true, mutedAsGiver: true, mutedAsReceiver: true, givesToId: true } as const;
type Miembro = { id: string; readAsGiver: number; readAsReceiver: number; mutedAsGiver: boolean; mutedAsReceiver: boolean; givesToId: string | null };

/** Quien pide y los dos extremos de sus conversaciones, o null si esta sesión no es de alguien que juega en ese grupo. */
async function extremos(s: SesionAmigo | null, grupo: string): Promise<{ yo: Miembro; destino: Miembro; quienMeRegala: Miembro } | null> {
    const mio = s?.entradas.flatMap((e) => (e.g === grupo && "m" in e ? [e.m] : []))[0];
    if (!mio) return null;
    const yo = await prisma.secretSantaMember.findFirst({ where: { id: mio, groupId: grupo, group: { deleteAfter: { gt: new Date() } } }, select: MIEMBRO });
    if (!yo?.givesToId) return null;
    const otros = await prisma.secretSantaMember.findMany({ where: { groupId: grupo, OR: [{ id: yo.givesToId }, { givesToId: yo.id }] }, select: MIEMBRO });
    const destino = otros.find((m) => m.id === yo.givesToId), quienMeRegala = otros.find((m) => m.givesToId === yo.id);
    return destino && quienMeRegala ? { yo, destino, quienMeRegala } : null;
}
type Extremos = NonNullable<Awaited<ReturnType<typeof extremos>>>;

/** La conversación se reconoce por quien regala: en «regalo» soy yo, y en «recibo», quien me regala. */
const deQuien = (e: Extremos, lado: Lado) => (lado === "regalo" ? e.yo.id : e.quienMeRegala.id);
function silencio(e: Extremos, lado: Lado): Conversacion["silencio"] {
    if (lado === "regalo" ? e.yo.mutedAsGiver : e.yo.mutedAsReceiver) return "mio";
    return (lado === "regalo" ? e.destino.mutedAsReceiver : e.quienMeRegala.mutedAsGiver) ? "suyo" : null;
}

/** Las dos conversaciones de quien pide, con lo que llegó después de cada cursor (o los últimos 100). */
export async function leerChat(s: SesionAmigo | null, grupo: string, desde: Cursores): Promise<Chat | null> {
    const e = await extremos(s, grupo);
    if (!e) return null;
    const conversacion = async (lado: Lado): Promise<Conversacion> => {
        const giverId = deQuien(e, lado), regalo = lado === "regalo";
        const [ultimos, sinLeer] = await Promise.all([
            prisma.secretSantaMessage.findMany({ where: { giverId, n: { gt: desde[lado] } }, orderBy: { n: "desc" }, take: 100, select: { n: true, fromGiver: true, text: true, sentAt: true } }),
            prisma.secretSantaMessage.count({ where: { giverId, fromGiver: !regalo, n: { gt: regalo ? e.yo.readAsGiver : e.yo.readAsReceiver } } }),
        ]);
        return {
            cara: caraEnChat(giverId, !regalo),
            miCara: caraEnChat(giverId, regalo),
            mensajes: ultimos.reverse().map((m) => ({ n: m.n, mio: m.fromGiver === regalo, texto: m.text, cuando: m.sentAt.toISOString() })),
            sinLeer,
            silencio: silencio(e, lado),
        };
    };
    const [regalo, recibo] = await Promise.all(LADOS.map(conversacion));
    return { regalo: regalo!, recibo: recibo! };
}

export type Envio = { ok: true; mensaje: Mensaje } | { ok: false; motivo: "ajeno" | "vacio" | "silencio" | "lleno" | "limite" };

/** Escribe en una de las dos. `permitir` recibe a quien escribe: el tope es por persona, no por red. */
export async function escribir(s: SesionAmigo | null, grupo: string, lado: Lado, bruto: string, permitir: (persona: string) => Promise<boolean>): Promise<Envio> {
    const e = await extremos(s, grupo);
    if (!e) return { ok: false, motivo: "ajeno" };
    const texto = limpiarTexto(bruto, LIMITES.mensaje, true);
    if (!texto) return { ok: false, motivo: "vacio" };
    if (silencio(e, lado)) return { ok: false, motivo: "silencio" };
    if (!(await permitir(e.yo.id))) return { ok: false, motivo: "limite" };
    const giverId = deQuien(e, lado), fromGiver = lado === "regalo";
    // Los dos pueden escribir a la vez: la fila de quien regala hace de turno, y cada mensaje toma el número que sigue.
    return prisma.$transaction(async (tx): Promise<Envio> => {
        await tx.$queryRaw`SELECT id FROM "SecretSantaMember" WHERE id = ${giverId} FOR UPDATE`;
        const ultimo = (await tx.secretSantaMessage.aggregate({ where: { giverId }, _max: { n: true } }))._max.n ?? 0;
        if (ultimo >= LIMITES.conversacion) return { ok: false, motivo: "lleno" };
        const m = await tx.secretSantaMessage.create({ data: { giverId, n: ultimo + 1, fromGiver, text: texto }, select: { n: true, text: true, sentAt: true } });
        return { ok: true, mensaje: { n: m.n, mio: true, texto: m.text, cuando: m.sentAt.toISOString() } };
    });
}

/** Anota hasta dónde se leyó. Nunca retrocede ni pasa del último mensaje, y el otro lado no se entera. */
export async function marcarLeido(s: SesionAmigo | null, grupo: string, lado: Lado, hasta: number): Promise<boolean> {
    const e = await extremos(s, grupo);
    if (!e) return false;
    const ultimo = (await prisma.secretSantaMessage.aggregate({ where: { giverId: deQuien(e, lado) }, _max: { n: true } }))._max.n ?? 0;
    const n = Math.min(hasta, ultimo), campo = lado === "regalo" ? "readAsGiver" : "readAsReceiver";
    await prisma.secretSantaMember.updateMany({ where: { id: e.yo.id, [campo]: { lt: n } }, data: { [campo]: n } });
    return true;
}

/** Pone o saca el silencio. Solo lo saca quien lo puso. */
export async function silenciar(s: SesionAmigo | null, grupo: string, lado: Lado, si: boolean): Promise<boolean> {
    const e = await extremos(s, grupo);
    if (!e) return false;
    await prisma.secretSantaMember.update({ where: { id: e.yo.id }, data: lado === "regalo" ? { mutedAsGiver: si } : { mutedAsReceiver: si } });
    return true;
}
