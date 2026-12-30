import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { huellaDe, origenLimite } from "@/lib/ip-uso";
import { checkRateLimit } from "@/lib/redis";
import { fichaDominio, type FichaDominio } from "@/lib/tools/contacto/dominio.server";
import { limpiarEntradaDns, nombreReservado } from "@/lib/tools/dns-consulta";
import { partirDominio } from "@/lib/tools/dominio-parecidos";

/** Desde cuándo existe un dominio y si puede recibir correo. Llega solo el dominio: nunca la dirección ni el teléfono. */
export const dynamic = "force-dynamic";

const entrada = z.object({ dominio: z.string().trim().min(3).max(253).regex(/^[^@\s]+$/) }).strict(), GUARDA_MS = 30 * 60_000, MAX_A_LA_VEZ = 6;
const cache = new Map<string, { at: number; ficha: FichaDominio }>();
let enCurso = 0;

export async function POST(req: NextRequest) {
    const limite = await checkRateLimit(`contacto:${huellaDe(origenLimite(req.headers))}`, 20, 600).catch(() => ({ allowed: false, resetIn: 60 }));
    if (!limite.allowed) return NextResponse.json({ error: "Ya revisaste varios seguidos. Prueba de nuevo en unos minutos." }, { status: 429, headers: { "Retry-After": String(limite.resetIn ?? 60) } });
    const leido = entrada.safeParse(await req.json().catch(() => null)), limpio = leido.success ? limpiarEntradaDns(leido.data.dominio) : null;
    const host = limpio?.tipo === "nombre" ? limpio.nombre : "", partes = host && !nombreReservado(host) ? partirDominio(host) : null;
    if (!partes) return NextResponse.json({ error: "Ese dominio no se puede inscribir." }, { status: 400 });
    const guardada = cache.get(host); if (guardada && Date.now() - guardada.at < GUARDA_MS) return NextResponse.json(guardada.ficha);
    if (enCurso >= MAX_A_LA_VEZ) return NextResponse.json({ error: "Hay varias consultas en curso. Prueba de nuevo en un minuto." }, { status: 503, headers: { "Retry-After": "30" } });
    enCurso++;
    try {
        const ficha = await fichaDominio(partes.dominio, host);
        if (ficha.existe !== null && ficha.recibe !== null) { if (cache.size > 400) cache.clear(); cache.set(host, { at: Date.now(), ficha }); }
        return NextResponse.json(ficha);
    } catch { return NextResponse.json({ error: "No se pudo consultar. Prueba de nuevo." }, { status: 502 }); } finally { enCurso--; }
}
