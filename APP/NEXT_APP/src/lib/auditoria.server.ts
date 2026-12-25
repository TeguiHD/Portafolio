import "server-only";
import { prisma } from "@/lib/prisma";
import { getRedisClient } from "@/lib/redis";
import { claveDe, hashIdentifier } from "@/lib/security.server";
import { revisor, sello, type Falla } from "@/lib/sello-auditoria";

/** Un número cualquiera, siempre el mismo: quien lo tenga es el único que está sellando. */
const CANDADO = 7_120_261_225, TANDA = 200, PUNTA = "auditoria:punta";
const huella = (userId: string | null) => (userId ? hashIdentifier(`actor:${userId}`).slice(0, 32) : null);
const CAMPOS = { orden: true, id: true, action: true, category: true, userId: true, actorHuella: true, targetId: true, targetType: true, metadata: true, ipAddress: true, userAgent: true, createdAt: true, previousHash: true, currentHash: true } as const;

/**
 * Sella lo que aún no tiene número, en el orden en que ocurrió. Se llama después de escribir y cada cinco minutos
 * (instrumentation.ts), porque hay registros que se crean dentro de otras transacciones.
 */
export async function sellarPendientes(): Promise<number> {
    const clave = claveDe("auditoria"); let total = 0;
    for (;;) {
        const { n, punta } = await prisma.$transaction(async (tx) => {
            await tx.$executeRaw`SELECT pg_advisory_xact_lock(${CANDADO}::bigint)`;
            const pendientes = await tx.auditLog.findMany({ where: { orden: null }, orderBy: [{ createdAt: "asc" }, { id: "asc" }], take: TANDA, select: CAMPOS });
            if (!pendientes.length) return { n: 0, punta: 0 };
            const ultimo = await tx.auditLog.findFirst({ where: { orden: { not: null } }, orderBy: { orden: "desc" }, select: { orden: true, currentHash: true } });
            let orden = ultimo?.orden ?? 0, previousHash = ultimo?.currentHash ?? null;
            for (const p of pendientes) {
                const r = { ...p, orden: ++orden, actorHuella: huella(p.userId), previousHash }, currentHash = sello(r, clave);
                await tx.auditLog.update({ where: { id: p.id }, data: { orden, actorHuella: r.actorHuella, previousHash, currentHash } });
                previousHash = currentHash;
            }
            return { n: pendientes.length, punta: orden };
        }, { timeout: 20_000 });
        total += n;
        // La punta vive en Redis, no en la base: quien borre los últimos registros de la base no la cambia.
        if (n) await getRedisClient().then((r) => r.set(PUNTA, String(punta))).catch(() => null);
        if (n < TANDA) return total;
    }
}

export interface Comprobacion { total: number; ultimo: number; fallas: Falla[]; milisegundos: number; /** Sin la punta no se puede saber si borraron los últimos. */ conPunta: boolean }
export async function comprobarAuditoria(): Promise<Comprobacion> {
    const antes = performance.now(); await sellarPendientes();
    const punta = await getRedisClient().then((r) => r.get(PUNTA)).then((v) => (v ? Number(v) : null), () => null), r = revisor(claveDe("auditoria"));
    for (let desde = 0; ;) {
        const filas = await prisma.auditLog.findMany({ where: { orden: { gt: desde } }, orderBy: { orden: "asc" }, take: 1000, select: CAMPOS });
        for (const f of filas) r.leer({ ...f, orden: f.orden! }, huella(f.userId));
        if (filas.length < 1000) break;
        desde = filas.at(-1)!.orden!;
    }
    const { vistos, ultimo, fallas } = r.fin(punta);
    return { total: vistos, ultimo, fallas, milisegundos: Math.round(performance.now() - antes), conPunta: punta !== null };
}
