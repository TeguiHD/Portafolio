import "server-only";
import { prisma } from "@/lib/prisma";
import type { Herramienta } from "./lista";

const VISTAS = ["view"], USOS = ["use", "generate", "process", "copy", "convert", "ai_generate", "ai_examples", "ai_code"], DESCARGAS = ["download"];

/** Las herramientas con su uso, contado en una sola consulta agrupada. */
export async function herramientasConUso(): Promise<Herramienta[]> {
    const [lista, grupos] = await Promise.all([
        prisma.tool.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, slug: true, name: true, description: true, icon: true, category: true, isPublic: true, isActive: true } }),
        prisma.toolUsage.groupBy({ by: ["toolId", "action"], _count: { _all: true } }),
    ]);
    const por = new Map<string, Map<string, number>>();
    for (const g of grupos) { const m = por.get(g.toolId) ?? new Map<string, number>(); m.set(g.action, g._count._all); por.set(g.toolId, m); }
    return lista.map((t) => {
        const m = por.get(t.id), suma = (a: string[]) => a.reduce((s, x) => s + (m?.get(x) ?? 0), 0);
        return { ...t, stats: { views: suma(VISTAS), uses: suma(USOS), downloads: suma(DESCARGAS), total: m ? [...m.values()].reduce((a, b) => a + b, 0) : 0 } };
    });
}
