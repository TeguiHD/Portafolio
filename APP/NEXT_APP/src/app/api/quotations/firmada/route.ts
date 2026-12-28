import { NextResponse } from "next/server";
import { CAMPOS_FIRMA, conFirma } from "@/lib/documento-firmado.server";
import { conPermiso } from "@/lib/permiso-api";
import { prisma } from "@/lib/prisma";

/** El documento tal como lo firmó el cliente, con su firma puesta. Se baja: nunca se abre dentro del sitio. */
export async function GET(req: Request) {
    const s = await conPermiso("quotations.view");
    if (s instanceof NextResponse) return s;
    const id = new URL(req.url).searchParams.get("id") ?? "";
    const copia = /^[a-z0-9]{10,40}$/.test(id) ? await prisma.documentoFirmado.findUnique({ where: { aprobacionId: id } }) : null;
    const firma = copia && await prisma.clientApproval.findUnique({ where: { id }, select: { ...CAMPOS_FIRMA, client: { select: { userId: true } } } });
    const suya = s.user.role === "SUPERADMIN" || firma?.client.userId === s.user.id;
    const documento = copia && firma && suya ? await conFirma(copia.html, firma) : null;
    if (!copia || !documento) return NextResponse.json({ error: "No hay un documento firmado con ese número." }, { status: 404 });
    return new NextResponse(documento, { headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Disposition": `attachment; filename="${copia.folio.replace(/[^\w.-]+/g, "-")}-firmada.html"`,
        "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
    } });
}
