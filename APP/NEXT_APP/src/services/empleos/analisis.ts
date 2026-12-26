import "server-only";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { calcular, type Calce, type CvParaCalce } from "@/lib/empleos/calce";
import { nombreHabilidad } from "@/lib/empleos/habilidades";
import { leerSueldo, type Moneda, type Periodo, type SueldoOferta } from "@/lib/empleos/sueldo-oferta";
import type { MotivoIA } from "@/lib/ia-panel";
import { pedirLectura, type LecturaIA } from "./lectura";

export type { LecturaIA };

const DETALLE = {
    skills: { orderBy: { sortOrder: "asc" } }, experiences: { orderBy: { sortOrder: "asc" } }, projects: { orderBy: { sortOrder: "asc" } },
    education: { orderBy: { sortOrder: "asc" } }, certifications: { orderBy: { sortOrder: "asc" } }, languages: { orderBy: { sortOrder: "asc" } },
} as const satisfies Prisma.CvVersionInclude;
export type CvCompleto = Prisma.CvVersionGetPayload<{ include: typeof DETALLE }>;

/** El CV pedido; sin id, el principal y, si no hay, el último que se tocó. Siempre del propio usuario. */
export async function cargarCv(userId: string, id?: string): Promise<CvCompleto | null> {
    return prisma.cvVersion.findFirst({ where: { userId, ...(id ? { id } : {}) }, include: DETALLE, orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }] });
}

export function aCalce(cv: CvCompleto): CvParaCalce {
    return {
        titulo: cv.title, resumen: cv.summary, ubicacion: cv.location,
        habilidades: cv.skills.map((s) => ({ categoria: s.category, items: s.items })),
        experiencias: cv.experiences.map((e) => ({ cargo: e.position, empresa: e.company, desde: e.startDate, hasta: e.endDate, actual: e.isCurrent, descripcion: e.description, logros: e.achievements })),
        proyectos: cv.projects.map((p) => ({ nombre: p.name, descripcion: p.description, tecnologias: p.technologies })),
        estudios: cv.education.map((e) => ({ titulo: e.degree, institucion: e.institution, area: e.field })),
        certificaciones: cv.certifications.map((c) => ({ nombre: c.name, emisor: c.issuer })),
        idiomas: cv.languages.map((l) => ({ idioma: l.language, nivel: l.level })),
    };
}

type Vacante = Prisma.JobVacancyGetPayload<object>;
export function sueldoDe(v: Pick<Vacante, "salaryMin" | "salaryMax" | "salaryCurrency" | "salaryPeriod" | "salaryNet" | "salaryRange">): SueldoOferta | null {
    if (v.salaryMin && v.salaryMax && v.salaryCurrency && v.salaryPeriod) return { min: v.salaryMin, max: v.salaryMax, moneda: v.salaryCurrency as Moneda, periodo: v.salaryPeriod as Periodo, liquido: v.salaryNet };
    return leerSueldo(v.salaryRange, true);
}

export const calceDe = (cv: CvCompleto, v: Vacante): Calce => calcular(aCalce(cv), {
    titulo: v.title, texto: v.description, ubicaciones: v.location ? [v.location] : [], presencial: v.workMode === "ONSITE" || v.workMode === "HYBRID",
    tieneSueldo: sueldoDe(v) !== null, postulantes: v.applicantsCount, publicada: v.postedAt,
});

export async function analizar(userId: string, vacancyId: string, cvId?: string) {
    const [vacante, cv] = await Promise.all([prisma.jobVacancy.findFirst({ where: { id: vacancyId, userId } }), cargarCv(userId, cvId)]);
    if (!vacante) return { error: "La oferta no existe." } as const;
    if (!cv) return { error: "Primero crea una versión de tu CV en Currículum." } as const;
    const c = calceDe(cv, vacante);
    const analisis = await prisma.vacancyAnalysis.create({
        data: {
            userId, vacancyId, cvVersionId: cv.id, matchScore: c.puntaje, decision: c.decision, summary: c.motivo,
            matchedSkills: c.coinciden.map(nombreHabilidad), missingSkills: c.faltan.map(nombreHabilidad), recommendedSkills: c.faltan.slice(0, 10).map(nombreHabilidad),
            extractedKeywords: c.destacar.map(nombreHabilidad), learningPlan: [], detail: c as unknown as Prisma.InputJsonValue,
        },
        select: { id: true },
    });
    return { id: analisis.id, calce: c, cvId: cv.id } as const;
}

/** Lectura crítica con IA sobre un análisis ya hecho. Al modelo no van el nombre, el correo ni el teléfono. */
export async function leerConIA(userId: string, analisisId: string): Promise<{ lectura: LecturaIA } | { motivo: MotivoIA } | { error: string }> {
    const a = await prisma.vacancyAnalysis.findFirst({ where: { id: analisisId, userId }, include: { vacancy: true, cvVersion: { include: DETALLE } } });
    if (!a) return { error: "El análisis no existe." };
    const c = a.detail as unknown as Calce | null;
    const r = await pedirLectura({ uso: "empleos", cv: aCalce(a.cvVersion), aniosCv: c?.aniosCv ?? null, exigencias: c?.exigencias ?? [], cargo: a.vacancy.title, empresa: a.vacancy.company, aviso: a.vacancy.description });
    if ("motivo" in r) return r;
    const { lectura } = r;
    await prisma.vacancyAnalysis.update({ where: { id: a.id }, data: { ai: lectura as unknown as Prisma.InputJsonValue } });
    return { lectura };
}

/** Crea una versión nueva del CV con los cambios elegidos (los textos salen de la base, no del navegador). */
export async function crearCvAdaptado(userId: string, analisisId: string, elegidos: string[]) {
    const a = await prisma.vacancyAnalysis.findFirst({ where: { id: analisisId, userId }, include: { vacancy: { select: { id: true, title: true, company: true } }, cvVersion: { include: DETALLE } } });
    const lectura = a?.ai as unknown as LecturaIA | null;
    if (!a || !lectura) return { error: "Primero pide la lectura con IA." } as const;
    const cambios = lectura.cambios.filter((c) => elegidos.includes(c.id));
    if (!cambios.length) return { error: "Elige al menos un cambio." } as const;
    const cv = a.cvVersion, de = (donde: string, campo: string) => cambios.find((c) => c.donde === donde && c.campo === campo)?.despues;
    const lineas = (t?: string) => t?.split("\n").map((x) => x.replace(/^[\s•*-]+/, "").trim()).filter(Boolean);
    const sin = <T extends { id: string; cvVersionId: string }>({ id: _i, cvVersionId: _c, ...resto }: T) => resto;
    return prisma.$transaction(async (tx) => {
        const nueva = await tx.cvVersion.create({
            data: {
                userId, isDefault: false, name: `${cv.name} para ${a.vacancy.company}`.slice(0, 180), fullName: cv.fullName, email: cv.email, phone: cv.phone, location: cv.location,
                orcid: cv.orcid, linkedin: cv.linkedin, github: cv.github, website: cv.website, latexCode: null, pdfUrl: null,
                title: de("cv", "titulo") ?? cv.title, summary: de("cv", "resumen") ?? cv.summary,
                experiences: { create: cv.experiences.map((e, i) => ({ ...sin(e), description: de(`e${i}`, "descripcion") ?? e.description, achievements: lineas(de(`e${i}`, "logros")) ?? e.achievements })) },
                projects: { create: cv.projects.map((p, i) => ({ ...sin(p), description: de(`p${i}`, "descripcion") ?? p.description })) },
                skills: { create: cv.skills.map(sin) }, education: { create: cv.education.map(sin) }, certifications: { create: cv.certifications.map(sin) }, languages: { create: cv.languages.map(sin) },
            },
            select: { id: true, name: true },
        });
        const adaptacion = await tx.cvVacancyAdaptation.create({
            data: { vacancyId: a.vacancy.id, baseCvVersionId: cv.id, adaptedCvVersionId: nueva.id, mode: "ASSISTED", appliedChanges: { cambios } as unknown as Prisma.InputJsonValue },
            select: { id: true },
        });
        return { cvId: nueva.id, nombre: nueva.name, adaptacionId: adaptacion.id } as const;
    });
}
