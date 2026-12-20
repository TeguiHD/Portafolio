import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { codigoDeCliente } from "@/lib/codigos-acceso";

export async function POST() {
    const session = await auth();
    if (!session?.user?.id) {
        return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    try {
        const newCode = `LINK-${codigoDeCliente()}`;

        const updatedUser = await prisma.user.update({
            where: { id: session.user.id },
            data: { sharingCode: newCode },
            select: { sharingCode: true }
        });

        return NextResponse.json({ success: true, newCode: updatedUser.sharingCode });
    } catch (error) {
        console.error("Error rotating code:", error);
        return NextResponse.json({ error: "No se pudo generar un código nuevo" }, { status: 500 });
    }
}
