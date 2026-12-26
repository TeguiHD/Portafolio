import { NextResponse, type NextRequest } from "next/server";
import { ipCliente } from "@/lib/ip-cliente";
import { claveUsoIp } from "@/lib/ip-uso";
import { checkRateLimit } from "@/lib/redis";
import { hayQuienPague } from "./suscripciones.server";
import { planVisible } from "./ajustes.server";

export const bien = (d: object = {}) => NextResponse.json(d, { headers: { "Cache-Control": "private, no-store" } });
export const mal = (status: number, error: string, extra: object = {}) => NextResponse.json({ error, ...extra }, { status, headers: { "Cache-Control": "private, no-store" } });
export const NO_EXISTE = () => mal(404, "No existe.");
export const SIN_SESION = () => mal(401, "Tu sesión terminó. Entra de nuevo con tu clave.");
export const MUCHAS = () => mal(429, "Van muchos intentos seguidos. Espera unos minutos.");

/** Tope por red, aparte del general del proxy. */
export const cabeRed = async (r: NextRequest, cuenta: string, limite: number, segundos: number) => (await checkRateLimit(`plan:${cuenta}:${claveUsoIp(ipCliente(r.headers))}`, limite, segundos)).allowed;
export const cabeCuenta = async (cuentaId: string, cuenta: string, limite: number, segundos: number) => (await checkRateLimit(`plan:${cuenta}:c:${cuentaId}`, limite, segundos)).allowed;

export async function leerCuerpo(r: NextRequest, maximo = 4_000): Promise<Record<string, unknown> | null> {
    if (Number(r.headers.get("content-length") ?? 0) > maximo) return null;
    const t = await r.text(); if (t.length > maximo) return null;
    try { const v = JSON.parse(t) as unknown; return typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null; } catch { return null; }
}
/** Si la zona de la cuenta existe para quien pide: el plan está a la vista, o queda alguien pagando que tiene que poder entrar y cancelar. */
export const zonaAbierta = async () => !!(await planVisible()) || (await hayQuienPague());
