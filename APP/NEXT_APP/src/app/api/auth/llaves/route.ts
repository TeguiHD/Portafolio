import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { estadoDeLlaves } from "@/lib/llaves.server";

export const dynamic = "force-dynamic";

/** Las llaves de la cuenta, recién leídas. El perfil las pide al abrirse porque «Atrás» puede mostrarle una copia vieja. */
export async function GET() {
    const sesion = await auth();
    if (!sesion?.user?.id) return NextResponse.json({ error: "No autorizado." }, { status: 401 });
    return NextResponse.json(await estadoDeLlaves(sesion.user.id), { headers: { "Cache-Control": "no-store" } });
}
