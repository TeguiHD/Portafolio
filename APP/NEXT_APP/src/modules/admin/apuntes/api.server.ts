import "server-only";
import { NextResponse } from "next/server";
import type { Role } from "@/generated/prisma/client";
import { faltaDosPasos } from "@/lib/politica-acceso.server";
import { verifySessionForApi } from "@/lib/auth/dal";
import { FALTA_IDENTIDAD } from "@/lib/identidad";
import { getUserEffectivePermissions } from "@/lib/permission-check";

export const responder = (cuerpo: object, status = 200) => NextResponse.json(cuerpo, { status, headers: { "Cache-Control": "private, no-store" } });
export const NO_ESTA = () => responder({ error: "Ese apunte ya no existe." }, 404);
export const CONFIRMA = () => responder({ error: "Confirma que eres tú.", codigo: FALTA_IDENTIDAD }, 428);

/** Quién pide, si puede usar los apuntes; si no, la respuesta que corresponde. */
export async function autorizaApuntes(): Promise<{ id: string; role: Role; permisos: Set<string> } | NextResponse> {
    const s = await verifySessionForApi(); if (!s) return responder({ error: "Tu sesión venció. Entra de nuevo." }, 401);
    const permisos = await getUserEffectivePermissions(s.user.id, s.user.role);
    if (await faltaDosPasos(s.user.mfaEnabled) || !permisos.has("notes.own")) return responder({ error: "Sin permiso" }, 403);
    return { id: s.user.id, role: s.user.role, permisos };
}
