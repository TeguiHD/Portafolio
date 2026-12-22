"use client";

import { useDeferredValue, useMemo } from "react";
import { ArrowRight, CircleAlert, Pencil } from "lucide-react";
import { revisarCv, type CvARevisar, type SeccionCv } from "@/lib/empleos/revision-cv";
import { BOTON_SEC } from "@/modules/cv/components/estilos";

const NOMBRE: Record<SeccionCv, string> = { personal: "Datos personales", experience: "Experiencia", education: "Educación", skills: "Habilidades", projects: "Proyectos", languages: "Idiomas" };

/** Lo que conviene arreglar en el CV, con el camino directo a la parte que hay que editar. */
export function RevisionCv({ cv, ir }: { cv: CvARevisar; ir: (seccion: SeccionCv) => void }) {
    const quieto = useDeferredValue(cv), lista = useMemo(() => revisarCv(quieto), [quieto]);
    const graves = lista.filter((x) => x.grave).length;
    return (
        <section aria-labelledby="revision-cv" className="space-y-4">
            <div>
                <h2 id="revision-cv" className="text-xl font-semibold text-[var(--txt)]">Revisión</h2>
                <p className="mt-1 max-w-[68ch] text-sm text-[var(--mut)]">
                    {lista.length === 0 ? "No hay nada pendiente. Para afinarlo más, compáralo con una oferta real en la pestaña Ofertas."
                        : `${lista.length} ${lista.length === 1 ? "cosa" : "cosas"} por mejorar${graves ? `, ${graves} ${graves === 1 ? "importante" : "importantes"}` : ""}. Se revisa aquí mismo, mientras editas.`}
                </p>
            </div>
            {lista.length > 0 && (
                <ul className="border-t border-[var(--linea)]">
                    {lista.map((x) => (
                        <li key={x.id} className="grid grid-cols-[20px_minmax(0,1fr)] gap-x-3 gap-y-3 border-b border-[var(--linea)] py-4 sm:grid-cols-[20px_minmax(0,1fr)_auto] sm:items-start">
                            {x.grave ? <CircleAlert className="mt-0.5 size-4 text-amber-400" aria-label="Importante" /> : <Pencil className="mt-0.5 size-4 text-[var(--mut)]" aria-hidden="true" />}
                            <div className="max-w-[70ch] text-sm">
                                <p className="m-0 font-semibold text-[var(--txt)]">{x.que}<span className="font-normal text-[var(--mut)]"> en {x.donde}</span></p>
                                {x.cita && <p className="m-0 mt-1 text-[var(--mut)] italic">{x.cita}</p>}
                                <p className="m-0 mt-1 text-[var(--txt)]">{x.como}</p>
                            </div>
                            <button type="button" onClick={() => ir(x.seccion)} className={`${BOTON_SEC} col-start-2 justify-self-start sm:col-start-3`}>{NOMBRE[x.seccion]}<ArrowRight className="size-4" aria-hidden="true" /></button>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}
