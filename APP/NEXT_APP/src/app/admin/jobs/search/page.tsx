import { requirePagePermission } from "@/lib/page-security";
import { prisma } from "@/lib/prisma";
import SearchClient from "./client";
import { yaEsLiquido } from "../components/Piezas";
import { sueldoDe } from "@/services/empleos/analisis";
import { baseSueldo, comparar, pagaEnChile } from "@/services/empleos/datos";
import { escribirSueldo } from "@/lib/empleos/sueldo-oferta";
import type { CvVersionOption, VacancyItem } from "../types";

export const dynamic = "force-dynamic";

export default async function JobsSearchPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    const session = await requirePagePermission("jobs.vacancies.view");
    // ?importar=<enlace> abre el formulario con el enlace puesto (viene de «Compartir» en el teléfono); ?importar=1, vacío.
    const pedido = (await searchParams).importar, importar = typeof pedido === "string" ? (/^https:\/\//.test(pedido) ? pedido.slice(0, 2000) : "") : null;

    const userId = session.user.id;

    const [vacanciesRaw, cvVersionsRaw, base] = await Promise.all([
        prisma.jobVacancy.findMany({
            where: { userId, isActive: true },
            include: {
                analyses: {
                    orderBy: { createdAt: "desc" },
                    take: 1,
                    select: { id: true, matchScore: true, decision: true, createdAt: true },
                },
                _count: { select: { analyses: true, applications: true } },
            },
            orderBy: { updatedAt: "desc" },
            take: 120,
        }),
        prisma.cvVersion.findMany({
            where: { userId },
            select: { id: true, name: true, isDefault: true, updatedAt: true },
            orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
            take: 5,
        }),
        baseSueldo(userId),
    ]);

    const sueldoDeFila = (v: (typeof vacanciesRaw)[number]): VacancyItem["sueldo"] => {
        const dicho = sueldoDe(v);
        if (!dicho) return null;
        const c = comparar(dicho, pagaEnChile(v, dicho), base), repetido = yaEsLiquido(dicho);
        return { texto: escribirSueldo(dicho), liquidoMin: repetido ? null : c?.liquido.min ?? null, liquidoMax: c?.liquido.max ?? null, pctMin: c?.cambio?.pctMin ?? null, pctMax: c?.cambio?.pctMax ?? null };
    };

    const vacancies: VacancyItem[] = vacanciesRaw.map((v) => ({
        id: v.id,
        source: v.source,
        sourceUrl: v.sourceUrl,
        title: v.title,
        company: v.company,
        location: v.location,
        workMode: (v.workMode as VacancyItem["workMode"]) ?? "UNSPECIFIED",
        isActive: v.isActive,
        updatedAt: v.updatedAt.toISOString(),
        sueldo: sueldoDeFila(v),
        applicantsCount: v.applicantsCount,
        decision: v.analyses[0]?.decision ?? null,
        analyses: v.analyses.map((a) => ({
            id: a.id,
            matchScore: a.matchScore,
            createdAt: a.createdAt.toISOString(),
        })),
        _count: v._count,
    }));

    const cvVersions: CvVersionOption[] = cvVersionsRaw.map((cv) => ({
        id: cv.id,
        name: cv.name,
        isDefault: cv.isDefault,
        updatedAt: cv.updatedAt.toISOString(),
    }));

    return <SearchClient initialVacancies={vacancies} cvVersions={cvVersions} importar={importar} />;
}
