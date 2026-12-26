import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permission-check";
import { Role } from '@/generated/prisma/client';
import { z } from "zod";
import { logger } from "@/lib/logger";
import { textoTasa } from "@/lib/finanzas/tasa-pesos";
import { tasaEntre } from "@/services/exchange-rate";

const convertSchema = z.object({
    amount: z.number().positive(),
    from: z.string().regex(/^[A-Za-z]{3}$/).toUpperCase(),
    to: z.string().regex(/^[A-Za-z]{3}$/).toUpperCase(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), // For historical rates
});

// POST /api/finance/exchange-rates/convert - Convert amount between currencies
export async function POST(request: NextRequest) {
    try {
        const session = await auth();
        if (!session?.user?.id) {
            return NextResponse.json({ error: "No autorizado" }, { status: 401 });
        }

        const canAccess = await hasPermission(session.user.id, session.user.role as Role, "finance.view");
        if (!canAccess) {
            return NextResponse.json({ error: "Sin permisos" }, { status: 403 });
        }

        const body = await request.json();
        const validation = convertSchema.safeParse(body);

        if (!validation.success) {
            return NextResponse.json(
                { error: "Datos inválidos" },
                { status: 400 }
            );
        }

        const { amount, from, to, date } = validation.data;

        // Same currency - no conversion needed
        if (from === to) {
            return NextResponse.json({
                amount,
                from,
                to,
                rate: 1,
                converted: amount,
                timestamp: new Date().toISOString(),
            });
        }

        const t = await tasaEntre(from, to, date);
        if ("error" in t) return NextResponse.json({ error: t.error }, { status: t.estado });
        const { tasa: rate, nota } = t;

        const converted = amount * rate;

        return NextResponse.json({
            amount,
            from,
            to,
            rate,
            converted,
            formattedRate: textoTasa(from, to, rate),
            ...(nota ? { nota } : {}),
            timestamp: new Date().toISOString(),
        });
    } catch (error) {
        logger.error("[Convert POST] Error", error);
        return NextResponse.json({ error: "Error al convertir" }, { status: 500 });
    }
}
