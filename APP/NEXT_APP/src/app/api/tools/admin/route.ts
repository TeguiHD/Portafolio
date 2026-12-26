import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { conPermiso } from "@/lib/permiso-api";
import { sanitizeInput } from "@/lib/security";
import { createAuditLog, AuditActions } from "@/lib/audit";
import { herramientasConUso } from "@/modules/admin/herramientas/datos.server";

// Field limits for tools
const TOOL_FIELD_LIMITS = {
    slug: 100,
    name: 150,
    description: 1000,
    icon: 100,
    category: 50,
};

// GET: List all tools (admin only)
export async function GET() {
    try {
        const session = await conPermiso("tools.view");
        if (session instanceof NextResponse) return session;

        return NextResponse.json({ tools: await herramientasConUso() });
    } catch (error) {
        console.error("Error fetching tools:", error);
        return NextResponse.json(
            { error: "Error fetching tools" },
            { status: 500 }
        );
    }
}

// POST: Create a new tool (admin only)
export async function POST(request: NextRequest) {
    try {
        const session = await conPermiso("tools.create");
        if (session instanceof NextResponse) return session;

        const body = await request.json();
        const { slug, name, description, icon, category, isPublic, config } = body;
        // Igual que al editar: crearla ya publicada pide además el permiso de publicar.
        if (isPublic === true) {
            const visibilidad = await conPermiso("tools.visibility.edit");
            if (visibilidad instanceof NextResponse) return visibilidad;
        }

        // Validate required fields
        if (!slug || !name) {
            return NextResponse.json(
                { error: "slug and name are required" },
                { status: 400 }
            );
        }

        // SECURITY: Sanitize all string inputs to prevent XSS
        const sanitizedSlug = sanitizeInput(String(slug).trim().slice(0, TOOL_FIELD_LIMITS.slug));
        const sanitizedName = sanitizeInput(String(name).trim().slice(0, TOOL_FIELD_LIMITS.name));
        const sanitizedDescription = description
            ? sanitizeInput(String(description).trim().slice(0, TOOL_FIELD_LIMITS.description))
            : null;
        const sanitizedIcon = icon
            ? sanitizeInput(String(icon).trim().slice(0, TOOL_FIELD_LIMITS.icon))
            : null;
        const sanitizedCategory = category
            ? sanitizeInput(String(category).trim().slice(0, TOOL_FIELD_LIMITS.category))
            : null;

        // Check if slug already exists
        const existing = await prisma.tool.findUnique({
            where: { slug: sanitizedSlug },
        });
        if (existing) {
            return NextResponse.json(
                { error: "A tool with this slug already exists" },
                { status: 409 }
            );
        }

        // Get max sortOrder
        const maxOrder = await prisma.tool.aggregate({
            _max: { sortOrder: true },
        });

        const tool = await prisma.tool.create({
            data: {
                slug: sanitizedSlug,
                name: sanitizedName,
                description: sanitizedDescription,
                icon: sanitizedIcon,
                category: sanitizedCategory,
                isPublic: isPublic === true,
                sortOrder: (maxOrder._max.sortOrder ?? 0) + 1,
                config,
            },
        });

        // Audit log
        await createAuditLog({
            action: AuditActions.TOOL_CREATED,
            category: "tools",
            userId: session.user.id,
            targetId: tool.id,
            targetType: "tool",
            metadata: { name: tool.name, slug: tool.slug },
        });

        return NextResponse.json({ tool }, { status: 201 });
    } catch (error) {
        console.error("Error creating tool:", error);
        return NextResponse.json(
            { error: "Error creating tool" },
            { status: 500 }
        );
    }
}
