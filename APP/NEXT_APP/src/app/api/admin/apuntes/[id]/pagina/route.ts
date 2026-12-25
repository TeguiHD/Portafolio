import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { NO_ESTA, autorizaApuntes, responder } from "@/modules/admin/apuntes/api.server";
import { guardar } from "@/modules/admin/apuntes/datos.server";
import { deLaPagina } from "@/modules/admin/apuntes/pagina";
import { ErrorDeRed, pedirTexto } from "@/modules/pulse/lib/red";

/**
 * Le pone título a un enlace guardado sin uno: el servidor abre la página y lee su <title> y su descripción. Solo hacia
 * direcciones públicas, con plazo y tope de tamaño (red.ts), y no guarda nada más de ella.
 */
export async function POST(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const u = await autorizaApuntes(); if (u instanceof NextResponse) return u;
    const a = await prisma.apunte.findFirst({ where: { id: (await params).id, userId: u.id }, select: { id: true, url: true, titulo: true, texto: true, reservado: true, revision: true } });
    if (!a?.url) return NO_ESTA();
    try {
        const { titulo, descripcion } = deLaPagina(await pedirTexto(a.url, { comprobarDestino: true, truncar: true, maxBytes: 400_000, plazo: 7000, tipos: ["text/html", "application/xhtml"] }));
        if (!titulo) return responder({ error: "La página no dice cómo se llama. Escríbele un título." }, 422);
        const r = await guardar(u.id, a.id, { revision: a.revision, ...(a.titulo ? {} : { titulo }), ...(a.texto || a.reservado || !descripcion ? {} : { texto: descripcion }) });
        return r.como === "ok" ? responder({ apunte: r.apunte }) : responder({ error: "El apunte cambió mientras se leía la página." }, 409);
    } catch (e) {
        if (!(e instanceof ErrorDeRed)) throw e;
        return responder({ error: "No se pudo leer esa página. El enlace quedó guardado igual." }, 422);
    }
}
