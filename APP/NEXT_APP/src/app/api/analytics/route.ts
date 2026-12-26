import { NextRequest, NextResponse } from "next/server";
import { ipCliente } from "@/lib/ip-cliente";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { hashIdentifier } from "@/lib/security.server";
import { checkRateLimit } from "@/lib/redis";
import { metadatosSeguros } from "@/lib/datos-registro";
import { logger } from "@/lib/logger";
import { hasPermission } from "@/lib/permission-check";
import type { Role } from "@/generated/prisma/client";
import { claveUsoIp } from "@/lib/ip-uso";
import { MAX_CUERPO, deAgente, esDeCentroDeDatos, esNumeroDeVista, esRobot, ipRecortada, leerCierre, seMide } from "@/modules/medidas/reglas";
import { lugarDe } from "@/services/lugar";
import { datosVisitas, diasDelRango } from "@/app/admin/analytics/datos";

// Track page views and CTA clicks (public endpoint, rate-limited)
function origenExterno(valor: unknown, propio: string): string | undefined {
    if (typeof valor !== "string" || !valor || valor.length > 2000) return undefined;
    try {
        const u = new URL(valor);
        if (u.protocol !== "https:" && u.protocol !== "http:") return undefined;
        const host = u.hostname.replace(/^www\./, "");
        if (host === propio.replace(/^www\./, "").split(":")[0]) return undefined;
        return `${u.protocol}//${u.hostname}`;
    } catch {
        return undefined;
    }
}

const listo = () => NextResponse.json({ success: true });
/** Una visita deja de sumar doce horas después de abrirse, y nunca guarda más interacciones que estas. */
const VIDA = 12 * 3_600_000, MAX_POR_VISTA = 400;

async function guardarVisita(request: NextRequest, body: Record<string, unknown>, ipRaw: string) {
    const path = typeof body.path === "string" ? body.path.slice(0, 500) : "/", ruta = path.split("?")[0]!;
    if (!seMide(ruta)) return;
    const ua = request.headers.get("user-agent")?.slice(0, 400) || undefined, conIp = ipRaw !== "unknown";
    // La cabecera manda sobre lo que diga la página: «No rastrear» y Global Privacy Control dejan solo la visita básica.
    const reserva = body.reserva === true || request.headers.get("sec-gpc") === "1" || request.headers.get("dnt") === "1";
    const detalle = !reserva && esNumeroDeVista(body.vista);
    const lugar = conIp ? lugarDe(ipRaw, request.headers) : null, ancho = Number(body.ancho);
    await prisma.pageView.create({
        data: {
            path, userAgent: ua, robot: esRobot(ua) || body.robot === true || esDeCentroDeDatos(lugar?.red),
            // De dónde llegó la visita: el navegador manda document.referrer en la primera página (el Referer de este fetch
            // es la propia página del sitio). Solo se guarda el sitio de origen, nunca la URL completa.
            referrer: origenExterno(body.origen, request.nextUrl.host),
            // Una IPv6 cuenta por su red: los teléfonos cambian a diario la parte final y la misma persona sumaba varias.
            ip: conIp ? hashIdentifier(claveUsoIp(ipRaw)) : undefined,
            country: lugar?.pais, ...deAgente(ua ?? "", body.tactil === true),
            ...(detalle ? {
                vista: body.vista as string, visita: esNumeroDeVista(body.visita) ? body.visita : undefined, vuelve: typeof body.vuelve === "boolean" ? body.vuelve : undefined,
                ancho: ancho >= 100 && ancho <= 10_000 ? Math.round(ancho) : undefined, region: lugar?.region, ciudad: lugar?.ciudad, red: lugar?.red, ipCorta: conIp ? ipRecortada(ipRaw) : undefined, ultima: new Date(),
            } : {}),
        },
    });
}

/** Lo que junta la página mientras se mira (src/modules/medidas/recolector.ts). Los totales reemplazan a los anteriores; las interacciones se suman. */
async function guardarCierre(body: Record<string, unknown>) {
    if (!esNumeroDeVista(body.vista)) return;
    const v = await prisma.pageView.findUnique({ where: { vista: body.vista }, select: { path: true, createdAt: true, equipo: true, segundos: true, hondura: true, tramos: true } });
    if (!v || Date.now() - v.createdAt.getTime() > VIDA) return;
    const ruta = v.path.split("?")[0]!, c = leerCierre(body, ruta);
    if (!c) return;
    const antes = (v.tramos && typeof v.tramos === "object" ? v.tramos : {}) as Record<string, number>, tramos = { ...antes };
    for (const [k, n] of Object.entries(c.tramos)) tramos[k] = Math.max(tramos[k] ?? 0, n);
    const cabe = c.sucesos.length ? MAX_POR_VISTA - (await prisma.interaccion.count({ where: { vista: c.vista } })) : 0;
    await prisma.$transaction([
        prisma.pageView.update({ where: { vista: c.vista }, data: { segundos: Math.max(v.segundos ?? 0, c.segundos), hondura: Math.max(v.hondura ?? 0, c.hondura), ...(Object.keys(tramos).length ? { tramos } : {}), ultima: new Date() } }),
        ...(cabe > 0 ? [prisma.interaccion.createMany({ data: c.sucesos.slice(0, cabe).map((s) => ({ vista: c.vista, ruta, tipo: s.t, objetivo: s.o, etiqueta: s.e, x: s.x, y: s.y, equipo: v.equipo })) })] : []),
    ]);
}

export async function POST(request: NextRequest) {
    try {
        const ipRaw = ipCliente(request.headers), texto = await request.text();
        if (texto.length > MAX_CUERPO) return listo();
        let body: Record<string, unknown>;
        try { const x: unknown = JSON.parse(texto); if (!x || typeof x !== "object") return listo(); body = x as Record<string, unknown>; } catch { return listo(); }
        const { type } = body;
        // Validate event type (whitelist)
        if (type !== "pageview" && type !== "cta" && type !== "cierre") return listo(); // Silent ignore

        // Rate limiting per IP (OWASP A04 — unrestricted resource consumption). Silent: don't expose rate limit info
        const cupo = await checkRateLimit(type === "cierre" ? `analytics:cierre:${claveUsoIp(ipRaw)}` : `analytics:${claveUsoIp(ipRaw)}`, type === "cierre" ? 60 : 30, 60);
        if (!cupo.allowed) return listo();

        if (type === "pageview") await guardarVisita(request, body, ipRaw);
        else if (type === "cierre") await guardarCierre(body);
        else {
            // Sanitize scalar string inputs — prevent large payload DB writes
            await prisma.ctaClick.create({
                data: {
                    action: typeof body.action === "string" ? body.action.replace(/[^a-zA-Z0-9_\- ]/g, "").slice(0, 100) : "unknown",
                    label: typeof body.label === "string" ? body.label.slice(0, 200) : undefined,
                    metadata: body.metadata ? metadatosSeguros(body.metadata) : undefined,
                    referrer: origenExterno(body.origen, request.nextUrl.host), userAgent: request.headers.get("user-agent")?.slice(0, 400) || undefined,
                },
            });
        }
        return listo();
    } catch (error) {
        logger.error("Analytics tracking error", error);
        return NextResponse.json({ error: "Failed to track event" }, { status: 500 });
    }
}

// Cifras de «Visitas»: solo con el permiso analytics.view (OWASP A01), contadas en la base con la misma regla que «Hoy».
export async function GET(request: NextRequest) {
    try {
        const session = await auth();
        if (!session?.user?.id) {
            return NextResponse.json({ error: "No autorizado" }, { status: 401 });
        }
        const rol = (session.user.role || "USER") as Role;
        const [puedeVer, verPropuestas] = await Promise.all([
            hasPermission(session.user.id, rol, "analytics.view"),
            hasPermission(session.user.id, rol, "quotations.view"),
        ]);
        if (!puedeVer) {
            return NextResponse.json({ error: "Sin permiso" }, { status: 403 });
        }

        const dias = diasDelRango(new URL(request.url).searchParams.get("days"));
        return NextResponse.json(await datosVisitas(dias, session.user.id, verPropuestas));
    } catch (error) {
        logger.error("Analytics fetch error", error);
        return NextResponse.json({ error: "No se pudieron cargar las visitas" }, { status: 500 });
    }
}
