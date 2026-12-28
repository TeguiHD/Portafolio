"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import { createAuditLog } from "@/lib/audit";
import { AVISO_IA } from "@/lib/ia-panel";
import { nombreHabilidad, PORID, plano } from "@/lib/empleos/habilidades";
import type { Decision } from "@/lib/empleos/calce";
import { claveEmpresa, PORTALES, type OfertaWeb, type Portal } from "@/lib/empleos/portales";
import { escribirSueldo, leerSueldo, type SueldoOferta } from "@/lib/empleos/sueldo-oferta";
import { analizar, calceDe, cargarCv, crearCvAdaptado, leerConIA, type LecturaIA } from "@/services/empleos/analisis";
import { scrapeVacancyFromUrl } from "@/services/job-scraper";
import { buscarOfertas, ofertasDeEmpresa } from "@/services/empleos/buscar";
import { conPermiso, type Fallo } from "./permiso";

const id = z.string().cuid();
const refrescar = () => revalidatePath("/admin/jobs", "layout");
const registrar = (userId: string, action: string, targetId: string, targetType: string, metadata: Record<string, string | number | boolean | null> = {}) =>
    createAuditLog({ action, category: "users", userId, targetId, targetType, metadata });

/** Guarda una oferta de un portal. El navegador solo dice cuál: los datos salen otra vez del portal, no de lo que mande. */
export async function guardarOferta(entrada: { portal: string; externo: string; busqueda: string; empresa?: string }): Promise<{ id: string; repetida: boolean } | Fallo> {
    const p = await conPermiso("jobs.vacancies.manage", 30);
    if ("error" in p) return p;
    const e = z.object({ portal: z.enum(Object.keys(PORTALES) as [Portal, ...Portal[]]), externo: z.string().min(1).max(180), busqueda: z.string().max(80), empresa: z.string().max(120).optional() }).safeParse(entrada);
    if (!e.success) return { error: "La oferta no es válida." };
    const { portal, externo, busqueda, empresa } = e.data;
    const antes = await prisma.jobVacancy.findFirst({ where: { userId: p.userId, source: portal, sourceExternalId: externo }, select: { id: true } });
    if (antes) return { id: antes.id, repetida: true };
    const lista = empresa ? await ofertasDeEmpresa(empresa).catch(() => [] as OfertaWeb[]) : (await buscarOfertas(busqueda, PORTALES[portal].alcance)).ofertas;
    const o = lista.find((x) => x.portal === portal && x.externo === externo);
    if (!o) return { error: "El portal ya no muestra esa oferta. Vuelve a buscar." };
    // De estos solo se conoce el resumen: la oferta completa se lee en su página, igual que al importar un enlace.
    if (o.resumida) return importarOferta(o.enlace);
    if (o.texto.length < 40) return { error: "La oferta casi no trae descripción. Ábrela en el portal y agrégala a mano." };
    let nueva: { id: string };
    try {
        nueva = await prisma.jobVacancy.create({
            data: {
                userId: p.userId, source: portal, sourceExternalId: externo, sourceUrl: o.enlace, title: o.titulo, company: o.empresa,
                location: o.ubicaciones.join(", ").slice(0, 260) || null, workMode: o.modalidad, description: o.texto,
                normalizedText: plano(`${o.titulo} ${o.empresa} ${o.texto}`), country: o.empresaPais, postedAt: o.publicada ? new Date(o.publicada) : null, lastSyncedAt: new Date(),
                ...enBase(o.sueldo),
                ...(o.postulantes !== null ? { applicantsCount: o.postulantes, applicantsCheckedAt: new Date(), applicantCounts: { create: { count: o.postulantes } } } : {}),
                metadata: { empresaPortal: o.empresaPortal, empresaWeb: o.empresaWeb },
            },
            select: { id: true },
        });
    } catch (x) {
        // Doble clic: la segunda petición choca con el índice único y vale la primera.
        if (!(x instanceof Prisma.PrismaClientKnownRequestError) || x.code !== "P2002") throw x;
        const ya = await prisma.jobVacancy.findFirst({ where: { userId: p.userId, source: portal, sourceExternalId: externo }, select: { id: true } });
        return ya ? { id: ya.id, repetida: true } : { error: "No se pudo guardar." };
    }
    await analizar(p.userId, nueva.id);
    await registrar(p.userId, "jobs.vacancy.saved", nueva.id, "jobVacancy", { portal, empresa: o.empresa });
    refrescar();
    return { id: nueva.id, repetida: false };
}

const enBase = (s: SueldoOferta | null) => (s ? { salaryMin: s.min, salaryMax: s.max, salaryCurrency: s.moneda, salaryPeriod: s.periodo, salaryNet: s.liquido, salaryRange: escribirSueldo(s) } : {});

const FALLOS_ENLACE: Record<string, string> = {
    INVALID_URL: "Ese enlace no es válido.", INVALID_PROTOCOL: "Ese enlace no es válido.", HTTPS_REQUIRED: "El enlace tiene que partir con https://.",
    BLOCKED_HOST: "Ese enlace no lleva a un portal conocido.", UNSUPPORTED_SOURCE: "Ese portal no está en la lista. Copia el texto y agrégala a mano.", NON_STANDARD_PORT: "Ese enlace no es válido.",
    SCRAPE_TIMEOUT: "El portal tardó demasiado. Vuelve a intentarlo.", SCRAPE_UNSUPPORTED_CONTENT_TYPE: "Ese enlace no abre una página.", SCRAPE_HTML_TOO_LARGE: "La página es demasiado grande. Agrégala a mano.",
    INVALID_SCRAPED_TITLE: "La página no muestra la oferta sin iniciar sesión. Copia el texto y agrégala a mano.", INVALID_SCRAPED_DESCRIPTION: "La página no muestra la oferta sin iniciar sesión. Copia el texto y agrégala a mano.",
    SCRAPE_HTTP_404: "La oferta ya no existe en el portal.", SCRAPE_HTTP_410: "La oferta ya se cerró.",
};
export async function importarOferta(url: string): Promise<{ id: string; repetida: boolean } | Fallo> {
    const p = await conPermiso("jobs.vacancies.manage", 15);
    if ("error" in p) return p;
    if (!z.string().trim().url().max(2000).safeParse(url).success) return { error: FALLOS_ENLACE.INVALID_URL! };
    let o: Awaited<ReturnType<typeof scrapeVacancyFromUrl>>;
    try { o = await scrapeVacancyFromUrl(url.trim()); } catch (x) {
        const codigo = x instanceof Error ? x.message : "";
        return { error: FALLOS_ENLACE[codigo] ?? (/^SCRAPE_HTTP_(?:401|403|429|999)$/.test(codigo) ? "El portal no deja leer la oferta desde aquí. Copia el texto y agrégala a mano." : "No se pudo leer la oferta. Copia el texto y agrégala a mano.") };
    }
    const cual = o.sourceExternalId ? { source: o.source, sourceExternalId: o.sourceExternalId } : { sourceUrl: o.sourceUrl };
    const antes = await prisma.jobVacancy.findFirst({ where: { userId: p.userId, ...cual }, select: { id: true } });
    if (antes) return { id: antes.id, repetida: true };
    const nueva = await prisma.jobVacancy.create({
        data: {
            userId: p.userId, source: o.source, sourceExternalId: o.sourceExternalId, sourceUrl: o.sourceUrl, title: o.title, company: o.company, location: o.location, workMode: o.workMode,
            description: o.description, normalizedText: plano(`${o.title} ${o.company} ${o.description}`), country: o.country, postedAt: o.postedAt, lastSyncedAt: new Date(), metadata: o.metadata as Prisma.InputJsonValue,
            ...enBase(o.salary), ...(o.applicants !== null ? { applicantsCount: o.applicants, applicantsCheckedAt: new Date(), applicantCounts: { create: { count: o.applicants } } } : {}),
        },
        select: { id: true },
    });
    await analizar(p.userId, nueva.id);
    await registrar(p.userId, "jobs.vacancy.imported", nueva.id, "jobVacancy", { portal: o.source });
    refrescar();
    return { id: nueva.id, repetida: false };
}

const aMano = z.object({
    titulo: z.string().trim().min(3).max(260), empresa: z.string().trim().min(2).max(260), lugar: z.string().trim().max(260), sueldo: z.string().trim().max(140),
    enlace: z.union([z.literal(""), z.string().trim().url().max(1200).refine((u) => /^https?:/i.test(u))]), modalidad: z.enum(["ONSITE", "HYBRID", "REMOTE", "UNSPECIFIED"]), texto: z.string().trim().min(40).max(25_000),
});
export async function agregarOferta(entrada: z.infer<typeof aMano>): Promise<{ id: string } | Fallo> {
    const p = await conPermiso("jobs.vacancies.manage", 30);
    if ("error" in p) return p;
    const e = aMano.safeParse(entrada);
    if (!e.success) {
        const campo = e.error.issues[0]?.path[0];
        return { error: campo === "texto" ? "Pega la oferta completa: hacen falta al menos 40 caracteres." : campo === "enlace" ? "El enlace no es válido." : "Revisa el cargo y la empresa." };
    }
    const o = e.data, escrito = leerSueldo(o.sueldo, "mano"), sueldo = escrito ?? leerSueldo(o.texto);
    if (o.sueldo && !escrito) return { error: "No entendí el sueldo. Escríbelo como «1.500.000 líquidos», «UF 45» o «USD 3.000 al mes»." };
    const nueva = await prisma.jobVacancy.create({
        data: { userId: p.userId, source: "MANUAL", sourceUrl: o.enlace || null, title: o.titulo, company: o.empresa, location: o.lugar || null, workMode: o.modalidad, description: o.texto, normalizedText: plano(`${o.titulo} ${o.empresa} ${o.texto}`), ...enBase(sueldo) },
        select: { id: true },
    });
    await analizar(p.userId, nueva.id);
    await registrar(p.userId, "jobs.vacancy.created", nueva.id, "jobVacancy", { empresa: o.empresa });
    refrescar();
    return { id: nueva.id };
}

export interface OfertaParaCv { id: string; titulo: string; empresa: string; puntaje: number; decision: Decision; faltan: string[] }
/** Las ofertas guardadas medidas con una versión del CV, las que más calzan primero. */
export async function ofertasParaCv(cvId: string): Promise<{ ofertas: OfertaParaCv[] } | Fallo> {
    const p = await conPermiso("jobs.matching.run");
    if ("error" in p) return p;
    if (!id.safeParse(cvId).success) return { error: "Esa versión no existe." };
    const [cv, vacantes] = await Promise.all([cargarCv(p.userId, cvId), prisma.jobVacancy.findMany({ where: { userId: p.userId, isActive: true }, orderBy: { updatedAt: "desc" }, take: 60 })]);
    if (!cv) return { error: "Esa versión no existe." };
    return { ofertas: vacantes.map((v) => { const c = calceDe(cv, v); return { id: v.id, titulo: v.title, empresa: v.company, puntaje: c.puntaje, decision: c.decision, faltan: c.faltan.slice(0, 4).map(nombreHabilidad) }; }).sort((a, b) => Number(a.decision === "pasa") - Number(b.decision === "pasa") || b.puntaje - a.puntaje).slice(0, 15) };
}

export async function borrarOferta(vacancyId: string): Promise<{ ok: true } | Fallo> {
    const p = await conPermiso("jobs.vacancies.manage");
    if ("error" in p) return p;
    if (!id.safeParse(vacancyId).success) return { error: "La oferta no existe." };
    const v = await prisma.jobVacancy.findFirst({ where: { id: vacancyId, userId: p.userId }, select: { _count: { select: { applications: true } } } });
    if (!v) return { error: "La oferta no existe." };
    // Con una postulación asociada se archiva: borrarla se llevaría el historial.
    if (v._count.applications) await prisma.jobVacancy.updateMany({ where: { id: vacancyId, userId: p.userId }, data: { isActive: false } });
    else await prisma.jobVacancy.deleteMany({ where: { id: vacancyId, userId: p.userId } });
    await registrar(p.userId, v._count.applications ? "jobs.vacancy.archived" : "jobs.vacancy.deleted", vacancyId, "jobVacancy");
    refrescar();
    return { ok: true };
}

/** Analiza y pide la lectura crítica. Cada llamada gasta cuota de IA: máximo 6 por minuto. */
export async function pedirLectura(vacancyId: string, cvId: string): Promise<{ analisisId: string; lectura: LecturaIA } | Fallo> {
    const p = await conPermiso("jobs.matching.run", 6);
    if ("error" in p) return p;
    if (!id.safeParse(vacancyId).success || !id.safeParse(cvId).success) return { error: "La oferta no existe." };
    const a = await analizar(p.userId, vacancyId, cvId);
    if ("error" in a) return { error: a.error! };
    const r = await leerConIA(p.userId, a.id);
    if ("error" in r) return r;
    if ("motivo" in r) return { error: r.motivo === "sin-forma" ? "La IA respondió algo que no se pudo leer. Vuelve a intentarlo." : AVISO_IA[r.motivo] };
    await registrar(p.userId, "jobs.vacancy.analyzed", vacancyId, "jobVacancy", { cambios: r.lectura.cambios.length, descartados: r.lectura.descartados.length });
    refrescar();
    return { analisisId: a.id, lectura: r.lectura };
}

export async function adaptarCv(analisisId: string, elegidos: string[]): Promise<{ cvId: string; nombre: string; adaptacionId: string } | Fallo> {
    const p = await conPermiso("jobs.matching.run", 20);
    if ("error" in p) return p;
    const e = z.object({ a: id, c: z.array(z.string().max(8)).min(1).max(12) }).safeParse({ a: analisisId, c: elegidos });
    if (!e.success) return { error: "Elige al menos un cambio." };
    const r = await crearCvAdaptado(p.userId, e.data.a, e.data.c);
    if ("error" in r) return { error: r.error! };
    await registrar(p.userId, "jobs.cv.adapted", r.cvId, "cvVersion", { cambios: e.data.c.length });
    refrescar();
    return { cvId: r.cvId, nombre: r.nombre, adaptacionId: r.adaptacionId };
}

/** Pasa una oferta a seguimiento con el CV elegido. Si ya estaba, no la duplica. */
export async function seguirOferta(vacancyId: string, cvId: string, adaptacionId?: string): Promise<{ id: string; repetida: boolean } | Fallo> {
    const p = await conPermiso("jobs.applications.manage");
    if ("error" in p) return p;
    if (!id.safeParse(vacancyId).success || !id.safeParse(cvId).success || (adaptacionId && !id.safeParse(adaptacionId).success)) return { error: "La oferta no existe." };
    const [v, cv, ad, ya, an] = await Promise.all([
        prisma.jobVacancy.findFirst({ where: { id: vacancyId, userId: p.userId }, select: { id: true, title: true, company: true, sourceUrl: true } }),
        prisma.cvVersion.findFirst({ where: { id: cvId, userId: p.userId }, select: { id: true } }),
        adaptacionId ? prisma.cvVacancyAdaptation.findFirst({ where: { id: adaptacionId, vacancy: { id: vacancyId, userId: p.userId } }, select: { id: true } }) : null,
        prisma.jobApplication.findFirst({ where: { userId: p.userId, vacancyId, status: { notIn: ["REJECTED", "CLOSED"] } }, select: { id: true } }),
        prisma.vacancyAnalysis.findFirst({ where: { userId: p.userId, vacancyId }, orderBy: { createdAt: "desc" }, select: { id: true } }),
    ]);
    if (!v || !cv) return { error: "La oferta no existe." };
    if (ya) return { id: ya.id, repetida: true };
    const estado = ad ? "CV_ADAPTED" : "PENDING";
    const nueva = await prisma.jobApplication.create({
        data: {
            userId: p.userId, vacancyId, cvVersionId: cv.id, analysisId: an?.id ?? null, adaptationId: ad?.id ?? null, status: estado, company: v.company, roleTitle: v.title, sourceUrl: v.sourceUrl,
            events: { create: { userId: p.userId, toStatus: estado } },
        },
        select: { id: true },
    });
    await registrar(p.userId, "jobs.application.created", nueva.id, "jobApplication", { empresa: v.company });
    refrescar();
    return { id: nueva.id, repetida: false };
}

/** Vuelve a mirar cuántas personas han postulado (solo Get on Board lo publica). */
export async function refrescarPostulantes(): Promise<{ revisadas: number; cambiaron: number } | Fallo> {
    const p = await conPermiso("jobs.vacancies.manage", 4);
    if ("error" in p) return p;
    const vacantes = await prisma.jobVacancy.findMany({ where: { userId: p.userId, isActive: true, source: "GETONBOARD" }, select: { id: true, sourceExternalId: true, applicantsCount: true, metadata: true }, orderBy: { applicantsCheckedAt: { sort: "asc", nulls: "first" } }, take: 60 });
    const porEmpresa = Map.groupBy(vacantes, (v) => String((v.metadata as { empresaPortal?: string } | null)?.empresaPortal ?? ""));
    porEmpresa.delete("");
    let revisadas = 0, cambiaron = 0;
    for (const [empresa, suyas] of [...porEmpresa].slice(0, 12)) {
        const abiertas = await ofertasDeEmpresa(empresa).catch(() => null);
        if (!abiertas) continue;
        for (const v of suyas) {
            const o = abiertas.find((x) => x.externo === v.sourceExternalId);
            if (!o || o.postulantes === null) continue;
            revisadas++;
            const cambio = o.postulantes !== v.applicantsCount;
            if (cambio) cambiaron++;
            await prisma.jobVacancy.update({ where: { id: v.id }, data: { applicantsCount: o.postulantes, applicantsCheckedAt: new Date(), ...(cambio ? { applicantCounts: { create: { count: o.postulantes } } } : {}) } });
        }
    }
    refrescar();
    return { revisadas, cambiaron };
}

/** Postulantes anotados a mano (los que muestra LinkedIn, por ejemplo). */
export async function anotarPostulantes(vacancyId: string, cuantos: number): Promise<{ ok: true } | Fallo> {
    const p = await conPermiso("jobs.vacancies.manage");
    if ("error" in p) return p;
    if (!id.safeParse(vacancyId).success || !Number.isInteger(cuantos) || cuantos < 0 || cuantos > 100_000) return { error: "Escribe un número entre 0 y 100.000." };
    const r = await prisma.jobVacancy.updateMany({ where: { id: vacancyId, userId: p.userId }, data: { applicantsCount: cuantos, applicantsCheckedAt: new Date() } });
    if (!r.count) return { error: "La oferta no existe." };
    await prisma.vacancyApplicantCount.create({ data: { vacancyId, count: cuantos } });
    refrescar();
    return { ok: true };
}

const monto = z.number().int().min(100_000).max(100_000_000).nullable();
export async function guardarSueldo(actual: number | null, meta: number | null): Promise<{ ok: true } | Fallo> {
    const p = await conPermiso("jobs.vacancies.manage");
    if ("error" in p) return p;
    const e = z.object({ actual: monto, meta: monto }).safeParse({ actual, meta });
    if (!e.success) return { error: "Escribe montos en pesos al mes, desde $100.000." };
    const datos = { currentNet: e.data.actual, targetNet: e.data.meta };
    await prisma.jobSearchProfile.upsert({ where: { userId: p.userId }, create: { userId: p.userId, ...datos }, update: datos });
    refrescar();
    return { ok: true };
}

export async function guardarEmpresa(entrada: { nombre: string; sigue?: boolean; nota?: string; puntos?: number | null }): Promise<{ ok: true } | Fallo> {
    const p = await conPermiso("jobs.vacancies.manage");
    if ("error" in p) return p;
    const e = z.object({ nombre: z.string().trim().min(1).max(200), sigue: z.boolean().optional(), nota: z.string().trim().max(2000).optional(), puntos: z.number().int().min(1).max(5).nullable().optional() }).safeParse(entrada);
    if (!e.success) return { error: "Los datos no son válidos." };
    const { nombre, sigue, nota, puntos } = e.data, key = claveEmpresa(nombre);
    const datos = { ...(sigue !== undefined ? { following: sigue } : {}), ...(nota !== undefined ? { notes: nota || null } : {}), ...(puntos !== undefined ? { rating: puntos } : {}) };
    await prisma.jobCompany.upsert({ where: { userId_key: { userId: p.userId, key } }, create: { userId: p.userId, key, name: nombre, ...datos }, update: datos });
    refrescar();
    return { ok: true };
}

const ESTADOS = z.enum(["PENDIENTE", "APRENDIENDO", "LISTO"]).nullable();
export async function marcarAprendizaje(habilidad: string, estado: "PENDIENTE" | "APRENDIENDO" | "LISTO" | null): Promise<{ ok: true } | Fallo> {
    const p = await conPermiso("jobs.vacancies.manage");
    if ("error" in p) return p;
    const e = ESTADOS.safeParse(estado);
    if (!PORID.has(habilidad) || !e.success) return { error: "Esa habilidad no existe." };
    if (e.data === null) await prisma.jobLearning.deleteMany({ where: { userId: p.userId, skill: habilidad } });
    else await prisma.jobLearning.upsert({ where: { userId_skill: { userId: p.userId, skill: habilidad } }, create: { userId: p.userId, skill: habilidad, status: e.data }, update: { status: e.data } });
    refrescar();
    return { ok: true };
}
