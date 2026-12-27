"use client";

import { useState, useTransition } from "react";
import { ChevronDown } from "lucide-react";
import { anotarCaida } from "@/app/admin/servidor/acciones";
import { BOTON, CAMPO, ETIQUETA, FOCO } from "@/app/admin/jobs/estilos";
import { LARGO_NOTA } from "@/lib/caidas";

export interface CaidaVista { id: string; titulo: string; vuelta: string; cuando: string; iso: string; causa?: string | null; prevencion?: string | null }

/** Una caída por fila. La abierta trae las dos preguntas; la cerrada, lo que se respondió. */
export function Caidas({ abiertas, revisadas }: { abiertas: CaidaVista[]; revisadas: CaidaVista[] }) {
    if (!abiertas.length && !revisadas.length) return <p className="vi-vacio border-t border-[var(--linea)]">Ninguna todavía.</p>;
    return (
        <ul className="border-t border-[var(--linea)]">
            {abiertas.map((c, i) => <Fila key={c.id} caida={c} abierta={i === 0}><Formulario id={c.id} /></Fila>)}
            {revisadas.map((c) => (
                <Fila key={c.id} caida={c}>
                    <dl className="grid max-w-[72ch] gap-4 text-sm">
                        {[["Por qué pasó", c.causa], ["Qué cambió", c.prevencion]].map(([t, v]) => <div key={t}><dt className="font-semibold text-[var(--txt)]">{t}</dt><dd className="m-0 mt-0.5 whitespace-pre-line text-[var(--mut)] [overflow-wrap:anywhere]">{v}</dd></div>)}
                    </dl>
                </Fila>
            ))}
        </ul>
    );
}

function Fila({ caida: c, abierta = false, children }: { caida: CaidaVista; abierta?: boolean; children: React.ReactNode }) {
    return (
        <li className="border-b border-[var(--linea)]">
            <details open={abierta || undefined} className="group">
                <summary className={`flex cursor-pointer list-none items-start gap-4 rounded py-4 text-sm [&::-webkit-details-marker]:hidden ${FOCO}`}>
                    <span className="min-w-0 flex-1"><b className="block font-semibold text-[var(--txt)]">{c.titulo}</b><span className="mt-0.5 block text-[var(--mut)]">{c.vuelta}</span></span>
                    <time dateTime={c.iso} className="text-right text-[var(--mut)]">{c.cuando}</time>
                    <ChevronDown className="mt-0.5 size-4 flex-none text-[var(--mut)] transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
                </summary>
                <div className="pb-6">{children}</div>
            </details>
        </li>
    );
}

function Formulario({ id }: { id: string }) {
    const [error, setError] = useState(""), [espera, empezar] = useTransition();
    const enviar = (d: FormData) => empezar(async () => {
        setError("");
        const r = await anotarCaida(id, String(d.get("causa") ?? ""), String(d.get("prevencion") ?? "")).catch(() => ({ error: "No se pudo guardar. Lo que escribiste sigue aquí: inténtalo de nuevo." }));
        if ("error" in r) setError(r.error);
    });
    return (
        // onSubmit y no action: con action, React vacía los campos aunque falte algo.
        <form className="grid max-w-[72ch] gap-4" onSubmit={(e) => { e.preventDefault(); enviar(new FormData(e.currentTarget)); }}>
            {[["causa", "Por qué pasó"], ["prevencion", "Qué cambiaste para que no se repita"]].map(([n, t]) => (
                <div key={n}><label htmlFor={`${n}-${id}`} className={ETIQUETA}>{t}</label><textarea id={`${n}-${id}`} name={n} rows={3} required maxLength={LARGO_NOTA} className={CAMPO} aria-describedby={error ? `error-${id}` : undefined} /></div>
            ))}
            <div className="flex flex-wrap items-center gap-4"><button type="submit" className={BOTON} disabled={espera}>{espera ? "Guardando" : "Cerrar el caso"}</button><p id={`error-${id}`} role="alert" className="m-0 text-sm text-red-400">{error}</p></div>
        </form>
    );
}
