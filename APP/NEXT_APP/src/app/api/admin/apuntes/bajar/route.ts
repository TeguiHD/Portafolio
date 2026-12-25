import { NextResponse } from "next/server";
import { createAuditLog } from "@/lib/audit";
import { identidadReciente } from "@/lib/identidad.server";
import { hoyChile } from "@/modules/finance/fechas";
import { CONFIRMA, autorizaApuntes } from "@/modules/admin/apuntes/api.server";
import { enMarkdown } from "@/modules/admin/apuntes/datos.server";

/** Todos los apuntes en un archivo, con los reservados abiertos: por eso pide confirmar la identidad. */
export async function GET() {
    const u = await autorizaApuntes(); if (u instanceof NextResponse) return u;
    if (!(await identidadReciente())) return CONFIRMA();
    const texto = await enMarkdown(u.id);
    await createAuditLog({ action: "notes.exported", category: "notes", userId: u.id });
    return new NextResponse(texto, { headers: { "Content-Type": "text/markdown; charset=utf-8", "Content-Disposition": `attachment; filename="apuntes-${hoyChile()}.md"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
