import Link from "next/link";
import { ArrowRight, CalendarClock, MailQuestion } from "lucide-react";
import { requireAnyPermission } from "@/lib/page-security";
import { prisma } from "@/lib/prisma";
import { STATUS_LABELS, type ApplicationStatus } from "./types";
import { ENLACE, FILA_HOVER, TITULO } from "./estilos";
import { hace, TextoDecision } from "./components/Piezas";
import { ScoreBadge } from "./components/ScoreBadge";
import { sueldoDe } from "@/services/empleos/analisis";
import { baseSueldo, comparar, pagaEnChile } from "@/services/empleos/datos";
import { convieneInsistir, cuandoEs } from "./pipeline/fechas";

export const dynamic = "force-dynamic";

/** Hasta dónde llegó cada proceso, aunque después se haya cerrado. */
const ETAPAS: { nombre: string; desde: ApplicationStatus[] }[] = [
    { nombre: "Enviadas", desde: ["CV_SENT", "SCREENING", "TECH_TEST", "INTERVIEW", "OFFER", "ACCEPTED"] },
    { nombre: "Te respondieron", desde: ["SCREENING", "TECH_TEST", "INTERVIEW", "OFFER", "ACCEPTED"] },
    { nombre: "Llegaron a entrevista", desde: ["INTERVIEW", "OFFER", "ACCEPTED"] },
    { nombre: "Terminaron en oferta", desde: ["OFFER", "ACCEPTED"] },
];

export default async function JobsDashboardPage() {
    const { user: { id: userId } } = await requireAnyPermission(["jobs.vacancies.view", "jobs.applications.view"]);
    const [postulaciones, analisis, guardadas, base] = await Promise.all([
        prisma.jobApplication.findMany({
            where: { userId }, orderBy: { lastStatusAt: "desc" }, take: 300,
            select: { id: true, status: true, company: true, roleTitle: true, appliedAt: true, lastStatusAt: true, nextStep: true, nextStepAt: true, vacancy: { select: { title: true, company: true } }, events: { select: { toStatus: true } } },
        }),
        prisma.vacancyAnalysis.findMany({
            where: { userId, vacancy: { isActive: true, applications: { none: {} } } }, orderBy: [{ matchScore: "desc" }, { createdAt: "desc" }], take: 40,
            select: { matchScore: true, decision: true, vacancy: { select: { id: true, title: true, company: true, createdAt: true, country: true, location: true, salaryMin: true, salaryMax: true, salaryCurrency: true, salaryPeriod: true, salaryNet: true, salaryRange: true } } },
        }),
        prisma.jobVacancy.count({ where: { userId, isActive: true } }),
        baseSueldo(userId),
    ]);
    const ahora = Date.now(), vivas = postulaciones.filter((p) => !["ACCEPTED", "REJECTED", "CLOSED"].includes(p.status));
    const nombre = (p: (typeof postulaciones)[number]) => `${p.roleTitle || p.vacancy.title}, ${p.company || p.vacancy.company}`;
    const agenda = vivas.filter((p) => p.nextStepAt).sort((a, b) => a.nextStepAt!.getTime() - b.nextStepAt!.getTime());
    const calladas = vivas.filter((p) => !p.nextStepAt && convieneInsistir(p.status, p.lastStatusAt.toISOString(), ahora));
    // Una fila por oferta: queda su mejor análisis, que viene primero.
    const pagaMenos = (v: (typeof analisis)[number]["vacancy"]) => { const d = sueldoDe(v), c = comparar(d, pagaEnChile(v, d), base); return !!c?.cambio && c.cambio.pctMax < 0; };
    const mejores = [...new Map([...analisis].reverse().map((a) => [a.vacancy.id, a])).values()].reverse().filter((a) => a.decision !== "pasa" && !pagaMenos(a.vacancy)).slice(0, 5);
    const etapas = ETAPAS.map((e) => ({ ...e, n: postulaciones.filter((p) => e.desde.includes(p.status) || p.events.some((x) => e.desde.includes(x.toStatus))).length }));
    const enviadas = etapas[0]!.n, enProceso = vivas.filter((p) => p.status !== "PENDING" && p.status !== "CV_ADAPTED").length;
    const cifras = [
        { n: enProceso, t: "En proceso", d: agenda.length ? `${agenda.length} con fecha` : "ninguna con fecha" },
        { n: vivas.length - enProceso, t: "Por postular", d: "aún no enviadas" },
        { n: guardadas, t: "Ofertas guardadas", d: `${mejores.length} ${mejores.length === 1 ? "buena" : "buenas"} sin postular` },
        { n: enviadas ? `${Math.round((etapas[1]!.n / enviadas) * 100)} %` : "Sin datos", t: "Te responden", d: `de ${enviadas} enviadas` },
    ];
    return (
        <div className="space-y-12">
            <dl aria-label="Resumen de postulaciones" className="grid grid-cols-2 border-y border-[var(--linea)] md:grid-cols-4">
                {cifras.map((c, i) => (
                    <div key={c.t} className={`flex flex-col gap-1 border-[var(--linea)] py-4 ${i % 2 === 1 ? "border-l pl-4" : "pl-0.5 pr-4"} ${i >= 2 ? "border-t md:border-t-0" : ""} ${i === 2 ? "md:border-l md:pl-4" : ""}`}>
                        <dt className="order-2 text-sm text-[var(--mut)]">{c.t}</dt>
                        <dd className={`order-1 m-0 font-bold leading-tight tracking-[-0.03em] tabular-nums text-[var(--txt)] ${typeof c.n === "string" && !/\d/.test(c.n) ? "text-lg" : "text-[30px]"}`}>{c.n}</dd>
                        <dd className="order-3 m-0 text-xs text-[var(--mut)]">{c.d}</dd>
                    </div>
                ))}
            </dl>

            <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-[minmax(0,1.5fr)_minmax(260px,1fr)] lg:gap-14">
                <div className="space-y-12">
                    <section aria-labelledby="viene">
                        <h2 id="viene" className={`${TITULO} mb-2`}>Lo que viene</h2>
                        {agenda.length + calladas.length === 0 ? (
                            <p className="border-t border-[var(--linea)] py-4 text-[var(--mut)]">{vivas.length ? "Nada con fecha. Anota el próximo paso desde el detalle de cada postulación." : <>Todavía no hay procesos en marcha. <Link href="/admin/jobs/portales" className={`${ENLACE} underline`}>Buscar ofertas</Link></>}</p>
                        ) : (
                            <ul className="border-t border-[var(--linea)]">
                                {agenda.slice(0, 6).map((p) => { const c = cuandoEs(p.nextStepAt!.toISOString()); return <Fila key={p.id} href="/admin/jobs/pipeline" Icono={CalendarClock} titulo={p.nextStep || STATUS_LABELS[p.status]} detalle={nombre(p)} cuando={c.texto} alerta={c.pasada} />; })}
                                {calladas.slice(0, 4).map((p) => <Fila key={p.id} href="/admin/jobs/pipeline" Icono={MailQuestion} titulo="Escríbeles, llevan más de 10 días sin novedad" detalle={nombre(p)} cuando={hace(p.lastStatusAt, ahora)} />)}
                            </ul>
                        )}
                    </section>

                    <section aria-labelledby="buenas">
                        <h2 id="buenas" className={`${TITULO} mb-2`}>Las mejores que aún no postulas</h2>
                        {mejores.length === 0 ? <p className="border-t border-[var(--linea)] py-4 text-[var(--mut)]">Guarda ofertas en <Link href="/admin/jobs/portales" className={`${ENLACE} underline`}>Buscar</Link> y aquí quedan ordenadas por calce.</p> : (
                            <ul className="border-t border-[var(--linea)]">
                                {mejores.map((a) => (
                                    <li key={a.vacancy.id} className="border-b border-[var(--linea)]">
                                        <Link href={`/admin/jobs/analysis?vacancyId=${a.vacancy.id}`} className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 px-1 py-3 text-sm ${FILA_HOVER} focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--acento)]`}>
                                            <span className="min-w-0"><span className="block font-semibold text-[var(--txt)]">{a.vacancy.title}</span><span className="block text-[var(--mut)]">{a.vacancy.company}, guardada {hace(a.vacancy.createdAt, ahora)}</span><TextoDecision decision={a.decision} /></span>
                                            <ScoreBadge score={a.matchScore} />
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                </div>

                <section aria-labelledby="embudo">
                    <h2 id="embudo" className={`${TITULO} mb-3`}>Hasta dónde llegan</h2>
                    {enviadas === 0 ? <p className="border-t border-[var(--linea)] py-4 text-[var(--mut)]">Cuando envíes postulaciones, aquí se ve en qué fase se caen.</p> : (
                        <dl className="grid gap-4 border-t border-[var(--linea)] pt-4 text-sm">
                            {etapas.map((e) => (
                                <div key={e.nombre} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1.5">
                                    <dt className="text-[var(--txt)]">{e.nombre}</dt>
                                    <dd className="m-0 tabular-nums text-[var(--mut)]">{e.n}{e.n !== enviadas ? ` (${Math.round((e.n / enviadas) * 100)} %)` : ""}</dd>
                                    <dd aria-hidden="true" className="col-span-2 m-0 h-1.5 overflow-hidden rounded-full bg-[var(--linea-2)]"><span className="block h-full rounded-full bg-[var(--acento)]" style={{ width: `${(e.n / enviadas) * 100}%` }} /></dd>
                                </div>
                            ))}
                        </dl>
                    )}
                </section>
            </div>
        </div>
    );
}

function Fila({ href, Icono, titulo, detalle, cuando, alerta = false }: { href: string; Icono: typeof CalendarClock; titulo: string; detalle: string; cuando: string; alerta?: boolean }) {
    return (
        <li className="border-b border-[var(--linea)]">
            <Link href={href} className={`group grid grid-cols-[18px_minmax(0,1fr)_auto] items-center gap-x-4 px-1 py-3.5 text-sm ${FILA_HOVER} focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--acento)]`}>
                <Icono className={`size-[18px] ${alerta ? "text-amber-400" : "text-[var(--mut)]"}`} aria-hidden="true" />
                <span className="min-w-0"><span className="block font-semibold text-[var(--txt)]">{titulo}</span><span className="block text-[var(--mut)]">{detalle}</span><span className={`block ${alerta ? "text-amber-400" : "text-[var(--txt)]"}`}>{cuando}</span></span>
                <ArrowRight className="size-4 text-[var(--mut)] transition-colors duration-150 group-hover:text-[var(--acento)]" aria-hidden="true" />
            </Link>
        </li>
    );
}
