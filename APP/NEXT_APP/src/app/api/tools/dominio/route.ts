import { domainToASCII, domainToUnicode } from "node:url";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { huellaDe, origenLimite } from "@/lib/ip-uso";
import { checkRateLimit } from "@/lib/redis";
import { limpiarEntradaDns, nombreReservado } from "@/lib/tools/dns-consulta";
import { preguntasDns } from "@/lib/tools/dominio-dns.server";
import { partirDominio } from "@/lib/tools/dominio-parecidos";
import { revisarDominio } from "@/lib/tools/dominio-revision";

/** Quién puede mandar correos en nombre de un dominio y qué dominios parecidos existen. Cada revisión son unas cien preguntas al DNS público. */
export const dynamic = "force-dynamic";

const entrada = z.object({ dominio: z.string().trim().min(1).max(300) });
const PLAZO_MS = 5500, CACHE_MS = 10 * 60_000, MAX_A_LA_VEZ = 3, MALO = "Escribe un dominio que se pueda inscribir, como ejemplo.cl.";
const cache = new Map<string, { at: number; cuerpo: unknown }>();
let enCurso = 0;

export async function POST(req: NextRequest) {
    const limite = await checkRateLimit(`dominio:${huellaDe(origenLimite(req.headers))}`, 6, 600).catch(() => ({ allowed: false, resetIn: 60 }));
    if (!limite.allowed) return NextResponse.json({ error: "Ya revisaste varios dominios seguidos. Prueba de nuevo en unos minutos." }, { status: 429, headers: { "Retry-After": String(limite.resetIn ?? 60) } });

    const leido = entrada.safeParse(await req.json().catch(() => null)), limpio = leido.success ? limpiarEntradaDns(leido.data.dominio) : null;
    const ascii = limpio?.tipo === "nombre" ? domainToASCII(limpio.nombre) : "", partes = ascii && !nombreReservado(ascii) ? partirDominio(ascii) : null;
    if (!partes) return NextResponse.json({ error: MALO }, { status: 400 });

    const reciente = cache.get(partes.dominio);
    if (reciente && Date.now() - reciente.at < CACHE_MS) return NextResponse.json(reciente.cuerpo);
    if (enCurso >= MAX_A_LA_VEZ) return NextResponse.json({ error: "Hay varias revisiones en curso. Prueba de nuevo en un minuto." }, { status: 503, headers: { "Retry-After": "60" } });

    enCurso++;
    const dns = preguntasDns(PLAZO_MS);
    try {
        const legible = domainToUnicode(partes.dominio), r = await revisarDominio(partes.dominio, dns.preguntas, legible === partes.dominio ? undefined : legible);
        // Una revisión con huecos no se guarda: quien repite puede tener mejor suerte.
        if (r.existe !== null && !r.sinRespuesta && r.correo?.filas.every((f) => f.estado !== "sin datos")) {
            if (cache.size > 300) cache.clear();
            const esta = { at: Date.now(), cuerpo: r }; cache.set(partes.dominio, esta);
            setTimeout(() => { if (cache.get(partes.dominio) === esta) cache.delete(partes.dominio); }, CACHE_MS).unref();
        }
        return NextResponse.json(r);
    } catch {
        return NextResponse.json({ error: "No se pudo revisar el dominio. Prueba de nuevo." }, { status: 502 });
    } finally {
        dns.cierra(); enCurso--;
    }
}
