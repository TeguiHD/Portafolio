import "server-only";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { confirmaAlEntrar } from "@/lib/auth/nivel";
import { prisma } from "@/lib/prisma";
import { FALTA_IDENTIDAD, MINUTOS_IDENTIDAD } from "@/lib/identidad";

/**
 * Confirmar que quien tiene la sesión abierta es su dueño. Un panel que quedó abierto deja mirar, pero no abrir un apunte
 * reservado, exportar todo ni cambiar permisos: eso pide de nuevo la llave, el código o la clave, y vale unos minutos en esta sesión.
 * Entrar recién también cuenta si se entró con la llave o con los dos pasos; solo con la clave, no.
 */
const tokenDeSesion = async () => (await auth())?.user?.sessionTokenId ?? null;

/** Hasta cuándo vale la última confirmación de esta sesión, o null si ya no vale. */
export async function identidadHasta(): Promise<Date | null> {
    const tokenId = await tokenDeSesion(); if (!tokenId) return null;
    const s = await prisma.userSession.findUnique({ where: { tokenId }, select: { createdAt: true, confirmadaEn: true, ingreso: true } }); if (!s) return null;
    const hasta = new Date(Math.max(confirmaAlEntrar(s.ingreso) ? s.createdAt.getTime() : 0, s.confirmadaEn?.getTime() ?? 0) + MINUTOS_IDENTIDAD * 60_000);
    return hasta.getTime() > Date.now() ? hasta : null;
}
export const identidadReciente = async () => (await identidadHasta()) !== null;

/** Para las rutas delicadas: null si se confirmó hace poco, o la respuesta que hace que el panel lo pida (fetchConIdentidad). */
export const faltaIdentidad = async () => ((await identidadReciente()) ? null : NextResponse.json({ error: "Confirma que eres tú.", codigo: FALTA_IDENTIDAD }, { status: 428, headers: { "Cache-Control": "private, no-store" } }));

export async function anotarIdentidad(): Promise<void> {
    const tokenId = await tokenDeSesion();
    if (tokenId) await prisma.userSession.updateMany({ where: { tokenId, isActive: true }, data: { confirmadaEn: new Date() } });
}
