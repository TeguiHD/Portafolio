import { Suspense } from "react";
import Link from "next/link";
import { requirePagePermission } from "@/lib/page-security";
import { prisma } from "@/lib/prisma";
import { claveEmpresa } from "@/lib/empleos/portales";
import { sueldoDe } from "@/services/empleos/analisis";
import { ofertasDeEmpresa } from "@/services/empleos/buscar";
import { baseSueldo, comparar, pagaEnChile, type SueldoComparado } from "@/services/empleos/datos";
import { CHIP, ENLACE, TITULO } from "../estilos";
import { Encabezado, Liquido } from "../components/Piezas";
import { STATUS_LABELS, type ApplicationStatus } from "../types";
import { Guardar } from "../portales/Guardar";
import { Notas, Seguir } from "./Empresa";

export const dynamic = "force-dynamic";
const PAIS = new Intl.DisplayNames("es-CL", { type: "region" });

interface Fila { key: string; nombre: string; pais: string | null; web: string | null; portal: string | null; sigue: boolean; nota: string; puntos: number | null; ofertas: { id: string; titulo: string }[]; fases: ApplicationStatus[]; mejor: SueldoComparado | null }

export default async function EmpresasPage() {
    const s = await requirePagePermission("jobs.vacancies.view"), userId = s.user.id;
    const [vacantes, notas, base] = await Promise.all([
        prisma.jobVacancy.findMany({ where: { userId }, include: { applications: { select: { status: true } } }, orderBy: { updatedAt: "desc" }, take: 300 }),
        prisma.jobCompany.findMany({ where: { userId } }), baseSueldo(userId),
    ]);
    const filas = new Map<string, Fila>(notas.map((n) => [n.key, { key: n.key, nombre: n.name, pais: n.country, web: n.website, portal: null, sigue: n.following, nota: n.notes ?? "", puntos: n.rating, ofertas: [], fases: [], mejor: null }]));
    for (const v of vacantes) {
        const key = claveEmpresa(v.company), extra = v.metadata as { empresaPortal?: string; empresaWeb?: string } | null;
        const f = filas.get(key) ?? { key, nombre: v.company, pais: null, web: null, portal: null, sigue: false, nota: "", puntos: null, ofertas: [], fases: [], mejor: null };
        filas.set(key, f);
        f.pais ??= v.country ?? (/\bchile\b/i.test(v.location ?? "") ? "CL" : null);
        f.web ??= extra?.empresaWeb ?? null; f.portal ??= extra?.empresaPortal ?? null;
        if (v.isActive) f.ofertas.push({ id: v.id, titulo: v.title });
        f.fases.push(...v.applications.map((a) => a.status));
        const dicho = sueldoDe(v), c = comparar(dicho, pagaEnChile(v, dicho), base);
        if (c && (!f.mejor || c.liquido.max > f.mejor.liquido.max)) f.mejor = c;
    }
    const lista = [...filas.values()].sort((a, b) => Number(b.sigue) - Number(a.sigue) || b.fases.length - a.fases.length || b.ofertas.length - a.ofertas.length || a.nombre.localeCompare(b.nombre, "es"));
    const grupos: [string, Fila[]][] = [["Nacionales", lista.filter((f) => f.pais === "CL")], ["Internacionales", lista.filter((f) => f.pais && f.pais !== "CL")], ["Sin país claro", lista.filter((f) => !f.pais)]];
    return (
        <div className="space-y-10">
            <Encabezado titulo="Empresas">Se arma sola con las ofertas que guardas. Sigue a las que te interesan para ver aquí qué más tienen abierto.</Encabezado>
            {lista.length === 0 && <p className="border-t border-[var(--linea)] py-6 text-[var(--mut)]">Todavía no hay empresas. <Link href="/admin/jobs/portales" className={`${ENLACE} underline`}>Buscar ofertas</Link></p>}
            {grupos.map(([nombre, suyas]) => suyas.length > 0 && (
                <section key={nombre} aria-label={nombre}>
                    <h3 className={`${TITULO} mb-2`}>{nombre} <span className="font-mono text-xs font-medium">{suyas.length}</span></h3>
                    <ul className="border-t border-[var(--linea)]">
                        {suyas.map((f) => (
                            <li key={f.key} className="grid gap-x-8 gap-y-3 border-b border-[var(--linea)] py-5 md:grid-cols-[minmax(0,1fr)_auto]">
                                <div className="flex min-w-0 flex-col gap-2">
                                    <h4 className="m-0 text-base font-semibold text-[var(--txt)]">{f.nombre}</h4>
                                    {(f.fases.length > 0 || !!f.puntos || (!!f.pais && f.pais !== "CL")) && <ul className="flex flex-wrap gap-x-4 gap-y-1 pt-1">
                                        {f.pais && f.pais !== "CL" && <li className={CHIP}>{PAIS.of(f.pais) ?? f.pais}</li>}
                                        {f.puntos && <li className={CHIP}>Tu nota: {f.puntos} de 5</li>}
                                        {[...new Set(f.fases)].map((x) => <li key={x} className={CHIP}>{STATUS_LABELS[x]}</li>)}
                                    </ul>}
                                    {f.mejor && <p className="m-0 text-sm text-[var(--mut)]">Lo mejor que ha ofrecido: <Liquido c={f.mejor} /></p>}
                                    {f.ofertas.length > 0 && <ul className="text-sm">{f.ofertas.slice(0, 4).map((o) => <li key={o.id}><Link href={`/admin/jobs/analysis?vacancyId=${o.id}`} className={`${ENLACE} py-1.5 max-sm:py-2.5`}>{o.titulo}</Link></li>)}</ul>}
                                    {f.nota && <p className="m-0 max-w-[70ch] text-sm whitespace-pre-line text-[var(--txt)]">{f.nota}</p>}
                                    <Notas key={`${f.nota}|${f.puntos}`} nombre={f.nombre} nota={f.nota} puntos={f.puntos} />
                                    {f.sigue && f.portal && <Suspense fallback={<p className="m-0 text-sm text-[var(--mut)]">Mirando qué más tiene abierto…</p>}><Abiertas portal={f.portal} mias={vacantes} /></Suspense>}
                                </div>
                                <div className="flex flex-wrap items-start gap-2">{f.web && <a href={f.web} target="_blank" rel="noopener noreferrer" className={`${ENLACE} min-h-11 text-sm sm:min-h-10`}>Sitio web<span className="sr-only"> de {f.nombre} (otra pestaña)</span></a>}<Seguir nombre={f.nombre} sigue={f.sigue} /></div>
                            </li>
                        ))}
                    </ul>
                </section>
            ))}
        </div>
    );
}

async function Abiertas({ portal, mias }: { portal: string; mias: { id: string; source: string; sourceExternalId: string | null }[] }) {
    const abiertas = await ofertasDeEmpresa(portal).catch(() => null);
    if (!abiertas) return <p className="m-0 text-sm text-[var(--mut)]">Get on Board no respondió. Prueba más tarde.</p>;
    const nuevas = abiertas.filter((o) => !mias.some((v) => v.source === o.portal && v.sourceExternalId === o.externo));
    if (!nuevas.length) return <p className="m-0 text-sm text-[var(--mut)]">No tiene más ofertas abiertas en Get on Board.</p>;
    return (
        <details className="text-sm"><summary className="min-h-9 cursor-pointer text-[var(--txt)]">{nuevas.length === 1 ? "Tiene otra oferta abierta" : `Tiene otras ${nuevas.length} ofertas abiertas`}</summary>
            <ul className="mt-2 border-t border-[var(--linea)]">{nuevas.slice(0, 15).map((o) => (
                <li key={o.externo} className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--linea)] py-2"><a href={o.enlace} target="_blank" rel="noopener noreferrer" className={ENLACE}>{o.titulo}<span className="sr-only"> (otra pestaña)</span></a><Guardar portal={o.portal} externo={o.externo} busqueda="" empresa={portal} guardada={null} titulo={o.titulo} /></li>
            ))}</ul>
        </details>
    );
}
