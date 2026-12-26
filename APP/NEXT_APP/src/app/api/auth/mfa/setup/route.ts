import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { largoMinimo, problemaClave } from "@/lib/auth/nivel";
import { claveFiltrada, FILTRADA } from "@/lib/clave-nueva.server";
import { empezar, quitar } from "@/lib/mfa-cuenta.server";
import { exigeDosPasos } from "@/lib/politica-acceso.server";

export const dynamic = "force-dynamic";
const SIN_GUARDAR = { "Cache-Control": "private, no-store" };
const responder = (cuerpo: object, status = 200) => NextResponse.json(cuerpo, { status, headers: SIN_GUARDAR });

const Pedido = z.object({ clave: z.string().min(1).max(1024), codigo: z.string().trim().max(20).default("") });

async function leer(request: NextRequest) {
    const s = await auth();
    if (!s?.user?.id) return responder({ error: "Tu sesión venció. Entra de nuevo." }, 401);
    const pedido = Pedido.safeParse(await request.json().catch(() => null));
    if (!pedido.success) return responder({ error: "Escribe tu contraseña actual." }, 400);
    return { quien: { userId: s.user.id, correo: s.user.email, tokenId: s.user.sessionTokenId, cabeceras: request.headers }, ...pedido.data };
}

/** POST: empezar a activarlos, o a cambiar de app si ya estaban. Entrega el QR y los códigos de recuperación. */
export async function POST(request: NextRequest) {
    const p = await leer(request);
    if (p instanceof NextResponse) return p;
    const r = await empezar(p.quien, p.clave, p.codigo);
    return r.ok ? responder(r) : responder({ error: r.error }, r.status);
}

/** DELETE: quitarlos, si el panel no los exige. */
export async function DELETE(request: NextRequest) {
    const p = await leer(request);
    if (p instanceof NextResponse) return p;
    if (await exigeDosPasos()) return responder({ error: "El panel exige la verificación en dos pasos: puedes cambiar de app, pero no quitarla." }, 409);
    const r = await quitar(p.quien, p.clave, p.codigo, async (clave) => {
        if (problemaClave(clave, { actual: "", correo: p.quien.correo, dosPasos: false })) return `Tu clave va a ser lo único que proteja la cuenta. Cámbiala primero por una de al menos ${largoMinimo(false)} caracteres.`;
        return (await claveFiltrada(clave)) ? FILTRADA : null;
    });
    return r.ok ? responder({ ok: true }) : responder({ error: r.error }, r.status);
}
