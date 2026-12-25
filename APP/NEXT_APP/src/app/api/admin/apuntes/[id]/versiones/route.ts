import { NextResponse, type NextRequest } from "next/server";
import { CONFIRMA, NO_ESTA, autorizaApuntes, responder } from "@/modules/admin/apuntes/api.server";
import { versiones } from "@/modules/admin/apuntes/datos.server";

/** Las versiones anteriores de un apunte. Volver a una es guardarla con PATCH: la de ahora queda como versión. */
export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const u = await autorizaApuntes(); if (u instanceof NextResponse) return u;
    const r = await versiones(u.id, (await params).id);
    return r.como === "ok" ? responder({ versiones: r.versiones }) : r.como === "identidad" ? CONFIRMA() : NO_ESTA();
}
