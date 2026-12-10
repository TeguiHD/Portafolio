import { NextResponse, type NextRequest } from "next/server";
import { ipCliente } from "@/lib/ip-cliente";
import { claveUsoIp } from "@/lib/ip-uso";
import { checkRateLimit } from "@/lib/redis";

/** La misma respuesta para un secreto mal escrito, desconocido o de un grupo borrado: no se distingue cuál fue. */
export const NO_SIRVE = "Este enlace no sirve o el grupo ya se borró.";
export const NO_ES_TUYO = "Ese grupo no existe o no eres parte de él.";

export function mal(status: number, error: string, extra: Record<string, unknown> = {}): NextResponse {
    return NextResponse.json({ error, ...extra }, { status });
}

export const listo = () => new NextResponse(null, { status: 204 });

/** Tope por red (una IPv6 cuenta por su /64), con el Redis del sitio. */
export async function dentroDelLimite(request: NextRequest, cuenta: string, limite: number, segundos: number): Promise<boolean> {
    const r = await checkRateLimit(`amigo:${cuenta}:${claveUsoIp(ipCliente(request.headers))}`, limite, segundos);
    return r.allowed;
}

/** El cuerpo como objeto JSON, o null si no lo es o pasa de 20 KB. */
export async function leerJson(request: NextRequest): Promise<Record<string, unknown> | null> {
    const texto = await request.text();
    if (texto.length > 20_000) return null;
    try {
        const v = JSON.parse(texto) as unknown;
        return typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
    } catch {
        return null;
    }
}

/** La fecha de hoy en Chile, AAAA-MM-DD. */
export const hoyEnChile = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago" }).format(new Date());
