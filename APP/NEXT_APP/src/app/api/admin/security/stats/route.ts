import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/permission-check";
import { clavesDeTendencia, FORMATO, inicioDeClave, rangoValido } from "@/lib/tendencia-seguridad";
import type { Role } from '@/generated/prisma/client';

// GET: Security statistics for dashboard
export async function GET(request: NextRequest) {
    try {
        const session = await auth();

        if (!session?.user?.id) {
            return NextResponse.json({ error: "No autorizado" }, { status: 401 });
        }

        const canView = await hasPermission(
            session.user.id,
            session.user.role as Role,
            "security.view"
        );

        if (!canView) {
            return NextResponse.json({ error: "Sin permiso" }, { status: 403 });
        }

        const { searchParams } = new URL(request.url);
        const range = rangoValido(searchParams.get("range"));

        const now = new Date();
        const claves = clavesDeTendencia(range, now);
        // El comienzo del primer tramo, en hora de Chile: los conteos y el gráfico miran la misma ventana.
        const [{ desde }] = await prisma.$queryRawUnsafe<[{ desde: Date }]>(
            `SELECT (($1::timestamp AT TIME ZONE 'America/Santiago') AT TIME ZONE 'UTC') AS desde`, inicioDeClave(claves[0]!));
        const last7d = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

        // Los sondeos de robots (/.env, /wp-admin…) son cientos al día y no piden nada: van contados aparte.
        const atencion = { type: { not: "honeypot" } };
        const [severityCounts, typeCounts, unresolvedCount, topIps, recentIncidents, porTramo, [sondeos], rutas] = await Promise.all([
            prisma.securityIncident.groupBy({
                by: ["severity"],
                where: { ...atencion, createdAt: { gte: desde } },
                _count: true,
            }),
            prisma.securityIncident.groupBy({
                by: ["type"],
                where: { ...atencion, createdAt: { gte: desde } },
                _count: true,
                orderBy: { _count: { type: "desc" } },
                take: 10,
            }),
            prisma.securityIncident.count({
                where: { ...atencion, resolved: false },
            }),
            prisma.securityIncident.groupBy({
                by: ["ipHash"],
                where: { ...atencion, createdAt: { gte: last7d } },
                _count: true,
                orderBy: { _count: { ipHash: "desc" } },
                take: 5,
            }),
            prisma.securityIncident.findMany({
                where: atencion,
                orderBy: { createdAt: "desc" },
                take: 10,
            }),
            prisma.$queryRawUnsafe<{ clave: string; total: number }[]>(
                `SELECT to_char("createdAt" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Santiago', $2) AS clave, count(*)::int AS total
                 FROM "SecurityIncident" WHERE "createdAt" >= $1 AND type <> 'honeypot' GROUP BY 1`, desde, FORMATO[range]),
            prisma.$queryRaw<{ total: number; origenes: number }[]>`SELECT count(*)::int total, count(DISTINCT "ipHash")::int origenes FROM "SecurityIncident" WHERE type = 'honeypot' AND "createdAt" >= ${desde}`,
            prisma.$queryRaw<{ ruta: string; veces: number }[]>`SELECT left(path, 80) ruta, count(*)::int veces FROM "SecurityIncident" WHERE type = 'honeypot' AND path IS NOT NULL AND "createdAt" >= ${desde} GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT 6`,
        ]);

        // Format severity counts
        const bySeverity = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 };
        severityCounts.forEach(item => {
            bySeverity[item.severity] = item._count;
        });

        // Format type counts
        const byType = typeCounts.map(item => ({
            type: item.type,
            count: item._count,
        }));

        const totales = new Map(porTramo.map((t) => [t.clave, t.total]));
        const hourlyData = claves.map((hour) => ({ hour, count: totales.get(hour) ?? 0 }));

        // Format top IPs
        const suspiciousIps = topIps.map(item => ({
            ipHash: item.ipHash.substring(0, 8) + "...",
            count: item._count,
        }));

        return NextResponse.json({
            bySeverity,
            byType,
            unresolvedCount,
            hourlyTrend: hourlyData,
            suspiciousIps,
            recentIncidents,
            sondeos: { ...(sondeos ?? { total: 0, origenes: 0 }), rutas },
            range,
            lastUpdated: now.toISOString(),
        });
    } catch (error) {
        console.error("Error fetching security stats:", error);
        return NextResponse.json(
            { error: "No se pudieron cargar las cifras de seguridad" },
            { status: 500 }
        );
    }
}
