/**
 * API: User Profile Management
 * GET: Get current user's profile
 * PATCH: Update profile (name, avatar)
 * PUT: Change password
 * 
 * Security: NIST SP 800-63B compliant password policies
 * Audit: All profile changes logged per NIST SP 800-53 AU-3
 */

import { faltaIdentidad } from "@/lib/identidad.server";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createAuditLog } from "@/lib/audit";
import { cambiarClavePropia } from "@/lib/clave-nueva.server";
import { z } from "zod";

export const dynamic = "force-dynamic";

// ─── PATCH: Update profile ─────────────────────────────────────────
const updateProfileSchema = z.object({
    name: z.string().min(2, "Nombre debe tener al menos 2 caracteres").max(100).optional(),
    avatar: z.url({ protocol: /^https$/, message: "La foto debe ser una dirección https" }).max(500).nullable().optional(),
});

export async function PATCH(request: Request) {
    try {
        const session = await auth();
        if (!session?.user?.id) {
            return NextResponse.json({ error: "No autorizado" }, { status: 401 });
        }

        const body = await request.json();
        const data = updateProfileSchema.parse(body);

        // Nothing to update
        if (!data.name && data.avatar === undefined) {
            return NextResponse.json({ error: "No hay cambios" }, { status: 400 });
        }

        const updateData: Record<string, unknown> = {};
        const changes: string[] = [];

        if (data.name !== undefined) {
            updateData.name = data.name.trim();
            changes.push(`nombre → "${data.name.trim()}"`);
        }
        if (data.avatar !== undefined) {
            updateData.avatar = data.avatar;
            changes.push("avatar actualizado");
        }

        const user = await prisma.user.update({
            where: { id: session.user.id },
            data: updateData,
            select: { id: true, name: true, email: true, avatar: true },
        });

        // Audit trail
        await createAuditLog({
            action: "profile.updated",
            category: "users",
            userId: session.user.id,
            metadata: { changes, timestamp: new Date().toISOString() },
        });

        return NextResponse.json({
            success: true,
            data: user,
            message: "Perfil actualizado correctamente",
        });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return NextResponse.json(
                { error: error.issues[0]?.message || "Datos inválidos" },
                { status: 400 }
            );
        }
        console.error("[Profile API] PATCH error:", error);
        return NextResponse.json({ error: "Error al actualizar perfil" }, { status: 500 });
    }
}

// ─── PUT: cambiar la clave ─────────────────────────────────────────
const Cambio = z.object({ currentPassword: z.string().min(1).max(1024), newPassword: z.string().min(1).max(1024), confirmPassword: z.string().max(1024) });

export async function PUT(request: Request) {
    const session = await auth();
    if (!session?.user?.id) return NextResponse.json({ error: "Tu sesión venció. Entra de nuevo." }, { status: 401 });
    const pedido = Cambio.safeParse(await request.json().catch(() => null));
    if (!pedido.success) return NextResponse.json({ error: "Escribe tu clave actual y la nueva." }, { status: 400 });
    if (pedido.data.newPassword !== pedido.data.confirmPassword) return NextResponse.json({ error: "Las claves nuevas no coinciden." }, { status: 400 });
    const r = await cambiarClavePropia({ userId: session.user.id, correo: session.user.email, tokenId: session.user.sessionTokenId, actual: pedido.data.currentPassword, nueva: pedido.data.newPassword, cabeceras: request.headers });
    return r.ok ? NextResponse.json({ success: true }) : NextResponse.json({ error: r.error }, { status: r.status });
}

// ─── GET: Export user data (GDPR Article 20) ───────────────────────
export async function GET(request: Request) {
    try {
        const session = await auth();
        if (!session?.user?.id) {
            return NextResponse.json({ error: "No autorizado" }, { status: 401 });
        }

        const url = new URL(request.url);
        const action = url.searchParams.get("action");

        if (action === "export") {
            const falta = await faltaIdentidad(); if (falta) return falta;
            // Export all user data (GDPR compliance)
            const user = await prisma.user.findUnique({
                where: { id: session.user.id },
                select: {
                    id: true,
                    name: true,
                    email: true,
                    role: true,
                    avatar: true,
                    createdAt: true,
                    lastLoginAt: true,
                    sharingCode: true,
                    _count: {
                        select: {
                            quotations: true,
                            contracts: true,
                            quotationClients: true,
                            transactions: true,
                            financeAccounts: true,
                            auditLogs: true,
                            userSessions: true,
                        },
                    },
                },
            });

            if (!user) {
                return NextResponse.json({ error: "Usuario no encontrado" }, { status: 404 });
            }

            // Get recent audit logs
            const auditLogs = await prisma.auditLog.findMany({
                where: { userId: session.user.id },
                orderBy: { createdAt: "desc" },
                take: 100,
                select: {
                    action: true,
                    category: true,
                    metadata: true,
                    createdAt: true,
                },
            });

            // Get sessions
            const sessions = await prisma.userSession.findMany({
                where: { userId: session.user.id },
                orderBy: { createdAt: "desc" },
                take: 50,
                select: {
                    browser: true,
                    device: true,
                    os: true,
                    city: true,
                    country: true,
                    isActive: true,
                    createdAt: true,
                    lastActivity: true,
                },
            });

            // Mark data export
            await prisma.user.update({
                where: { id: session.user.id },
                data: { dataExportedAt: new Date() },
            });

            // Audit
            await createAuditLog({
                action: "DATA_EXPORT",
                category: "users",
                userId: session.user.id,
                metadata: { format: "json", timestamp: new Date().toISOString() },
            });

            return NextResponse.json({
                exportDate: new Date().toISOString(),
                gdprArticle: "Art. 20 - Right to data portability",
                userData: user,
                auditLogs,
                sessions,
            });
        }

        // Default: get profile
        const user = await prisma.user.findUnique({
            where: { id: session.user.id },
            select: {
                id: true,
                name: true,
                email: true,
                role: true,
                avatar: true,
                createdAt: true,
                lastLoginAt: true,
                sharingCode: true,
                dataExportedAt: true,
            },
        });

        return NextResponse.json({ data: user });
    } catch (error) {
        console.error("[Profile API] GET error:", error);
        return NextResponse.json({ error: "Error al obtener perfil" }, { status: 500 });
    }
}
