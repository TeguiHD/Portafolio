"use client";

import { ArrowRight, CalendarClock, ExternalLink, Eye, Trash2 } from "lucide-react";
import { ScoreBadge } from "../../components/ScoreBadge";
import { SourceBadge } from "../../components/SourceBadge";
import { hace } from "../../components/Piezas";
import { FASES, STATUS_LABELS, STATUS_TERMINAL } from "../../types";
import type { ApplicationItem, ApplicationStatus } from "../../types";
import { BOTON_ICONO, BOTON_SEC, CAMPO, CHIP } from "../../estilos";
import { pesos } from "@/lib/chile/indicadores";
import { crecimiento, cuandoEs } from "../fechas";

/** Una postulación como fila: en qué fase va, qué viene y cuánta gente compite. */
export function ApplicationCard({ application, onMove, onDelete, onOpenDetail, pending }: {
    application: ApplicationItem;
    onMove: (app: ApplicationItem, a: ApplicationStatus) => void;
    onDelete: (app: ApplicationItem) => void;
    onOpenDetail: (app: ApplicationItem) => void;
    pending?: boolean;
}) {
    const { status, vacancy } = application;
    const paso = FASES.indexOf(status), fuera = paso < 0, siguiente = !fuera && paso < FASES.length - 1 ? FASES[paso + 1] : null;
    const titulo = application.roleTitle || vacancy.title, crece = crecimiento(vacancy.applicants);
    const cita = application.nextStepAt ? cuandoEs(application.nextStepAt) : null;

    return (
        <li aria-busy={pending || undefined} className={`grid gap-x-8 gap-y-4 border-b border-[var(--linea)] px-0.5 py-5 transition-opacity duration-150 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_13rem] ${pending ? "pointer-events-none opacity-50" : ""}`}>
            <div className="flex min-w-0 flex-col gap-1.5">
                <h4 className="m-0 text-base font-semibold leading-snug text-[var(--txt)]">{titulo}</h4>
                <p className="m-0 text-sm text-[var(--mut)]">{application.company || vacancy.company}</p>
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <SourceBadge source={vacancy.source} />
                    {application.analysis && <ScoreBadge score={application.analysis.matchScore} size="xs" />}
                    {application.offerNet && <span className={CHIP}>Te ofrecen {pesos(application.offerNet)}</span>}
                </div>
            </div>

            <div className="flex min-w-0 flex-col gap-2 text-sm">
                <p className="m-0 flex flex-wrap items-baseline gap-x-2">
                    <b className={`font-semibold ${status === "ACCEPTED" || status === "OFFER" ? "text-emerald-400" : status === "REJECTED" ? "text-red-400" : "text-[var(--txt)]"}`}>{STATUS_LABELS[status]}</b>
                    <time dateTime={application.lastStatusAt} className="text-[var(--mut)]">{hace(application.lastStatusAt)}</time>
                </p>
                <div aria-hidden="true" className="flex gap-1">
                    {FASES.map((f, i) => <span key={f} className={`h-1.5 flex-1 rounded-full ${!fuera && i <= paso ? "bg-[var(--acento)]" : "bg-[var(--linea-2)]"}`} />)}
                </div>
                {!fuera && <p className="sr-only">Fase {paso + 1} de {FASES.length}</p>}
                {(application.nextStep || cita) && (
                    <p className={`m-0 flex items-start gap-1.5 ${cita?.pasada ? "text-amber-400" : "text-[var(--txt)]"}`}>
                        <CalendarClock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                        <span>{application.nextStep || "Tienes algo agendado"}{cita && <>, <time dateTime={application.nextStepAt!}>{cita.texto}</time></>}</span>
                    </p>
                )}
                {vacancy.applicantsCount !== null && <p className="m-0 text-[var(--mut)]">{vacancy.applicantsCount.toLocaleString("es-CL")} postulantes{crece ? `, ${crece}` : ""}</p>}
            </div>

            <div className="flex flex-wrap items-start gap-2 md:flex-col md:items-stretch">
                {siguiente && (
                    <button type="button" onClick={() => onMove(application, siguiente)} disabled={pending} className={`${BOTON_SEC} flex-1 md:flex-none`}>
                        <ArrowRight className="size-4" aria-hidden="true" />{STATUS_LABELS[siguiente]}<span className="sr-only">: pasar {titulo} a esta fase</span>
                    </button>
                )}
                <select value={status} disabled={pending} onChange={(e) => onMove(application, e.target.value as ApplicationStatus)} aria-label={`Fase de ${titulo}`} className={`${CAMPO} flex-1 md:flex-none`}>
                    {[...FASES, "REJECTED" as const, "CLOSED" as const].map((f) => <option key={f} value={f}>{STATUS_LABELS[f]}</option>)}
                </select>
                <div className="flex w-full gap-2">
                    <button type="button" onClick={() => onOpenDetail(application)} className={`${BOTON_SEC} flex-1`}><Eye className="size-4" aria-hidden="true" />Detalle<span className="sr-only">: {titulo}</span></button>
                    {vacancy.sourceUrl && <a href={vacancy.sourceUrl} target="_blank" rel="noopener noreferrer" aria-label={`Ver la oferta original de ${titulo} (otra pestaña)`} className={BOTON_ICONO}><ExternalLink className="size-4" aria-hidden="true" /></a>}
                    {STATUS_TERMINAL.has(status) && <button type="button" onClick={() => onDelete(application)} disabled={pending} aria-label={`Eliminar ${titulo}`} className={BOTON_ICONO}><Trash2 className="size-4" aria-hidden="true" /></button>}
                </div>
            </div>
        </li>
    );
}
