import Link from "next/link";
import { ChevronRight, CircleCheck, CircleDashed, CircleHelp, CircleX, ExternalLink, TriangleAlert } from "lucide-react";
import { requirePagePermission } from "@/lib/page-security";
import { prisma } from "@/lib/prisma";
import { mapaDelCv, queAprender, type Cumple, type Medida } from "@/lib/empleos/calce";
import { nombreHabilidad } from "@/lib/empleos/habilidades";
import { escribirSueldo } from "@/lib/empleos/sueldo-oferta";
import { aCalce, calceDe, cargarCv, sueldoDe, type LecturaIA } from "@/services/empleos/analisis";
import { baseSueldo, comparar, pagaEnChile } from "@/services/empleos/datos";
import { ENLACE, TITULO } from "../estilos";
import { Encabezado, hace, Liquido, TextoDecision, yaEsLiquido } from "../components/Piezas";
import { SourceBadge } from "../components/SourceBadge";
import { WORK_MODE_LABELS } from "../types";
import { Elegir } from "./Elegir";
import { Lectura } from "./Lectura";
import { Aprender } from "../aprender/Aprender";

export const dynamic = "force-dynamic";
const CUID = /^c[a-z0-9]{20,30}$/;

export default async function AnalisisPage({ searchParams }: { searchParams: Promise<{ vacancyId?: string; cv?: string }> }) {
    const s = await requirePagePermission("jobs.matching.run"), userId = s.user.id;
    const { vacancyId, cv: cvPedido } = await searchParams;
    const [vacantes, versiones] = await Promise.all([
        prisma.jobVacancy.findMany({ where: { userId, isActive: true }, select: { id: true, title: true, company: true }, orderBy: { updatedAt: "desc" }, take: 120 }),
        prisma.cvVersion.findMany({ where: { userId }, select: { id: true, name: true, isDefault: true }, orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }], take: 30 }),
    ]);
    const opciones = vacantes.map((v) => ({ id: v.id, nombre: `${v.title}, ${v.company}` })), cvs = versiones.map((v) => ({ id: v.id, nombre: `${v.name}${v.isDefault ? " (principal)" : ""}` }));
    const elegido = typeof cvPedido === "string" && CUID.test(cvPedido) ? cvPedido : undefined;
    const [vacante, cv] = await Promise.all([typeof vacancyId === "string" && CUID.test(vacancyId) ? prisma.jobVacancy.findFirst({ where: { id: vacancyId, userId } }) : null, cargarCv(userId, elegido).then((c) => c ?? cargarCv(userId))]);

    if (!vacante || !cv) {
        return (
            <div className="max-w-2xl space-y-6">
                <Encabezado titulo="Análisis">Elige una oferta para ver qué pide de verdad, qué de eso ya muestra tu CV y qué te conviene hacer.</Encabezado>
                {!cv ? <p className="border-t border-[var(--linea)] py-6 text-[var(--mut)]">Primero crea una versión de tu CV en <Link href="/admin/cv-editor" className={`${ENLACE} underline`}>Currículum</Link>.</p>
                    : opciones.length ? <Elegir vacantes={opciones} cvs={cvs} vacante="" cv={cv.id} />
                    : <p className="border-t border-[var(--linea)] py-6 text-[var(--mut)]">Aún no guardas ofertas. <Link href="/admin/jobs/portales" className={`${ENLACE} underline`}>Buscar ofertas</Link></p>}
            </div>
        );
    }

    const [base, guardado, metas, postulacion] = await Promise.all([
        baseSueldo(userId),
        prisma.vacancyAnalysis.findFirst({ where: { userId, vacancyId: vacante.id, cvVersionId: cv.id, ai: { not: { equals: null } } }, orderBy: { createdAt: "desc" }, select: { id: true, ai: true } }).catch(() => null),
        prisma.jobLearning.findMany({ where: { userId }, select: { skill: true, status: true } }),
        prisma.jobApplication.findFirst({ where: { userId, vacancyId: vacante.id }, orderBy: { createdAt: "desc" }, select: { id: true } }),
    ]);
    const c = calceDe(cv, vacante), sueldo = sueldoDe(vacante), comparado = comparar(sueldo, pagaEnChile(vacante, sueldo), base);
    const aprender = queAprender(c, mapaDelCv(aCalce(cv)).keys()), estados = new Map(metas.map((m) => [m.skill, m.status]));
    const grupos: [string, Medida[]][] = [["Lo excluyente", c.exigencias.filter((x) => x.tipo === "excluyente")], ["Lo deseable", c.exigencias.filter((x) => x.tipo === "deseable")], ["Lo que harías en el cargo", c.exigencias.filter((x) => x.tipo === "funcion")]];

    return (
        <div className="space-y-12">
            <header className="flex flex-col gap-6">
                <Elegir vacantes={opciones.some((o) => o.id === vacante.id) ? opciones : [{ id: vacante.id, nombre: `${vacante.title}, ${vacante.company}` }, ...opciones]} cvs={cvs} vacante={vacante.id} cv={cv.id} />
                <div className="border-t border-[var(--linea)] pt-6">
                    <div className="mb-2 flex flex-wrap items-center gap-3">
                        <SourceBadge source={vacante.source} />
                        {vacante.sourceUrl && <a href={vacante.sourceUrl} target="_blank" rel="noopener noreferrer" className={`${ENLACE} text-sm`}><ExternalLink className="size-3.5" aria-hidden="true" />Ver la oferta<span className="sr-only"> (otra pestaña)</span></a>}
                    </div>
                    <h2 className="text-2xl font-bold leading-tight tracking-[-0.02em] text-[var(--txt)]">{vacante.title}</h2>
                    <p className="mt-1 text-[var(--mut)]">{vacante.company}{vacante.location ? `, ${vacante.location}` : ""}</p>
                </div>
                <div className="grid gap-x-10 gap-y-6 lg:grid-cols-[auto_minmax(0,1fr)]">
                    <p className="m-0 text-[clamp(44px,7vw,68px)] font-extrabold leading-none tracking-[-0.05em] tabular-nums text-[var(--txt)]">{c.puntaje}<span className="text-[0.5em] font-bold"> %</span><span className="sr-only"> de calce con tu CV</span></p>
                    <div className="max-w-[62ch] self-center">
                        <p className="m-0 text-lg"><TextoDecision decision={c.decision} /></p>
                        <p className="m-0 mt-1 text-[var(--mut)]">{c.motivo}</p>
                    </div>
                </div>
                <dl className="grid border-t border-[var(--linea)] text-sm sm:grid-cols-2 lg:grid-cols-4">
                    <Dato t="Sueldo">{sueldo ? <>{escribirSueldo(sueldo)}{comparado && <span className="mt-1 block text-[var(--mut)]"><Liquido c={comparado} soloCambio={yaEsLiquido(sueldo)} /></span>}</> : "No lo dice"}</Dato>
                    <Dato t="Postulantes">{vacante.applicantsCount !== null ? <>{vacante.applicantsCount.toLocaleString("es-CL")}<span className="mt-1 block text-[var(--mut)]">visto {hace(vacante.applicantsCheckedAt)}</span></> : "No se sabe"}</Dato>
                    <Dato t="Publicada">{vacante.postedAt ? hace(vacante.postedAt) : "No se sabe"}</Dato>
                    <Dato t="Modalidad">{WORK_MODE_LABELS[vacante.workMode]}</Dato>
                </dl>
            </header>

            {c.alertas.length > 0 && (
                <section aria-labelledby="alertas">
                    <h3 id="alertas" className={`${TITULO} mb-2`}>Antes de postular, mira esto</h3>
                    <ul className="border-t border-[var(--linea)]">
                        {c.alertas.map((a) => (
                            <li key={a.id} className="grid grid-cols-[20px_minmax(0,1fr)] gap-x-3 border-b border-[var(--linea)] py-4">
                                <TriangleAlert className={`mt-0.5 size-4 ${a.grave ? "text-red-400" : "text-amber-400"}`} aria-hidden="true" />
                                <div className="max-w-[72ch] text-sm">
                                    <p className="m-0 font-semibold text-[var(--txt)]">{a.titulo}</p>
                                    <p className="m-0 mt-0.5 text-[var(--mut)]">{a.detalle}</p>
                                    {a.cita && <q className="mt-1.5 block text-[var(--mut)] italic">{a.cita.slice(0, 220)}</q>}
                                </div>
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            <section aria-labelledby="pide">
                <h3 id="pide" className={`${TITULO} mb-2`}>Qué pide y qué muestra tu CV</h3>
                {c.exigencias.length === 0 && <p className="border-t border-[var(--linea)] py-4 text-[var(--mut)]">No se encontraron requisitos claros en el texto de la oferta.</p>}
                <div className="space-y-6 border-t border-[var(--linea)] pt-4">
                    {grupos.map(([nombre, lista], i) => lista.length > 0 && (
                        <details key={nombre} open={i < 2} className="group">
                            <summary className="flex min-h-11 cursor-pointer items-center gap-3 rounded font-semibold text-[var(--txt)] focus-visible:outline-2 focus-visible:outline-[var(--acento)]"><ChevronRight className="-mr-1 size-4 text-[var(--mut)] transition-transform group-open:rotate-90 motion-reduce:transition-none" aria-hidden="true" />{nombre}<span className="font-mono text-xs font-medium text-[var(--mut)]">{lista.filter((x) => x.cumple === "si").length} de {lista.length} cubiertas</span></summary>
                            <ul className="mt-1 border-t border-[var(--linea)]">{lista.map((x) => <Exigencia key={x.id} x={x} />)}</ul>
                        </details>
                    ))}
                </div>
            </section>

            {c.destacar.length > 0 && <p className="max-w-[72ch] text-sm text-[var(--mut)]">Tu CV respalda <b className="font-semibold text-[var(--txt)]">{c.destacar.map(nombreHabilidad).join(", ")}</b>, pero el título y el resumen no lo nombran. Es lo primero que se lee.</p>}

            <Lectura key={`${vacante.id}|${cv.id}|${guardado?.id ?? ""}`} vacancyId={vacante.id} cvId={cv.id} analisisId={guardado?.id ?? null} inicial={(guardado?.ai as unknown as LecturaIA | null) ?? null} cv={aCalce(cv)} enSeguimiento={postulacion !== null} />

            {aprender.length > 0 && (
                <section aria-labelledby="aprender">
                    <h3 id="aprender" className={`${TITULO} mb-2`}>Qué aprender para este cargo</h3>
                    <Aprender pasos={aprender.slice(0, 8).map((p) => ({ ...p, estado: estados.get(p.id) ?? null }))} />
                </section>
            )}

            <details className="group border-t border-[var(--linea)] pt-4 text-sm">
                <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold text-[var(--mut)]"><ChevronRight className="size-4 transition-transform group-open:rotate-90 motion-reduce:transition-none" aria-hidden="true" />Leer la oferta completa</summary>
                <p className="mt-3 max-w-[76ch] whitespace-pre-line leading-relaxed text-[var(--mut)]">{vacante.description}</p>
            </details>
        </div>
    );
}

function Dato({ t, children }: { t: string; children: React.ReactNode }) {
    return <div className="border-b border-[var(--linea)] py-3 pr-4"><dt className="text-[var(--mut)]">{t}</dt><dd className="m-0 mt-0.5 text-[var(--txt)]">{children}</dd></div>;
}

const ESTADO: Record<Cumple, { texto: string; color: string; Icono: typeof CircleCheck }> = {
    si: { texto: "Cubierto", color: "text-emerald-400", Icono: CircleCheck }, parcial: { texto: "A medias", color: "text-amber-400", Icono: CircleDashed },
    no: { texto: "Falta", color: "text-red-400", Icono: CircleX }, revisar: { texto: "Revísalo tú", color: "text-[var(--mut)]", Icono: CircleHelp },
};
function Exigencia({ x }: { x: Medida }) {
    const e = ESTADO[x.cumple];
    return (
        <li className="grid gap-x-6 gap-y-1 border-b border-[var(--linea)] py-3 text-sm sm:grid-cols-[minmax(0,1fr)_9rem]">
            <p className="m-0 max-w-[76ch] text-[var(--txt)]">{x.texto}</p>
            <p className={`m-0 flex items-center gap-1.5 font-semibold sm:justify-end ${e.color}`}><e.Icono className="size-4" aria-hidden="true" />{e.texto}</p>
            {(x.evidencia.length > 0 || x.nota) && <p className="m-0 max-w-[76ch] text-[var(--mut)] sm:col-span-2">{[x.nota, x.evidencia.length ? x.evidencia.join(", ") : null].filter(Boolean).join(". ")}</p>}
        </li>
    );
}
