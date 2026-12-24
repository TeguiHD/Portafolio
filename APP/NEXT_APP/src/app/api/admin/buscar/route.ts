import { NextRequest, NextResponse } from "next/server";
import { verifySessionForApi } from "@/lib/auth/dal";
import { getUserEffectivePermissions } from "@/lib/permission-check";
import { prisma } from "@/lib/prisma";
import { escapadoViejo, textoContacto } from "@/modules/admin/texto-contacto";

/** Lo que devuelve el buscador del panel. El detalle es para reconocerlo en la lista, no para leerlo entero. */
export interface Hallazgo { tipo: "cliente" | "propuesta" | "mensaje" | "postulacion" | "movimiento"; nombre: string; detalle?: string; href: string }

const TOPE = 4;
const pesos = new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 });
const fecha = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Santiago" });

/**
 * GET /api/admin/buscar?q= — clientes, propuestas, mensajes, postulaciones y movimientos.
 * Cada grupo sale solo con el permiso de su sección, y siempre lo de quien pregunta. El superadmin ve los clientes y
 * propuestas de todos, igual que en Propuestas; sus finanzas y postulaciones siguen siendo solo las propias.
 */
export async function GET(request: NextRequest) {
    const sesion = await verifySessionForApi();
    if (!sesion) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    if (sesion.user.mfaEnabled !== true) return NextResponse.json({ error: "Activa la verificación en dos pasos" }, { status: 403 });

    const q = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 80);
    if (q.length < 2) return NextResponse.json({ resultados: [] });

    const { id: userId, role } = sesion.user, permisos = await getUserEffectivePermissions(userId, role);
    const suyo = role === "SUPERADMIN" ? {} : { userId }, tiene = { contains: q, mode: "insensitive" as const };
    try {
        const [clientes, propuestas, mensajes, postulaciones, movimientos] = await Promise.all([
            permisos.has("quotations.view") ? prisma.quotationClient.findMany({
                where: { ...suyo, OR: [{ name: tiene }, { company: tiene }, { slug: tiene }, { contactName: tiene }, { contactEmail: tiene }, { email: tiene }, { rut: tiene }] },
                orderBy: { updatedAt: "desc" }, take: TOPE, select: { id: true, name: true, company: true, contactName: true, userId: true },
            }) : [],
            permisos.has("quotations.view") ? prisma.quotation.findMany({
                where: { ...suyo, isDeleted: false, OR: [{ folio: tiene }, { projectName: tiene }, { clientName: tiene }] },
                orderBy: { createdAt: "desc" }, take: TOPE, select: { folio: true, projectName: true, clientName: true, clientId: true },
            }) : [],
            permisos.has("contact.manage") ? prisma.contactMessage.findMany({
                // Los mensajes viejos están guardados escapados: se busca también esa forma.
                where: { isSpam: false, OR: [q, escapadoViejo(q)].flatMap((t) => [{ name: { contains: t, mode: "insensitive" as const } }, { email: { contains: t, mode: "insensitive" as const } }, { message: { contains: t, mode: "insensitive" as const } }]) },
                orderBy: { createdAt: "desc" }, take: TOPE, select: { name: true, email: true, createdAt: true },
            }) : [],
            permisos.has("jobs.applications.view") ? prisma.jobApplication.findMany({
                where: { userId, OR: [{ company: tiene }, { roleTitle: tiene }, { vacancy: { title: tiene } }, { vacancy: { company: tiene } }] },
                orderBy: { lastStatusAt: "desc" }, take: TOPE, select: { id: true, company: true, roleTitle: true, vacancy: { select: { title: true, company: true } } },
            }) : [],
            permisos.has("finance.transactions.view") ? prisma.transaction.findMany({
                where: { userId, isDeleted: false, OR: [{ description: tiene }, { merchant: tiene }] },
                orderBy: { transactionDate: "desc" }, take: TOPE, select: { description: true, merchant: true, amount: true, type: true, transactionDate: true },
            }) : [],
        ]);
        const resultados: Hallazgo[] = [
            ...clientes.map((c): Hallazgo => ({ tipo: "cliente", nombre: c.name, detalle: [c.company !== c.name ? c.company : null, c.contactName].filter(Boolean).join(", ") || undefined, href: c.userId === userId ? `/admin/clientes/${c.id}` : `/admin/cotizaciones/${c.id}` })),
            // Sin cliente asignado, la propuesta vive en la lista general.
            ...propuestas.map((p): Hallazgo => ({ tipo: "propuesta", nombre: `${p.folio}, ${p.projectName}`, detalle: p.clientName, href: p.clientId ? `/admin/cotizaciones/${p.clientId}` : "/admin/cotizaciones" })),
            ...mensajes.map((m): Hallazgo => { const de = textoContacto(m.name) || textoContacto(m.email); return { tipo: "mensaje", nombre: `Mensaje de ${de}`, detalle: fecha.format(m.createdAt), href: `/admin/contact?q=${encodeURIComponent(textoContacto(m.email))}` }; }),
            ...postulaciones.map((a): Hallazgo => ({ tipo: "postulacion", nombre: a.roleTitle || a.vacancy.title, detalle: a.company || a.vacancy.company, href: `/admin/jobs/pipeline?ver=${a.id}` })),
            ...movimientos.map((t): Hallazgo => { const que = t.description || t.merchant || "Movimiento"; return { tipo: "movimiento", nombre: que, detalle: `${pesos.format(t.amount)}, ${fecha.format(t.transactionDate)}`, href: `/admin/finance/transactions?q=${encodeURIComponent(que.slice(0, 80))}` }; }),
        ];
        return NextResponse.json({ resultados }, { headers: { "Cache-Control": "private, no-store" } });
    } catch (error) {
        console.error("[Buscar] No se pudo buscar:", error);
        return NextResponse.json({ error: "No se pudo buscar" }, { status: 500 });
    }
}
