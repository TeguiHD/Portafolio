import "server-only";
import { prisma } from "@/lib/prisma";
import { pagadoHasta, vigente } from "./reglas";
import { mesDeHoy } from "./suscripciones.server";

export interface FilaPanel { id: string; estado: string; vigente: boolean; prueba: boolean; monto: number; creada: string; hasta: string | null; proximo: string | null; usadas: number; pagos: { id: string; fecha: string; monto: number; estado: string }[] }
/** Las suscripciones para el panel: con el número de operación, que es lo único con que alguien se puede identificar. */
export async function suscripcionesDelPanel(): Promise<FilaPanel[]> {
    const mes = mesDeHoy(), l = await prisma.planSuscripcion.findMany({ where: { OR: [{ estado: { not: "pendiente" } }, { pagos: { some: {} } }] }, orderBy: { creadaEn: "desc" }, take: 200, include: { pagos: { orderBy: { fecha: "desc" }, take: 24 }, cuenta: { select: { usos: { where: { mes }, select: { lecturas: true } } } } } });
    return l.map((s) => ({ id: s.id, estado: s.estado, vigente: vigente(s), prueba: s.prueba, monto: s.monto, creada: s.creadaEn.toISOString(), hasta: pagadoHasta(s.pagos)?.toISOString() ?? null, proximo: s.proximoCobro?.toISOString() ?? null, usadas: s.cuenta.usos[0]?.lecturas ?? 0, pagos: s.pagos.map((p) => ({ id: p.id, fecha: p.fecha.toISOString(), monto: p.monto, estado: p.estado })) }));
}
/** Cobrado y devuelto este mes, sin contar lo de prueba. */
export async function cobradoEsteMes(): Promise<{ cobrado: number; pagos: number; devuelto: number }> {
    const g = await prisma.planPago.groupBy({ by: ["estado"], where: { prueba: false, fecha: { gte: mesDeHoy() } }, _sum: { monto: true }, _count: true }), de = (e: string) => g.find((x) => x.estado === e);
    return { cobrado: de("aprobado")?._sum.monto ?? 0, pagos: de("aprobado")?._count ?? 0, devuelto: de("devuelto")?._sum.monto ?? 0 };
}
