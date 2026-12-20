import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
    generateShareCode,
    getClientSharingStats,
    revokeAllShareCodes,
    removeSharedAccess,
} from "@/services/sharing-service";
import { z } from "zod";

const crearSchema = z.object({
    clientId: z.string("clientId es requerido").min(1, "clientId es requerido").max(100),
    permission: z.enum(["VIEW", "COMMENT", "EDIT", "FULL"], "Nivel de permiso inválido").default("VIEW"),
    // 1 h, 1 día, 7 días, 30 días; 0 = un año.
    expiresInHours: z.literal([0, 1, 24, 168, 720], "Tiempo de expiración inválido").default(24),
    maxUses: z.int("Cantidad de usos inválida").min(1, "Cantidad de usos inválida").max(100, "Cantidad de usos inválida").default(1),
});
const quitarSchema = z.object({
    clientId: z.string().min(1).max(100),
    action: z.enum(["revoke-codes", "remove-access"]),
    sharedWithUserId: z.string().min(1).max(100).optional(),
});

/**
 * POST /api/clients/share - Generate a share code for a client
 */
export async function POST(request: NextRequest) {
    try {
        const session = await auth();
        if (!session?.user?.id) {
            return NextResponse.json(
                { error: "No autorizado" },
                { status: 401 }
            );
        }

        const datos = crearSchema.safeParse(await request.json().catch(() => null));
        if (!datos.success) {
            return NextResponse.json({ error: datos.error.issues[0]?.message ?? "Datos inválidos" }, { status: 400 });
        }
        const { clientId, permission, expiresInHours, maxUses } = datos.data;

        const result = await generateShareCode({
            clientId,
            createdById: session.user.id,
            permission,
            expiresInHours: expiresInHours === 0 ? 8760 : expiresInHours, // 0 = 1 year
            maxUses,
        });

        if (!result.success) {
            return NextResponse.json(
                { error: result.error },
                { status: 400 }
            );
        }

        return NextResponse.json({
            success: true,
            code: result.formattedCode,
            expiresAt: result.expiresAt,
        });
    } catch (error) {
        console.error("Error in share endpoint:", error);
        return NextResponse.json(
            { error: "Error interno del servidor" },
            { status: 500 }
        );
    }
}

/**
 * GET /api/clients/share?clientId=xxx - Get sharing stats for a client
 */
export async function GET(request: NextRequest) {
    try {
        const session = await auth();
        if (!session?.user?.id) {
            return NextResponse.json(
                { error: "No autorizado" },
                { status: 401 }
            );
        }

        const { searchParams } = new URL(request.url);
        const clientId = searchParams.get("clientId");

        if (!clientId) {
            return NextResponse.json(
                { error: "clientId es requerido" },
                { status: 400 }
            );
        }

        const result = await getClientSharingStats(clientId, session.user.id);

        if (!result.success) {
            return NextResponse.json(
                { error: result.error },
                { status: 400 }
            );
        }

        return NextResponse.json(result);
    } catch (error) {
        console.error("Error getting sharing stats:", error);
        return NextResponse.json(
            { error: "Error interno del servidor" },
            { status: 500 }
        );
    }
}

/**
 * DELETE /api/clients/share - Revoke share codes or remove shared access
 */
export async function DELETE(request: NextRequest) {
    try {
        const session = await auth();
        if (!session?.user?.id) {
            return NextResponse.json(
                { error: "No autorizado" },
                { status: 401 }
            );
        }

        const datos = quitarSchema.safeParse(await request.json().catch(() => null));
        if (!datos.success) return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
        const { clientId, action, sharedWithUserId } = datos.data;

        if (action === "revoke-codes") {
            const result = await revokeAllShareCodes(clientId, session.user.id);
            if (!result.success) {
                return NextResponse.json(
                    { error: result.error },
                    { status: 400 }
                );
            }
            return NextResponse.json({
                success: true,
                revokedCount: result.revokedCount
            });
        } else if (action === "remove-access" && sharedWithUserId) {
            const result = await removeSharedAccess(clientId, sharedWithUserId, session.user.id);
            if (!result.success) {
                return NextResponse.json(
                    { error: result.error },
                    { status: 400 }
                );
            }
            return NextResponse.json({ success: true });
        }

        return NextResponse.json(
            { error: "Acción inválida" },
            { status: 400 }
        );
    } catch (error) {
        console.error("Error in delete share:", error);
        return NextResponse.json(
            { error: "Error interno del servidor" },
            { status: 500 }
        );
    }
}
