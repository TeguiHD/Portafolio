import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SecuritySeverity } from '@/generated/prisma/client';
import { hasPermission } from "@/lib/permission-check";
import { checkRateLimit, isRedisAvailable } from "@/lib/redis";
import type { Role } from '@/generated/prisma/client';
import { timingSafeEqual } from "crypto";

// GET: List security incidents with filters
export async function GET(request: NextRequest) {
    try {
        const session = await auth();

        if (!session?.user?.id) {
            return NextResponse.json({ error: "No autorizado" }, { status: 401 });
        }

        // Check permission
        const canView = await hasPermission(
            session.user.id,
            session.user.role as Role,
            "security.incidents.view"
        );

        if (!canView) {
            return NextResponse.json({ error: "Sin permiso" }, { status: 403 });
        }

        const { searchParams } = new URL(request.url);
        const page = Math.max(1, parseInt(searchParams.get("page") || "1") || 1);
        const limit = Math.min(Math.max(1, parseInt(searchParams.get("limit") || "50") || 50), 100);
        const pedida = searchParams.get("severity"), severity = pedida && Object.hasOwn(SecuritySeverity, pedida) ? (pedida as SecuritySeverity) : null;
        const type = searchParams.get("type");
        const resolved = searchParams.get("resolved");
        const startDate = searchParams.get("startDate");
        const endDate = searchParams.get("endDate");

        // Build where clause
        const where: Record<string, unknown> = {};

        if (severity) where.severity = severity;
        // Sin elegir tipo, el historial no trae los sondeos de robots: se piden con type=honeypot.
        where.type = type || { not: "honeypot" };
        if (resolved !== null && resolved !== "") {
            where.resolved = resolved === "true";
        }
        if (startDate || endDate) {
            where.createdAt = {};
            if (startDate) (where.createdAt as Record<string, Date>).gte = new Date(startDate);
            if (endDate) (where.createdAt as Record<string, Date>).lte = new Date(endDate + "T23:59:59");
        }

        // Get incidents
        const [incidents, total] = await Promise.all([
            prisma.securityIncident.findMany({
                where,
                orderBy: { createdAt: "desc" },
                skip: (page - 1) * limit,
                take: limit,
            }),
            prisma.securityIncident.count({ where }),
        ]);

        return NextResponse.json({
            incidents,
            total,
            page,
            totalPages: Math.ceil(total / limit),
        });
    } catch (error) {
        console.error("Error fetching security incidents:", error);
        return NextResponse.json(
            { error: "No se pudieron cargar los incidentes" },
            { status: 500 }
        );
    }
}

function hasValidInternalSecret(providedSecret: string | null, configuredSecret: string | undefined): boolean {
    if (!providedSecret || !configuredSecret) {
        return false;
    }

    const provided = Buffer.from(providedSecret);
    const configured = Buffer.from(configuredSecret);

    return provided.length === configured.length && timingSafeEqual(provided, configured);
}

/** Ningún texto de un incidente pasa de aquí: las cabeceras las escribe quien ataca, y con 16 KB por pedido se llenaba el disco. */
const MAX_TEXTO = 300;

/**
 * Cuántos se guardan de cada tipo: 30 por hora de una misma dirección y 3.000 al día entre todas. La cuenta de la dirección va primero y solo lo
 * que pasa suma a la del día; al revés, una que insiste gastaba el tope y el panel dejaba de ver a las demás. Sin Redis no hay cómo contar, y no
 * se guarda: queda la línea que el proxy escribe en su registro.
 */
async function hayCupo(type: string, origen: string): Promise<boolean> {
    return (await isRedisAvailable())
        && (await checkRateLimit(`incidentes:${type}:${origen}`, 30, 3600)).allowed
        && (await checkRateLimit(`incidentes:${type}`, 3000, 86_400)).allowed;
}

// POST: Create a new security incident (internal use only)
export async function POST(request: NextRequest) {
    try {
        // This endpoint is for internal use - verify with INTERNAL_API_SECRET.
        // SECURITY: Never reuse ENCRYPTION_KEY as an API auth token (NIST SP 800-57).
        const authHeader = request.headers.get("x-internal-secret");
        const internalSecret = process.env.INTERNAL_API_SECRET;

        if (!hasValidInternalSecret(authHeader, internalSecret)) {
            return NextResponse.json({ error: "No autorizado" }, { status: 401 });
        }

        const body = JSON.parse(await request.text(), (_, v: unknown) => (typeof v === "string" ? v.slice(0, MAX_TEXTO) : v));
        // `origen`: la huella de la red (una IPv6 por su /64). Con la dirección completa, quien tiene IPv6 cambia la parte final y nunca llega al tope.
        const { type, severity, ipHash, origen = ipHash, path, userAgent, userId, details } = body;

        // Validate required fields
        if (!type || !ipHash) {
            return NextResponse.json(
                { error: "Faltan el tipo y la IP del incidente" },
                { status: 400 }
            );
        }

        // Con 200 y no un error: el proxy anota como falla todo lo demás.
        if (!(await hayCupo(type, origen))) return NextResponse.json({ guardado: false });

        // Create incident
        const incident = await prisma.securityIncident.create({
            data: {
                type,
                severity: severity || "MEDIUM",
                ipHash,
                path,
                userAgent,
                userId,
                details,
                // Un sondeo ya se respondió con «no existe»: queda contado y cerrado, sin esperar a nadie.
                ...(type === "honeypot" ? { resolved: true, resolvedAt: new Date(), resolution: "Sondeo automático: el sitio respondió que no existe" } : {}),
            },
        });

        return NextResponse.json({ incident }, { status: 201 });
    } catch (error) {
        console.error("Error creating security incident:", error);
        return NextResponse.json(
            { error: "No se pudo registrar el incidente" },
            { status: 500 }
        );
    }
}
