"use client";

import type { RegexMatchDetail } from "@/lib/regex-run";

interface MatchInfoPanelProps {
    /** Coincidencias con sus grupos, ya calculadas en el worker (aquí no se ejecuta ninguna regex). */
    details: RegexMatchDetail[];
    groupNames: (string | null)[];
    /** Total de coincidencias (puede ser mayor que `details`). */
    total: number;
    /** Hay más coincidencias de las que se contaron. */
    truncated: boolean;
    /** Todavía no hay patrón o texto. */
    empty: boolean;
    /** Si la regex falló, qué decir en vez de «No hay coincidencias». */
    blockedMessage?: string | null;
}

function Valor({ value }: { value: string | null }) {
    if (value === null) return <em className="md-tenue">no participó</em>;
    if (value === "") return <em className="md-tenue">vacío</em>;
    return <samp>{value}</samp>;
}

/** Cada coincidencia con su posición y sus grupos. «Copiar lista» está en la cabecera del lado (la página tiene los textos). */
export function MatchInfoPanel({ details, groupNames, total, truncated, empty, blockedMessage }: MatchInfoPanelProps) {
    const totalText = `${total.toLocaleString("es-CL")}${truncated ? "+" : ""}`;

    return (
        <section aria-labelledby="regex-grupos" className="md-seccion">
            <h3 id="regex-grupos">Coincidencias y grupos</h3>
            {empty ? (
                <p className="cl-nota">Escribe una regex y un texto para ver cada coincidencia con sus grupos.</p>
            ) : blockedMessage ? (
                <p className="cl-nota">{blockedMessage}</p>
            ) : total === 0 ? (
                <p className="cl-nota">No hay coincidencias.</p>
            ) : (
                <>
                    <ol aria-label="Coincidencias" className="md-hallazgos md-tope">
                        {details.map((match, i) => (
                            <li key={`${i}-${match.index}`}>
                                <p><strong>Coincidencia {i + 1}</strong> <span className="md-tenue">posición {match.index}–{match.end}</span></p>
                                <p>{match.text === "" ? <em className="md-tenue">coincidencia vacía</em> : <samp>{match.text}</samp>}</p>
                                {match.groups.length > 0 ? (
                                    <dl className="md-grupos">
                                        {match.groups.map((value, gi) => (
                                            <div key={gi}>
                                                <dt>Grupo {gi + 1}{groupNames[gi] ? ` «${groupNames[gi]}»` : ""}</dt>
                                                <dd><Valor value={value} /></dd>
                                            </div>
                                        ))}
                                    </dl>
                                ) : null}
                                {match.hiddenGroups > 0 ? <p className="md-tenue">Y {match.hiddenGroups} grupos más.</p> : null}
                            </li>
                        ))}
                    </ol>
                    {total > details.length ? (
                        <p className="cl-nota">Se detallan las primeras {details.length.toLocaleString("es-CL")} de {totalText} coincidencias.</p>
                    ) : null}
                </>
            )}
        </section>
    );
}
