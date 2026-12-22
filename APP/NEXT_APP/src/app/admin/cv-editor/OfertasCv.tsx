"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ofertasParaCv, type OfertaParaCv } from "@/app/admin/jobs/acciones";
import { TextoDecision } from "@/app/admin/jobs/components/Piezas";
import { ScoreBadge } from "@/app/admin/jobs/components/ScoreBadge";
import { BOTON_SEC, ENLACE } from "@/modules/cv/components/estilos";

/** Las ofertas guardadas, medidas con esta versión del CV. De aquí se pasa a adaptarlo a una. */
export function OfertasCv({ cvId, sinGuardar }: { cvId: string | null; sinGuardar: boolean }) {
    const [estado, setEstado] = useState<{ de: string; ofertas?: OfertaParaCv[]; error?: string } | null>(null);
    useEffect(() => {
        if (!cvId) return;
        let vigente = true;
        ofertasParaCv(cvId).catch(() => ({ error: "No hubo respuesta. Revisa tu conexión." })).then((r) => { if (vigente) setEstado({ de: cvId, ...r }); });
        return () => { vigente = false; };
    }, [cvId, sinGuardar]);
    const listo = estado?.de === cvId ? estado : null;
    return (
        <section aria-labelledby="ofertas-cv" aria-busy={!!cvId && !listo} className="space-y-4">
            <div>
                <h2 id="ofertas-cv" className="text-xl font-semibold text-[var(--txt)]">Ofertas para este CV</h2>
                <p className="mt-1 max-w-[68ch] text-sm text-[var(--mut)]">Tus ofertas guardadas según lo que calzan con esta versión. Abre una para adaptar el CV: tú eliges qué cambios entran y se crea una copia, el original no se toca.{sinGuardar ? " Los cambios sin guardar todavía no cuentan." : ""}</p>
            </div>
            {!cvId ? <p className="border-t border-[var(--linea)] py-4 text-[var(--mut)]">Guarda esta versión para compararla.</p>
                : !listo ? <p role="status" className="border-t border-[var(--linea)] py-4 text-[var(--mut)]">Comparando con tus ofertas…</p>
                : listo.error ? <p role="alert" className="border-t border-[var(--linea)] py-4 text-red-400">{listo.error}</p>
                : !listo.ofertas?.length ? <p className="border-t border-[var(--linea)] py-4 text-[var(--mut)]">Aún no guardas ofertas. <Link href="/admin/jobs/portales" className={`${ENLACE} underline`}>Buscar ofertas</Link></p>
                : (
                    <ul className="border-t border-[var(--linea)]">
                        {listo.ofertas.map((x) => (
                            <li key={x.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-3 border-b border-[var(--linea)] py-4 text-sm sm:grid-cols-[minmax(0,1fr)_auto_auto]">
                                <div className="min-w-0"><p className="m-0 font-semibold text-[var(--txt)]">{x.titulo}</p><p className="m-0 text-[var(--mut)]">{x.empresa}</p><p className="m-0 mt-0.5"><TextoDecision decision={x.decision} />{x.faltan.length > 0 && <span className="text-[var(--mut)]">. Falta {x.faltan.join(", ")}</span>}</p></div>
                                <ScoreBadge score={x.puntaje} />
                                <Link href={`/admin/jobs/analysis?vacancyId=${x.id}&cv=${cvId}`} className={`${BOTON_SEC} col-span-2 justify-self-start sm:col-span-1`}>Adaptar<span className="sr-only"> el CV a {x.titulo}</span><ArrowRight className="size-4" aria-hidden="true" /></Link>
                            </li>
                        ))}
                    </ul>
                )}
        </section>
    );
}
