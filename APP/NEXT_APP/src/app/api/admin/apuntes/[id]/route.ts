import { NextResponse, type NextRequest } from "next/server";
import { createAuditLog } from "@/lib/audit";
import { CONFIRMA, NO_ESTA, autorizaApuntes, responder } from "@/modules/admin/apuntes/api.server";
import { Cambio, borrar, guardar, leer } from "@/modules/admin/apuntes/datos.server";

type Ruta = { params: Promise<{ id: string }> };

export async function GET(_: NextRequest, { params }: Ruta) {
    const u = await autorizaApuntes(); if (u instanceof NextResponse) return u;
    const r = await leer(u.id, (await params).id);
    if (r.como === "no-esta") return NO_ESTA(); if (r.como === "identidad") return CONFIRMA();
    if (r.apunte.reservado) await createAuditLog({ action: "note.opened", category: "notes", userId: u.id, targetId: r.apunte.id, targetType: "Apunte" });
    return responder({ apunte: r.apunte });
}

export async function PATCH(request: NextRequest, { params }: Ruta) {
    const u = await autorizaApuntes(); if (u instanceof NextResponse) return u;
    const p = Cambio.safeParse(await request.json().catch(() => null)); if (!p.success) return responder({ error: p.error.issues[0]?.message ?? "No se pudo guardar." }, 400);
    const r = await guardar(u.id, (await params).id, p.data);
    if (r.como === "no-esta") return NO_ESTA(); if (r.como === "identidad") return CONFIRMA();
    if (r.como === "cambio") return responder({ error: "Este apunte cambió en otra pestaña o equipo.", codigo: "CAMBIO", revision: r.revision }, 409);
    return responder({ apunte: r.apunte });
}

export async function DELETE(_: NextRequest, { params }: Ruta) {
    const u = await autorizaApuntes(); if (u instanceof NextResponse) return u;
    const { id } = await params; if (!(await borrar(u.id, id))) return NO_ESTA();
    await createAuditLog({ action: "note.deleted", category: "notes", userId: u.id, targetId: id, targetType: "Apunte" });
    return responder({ ok: true });
}
