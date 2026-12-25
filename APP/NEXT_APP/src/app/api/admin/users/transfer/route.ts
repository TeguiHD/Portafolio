
import { NextResponse } from "next/server";
import { verifySuperAdminForApi } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";
import { createAuditLog } from "@/lib/audit";
import { faltaIdentidad } from "@/lib/identidad.server";
import { z } from "zod";

const transferSchema = z.object({
    sourceUserId: z.string().min(1),
    targetUserId: z.string().min(1),
    mode: z.enum(["ALL_CLIENTS"]), // Extensible for future modes
});

export async function POST(request: Request) {
    const session = await verifySuperAdminForApi();
    if (!session) {
        return NextResponse.json({ error: "No autorizado" }, { status: 403 });
    }
    const falta = await faltaIdentidad(); if (falta) return falta;

    try {
        const body = await request.json();
        const validation = transferSchema.safeParse(body);

        if (!validation.success) {
            return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
        }

        const { sourceUserId, targetUserId, mode } = validation.data;

        if (sourceUserId === targetUserId) {
            return NextResponse.json({ error: "No se puede transferir al mismo usuario" }, { status: 400 });
        }

        // Verify users exist
        const [sourceUser, targetUser] = await Promise.all([
            prisma.user.findUnique({ where: { id: sourceUserId } }),
            prisma.user.findUnique({ where: { id: targetUserId } }),
        ]);

        if (!sourceUser || !targetUser) {
            return NextResponse.json({ error: "No se encontró uno de los usuarios" }, { status: 404 });
        }

        // Perform Transfer
        await prisma.$transaction(async (tx) => {
            if (mode === "ALL_CLIENTS") {
                // 1. Transfer Clients
                const updatedClients = await tx.quotationClient.updateMany({
                    where: { userId: sourceUserId },
                    data: { userId: targetUserId },
                });

                // 2. Transfer Quotations
                const updatedQuotations = await tx.quotation.updateMany({
                    where: { userId: sourceUserId },
                    data: { userId: targetUserId },
                });

                // 3. Log Audit
                await createAuditLog({
                    action: "DATA_TRANSFER",
                    category: "admin",
                    userId: session.user.id,
                    targetId: targetUserId,
                    targetType: "user",
                    metadata: {
                        sourceUserId,
                        sourceUserName: sourceUser.name,
                        clientsMoved: updatedClients.count,
                        quotationsMoved: updatedQuotations.count,
                    },
                });
            }
        });

        return NextResponse.json({ success: true, message: "Transferencia completada correctamente" });
    } catch (error) {
        console.error("Transfer error:", error);
        return NextResponse.json({ error: "No se pudo transferir los datos" }, { status: 500 });
    }
}
