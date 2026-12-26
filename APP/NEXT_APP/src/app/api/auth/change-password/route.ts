import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { cambiarClavePropia } from "@/lib/clave-nueva.server";

export const dynamic = "force-dynamic";
const Pedido = z.object({ actual: z.string().min(1).max(1024), nueva: z.string().min(1).max(1024) });

/** POST: cambiar la propia clave. Es lo único que puede hacer quien entró con una temporal. */
export async function POST(request: NextRequest) {
    const s = await auth();
    if (!s?.user?.id) return NextResponse.json({ error: "Tu sesión venció. Entra de nuevo." }, { status: 401 });
    const pedido = Pedido.safeParse(await request.json().catch(() => null));
    if (!pedido.success) return NextResponse.json({ error: "Escribe tu clave actual y la nueva." }, { status: 400 });
    const r = await cambiarClavePropia({ userId: s.user.id, correo: s.user.email, tokenId: s.user.sessionTokenId, ...pedido.data, cabeceras: request.headers });
    return r.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: r.error }, { status: r.status });
}
