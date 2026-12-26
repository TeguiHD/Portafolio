import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { confirmar } from "@/lib/mfa-cuenta.server";

export const dynamic = "force-dynamic";
const Pedido = z.object({ codigo: z.string().regex(/^\d{6}$/) });

/** POST: el primer código de la app nueva. Con él quedan activos los dos pasos. */
export async function POST(request: NextRequest) {
    const s = await auth();
    if (!s?.user?.id) return NextResponse.json({ error: "Tu sesión venció. Entra de nuevo." }, { status: 401 });
    const pedido = Pedido.safeParse(await request.json().catch(() => null));
    if (!pedido.success) return NextResponse.json({ error: "Escribe los 6 dígitos que muestra tu app." }, { status: 400 });
    const r = await confirmar({ userId: s.user.id, correo: s.user.email, tokenId: s.user.sessionTokenId, cabeceras: request.headers }, pedido.data.codigo);
    return r.ok ? NextResponse.json(r) : NextResponse.json({ error: r.error }, { status: r.status });
}
