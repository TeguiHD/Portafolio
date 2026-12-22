"use client";

import Link from "next/link";
import { useState } from "react";
import { Maqueta } from "@/modules/barrio/Maqueta";
import { Letrero } from "@/modules/letrero/Letrero";
import type { Titular } from "@/modules/landing/viva/BlogTambor";
import "./noticias.css";

/** El kiosko: cada diario colgado es un titular. Señalar uno levanta el otro, en los dos sentidos. */
export function Kiosko({ titulares }: { titulares: Titular[] }) {
    const [diario, setDiario] = useState<number | null>(null), [senalada, setSenalada] = useState<string | null>(null);
    const alSobre = (id: string | null) => { const n = id?.startsWith("diario:") ? Number(id.slice(7)) : -1; setDiario(n >= 0 && n < titulares.length ? n : null); };
    return (
        <section id="blog" className="par" data-parada="" aria-labelledby="no-titulo">
            <div className="ancho par-rejilla">
                <div className="par-texto">
                    <Letrero id="no-titulo" lineas={["Las noticias", "de hoy"]} tope={104} apertura={0.3} className="par-titulo" />
                    <p>Inteligencia artificial, seguridad, desarrollo y Chile. El blog junta los titulares de medios y fuentes oficiales, y se renueva solo.</p>
                    {titulares.length ? (
                        <ol className="no-lista">
                            {titulares.map((t, i) => (
                                <li key={t.titulo} data-senalado={diario === i || undefined} onPointerEnter={() => setSenalada(`diario:${i}`)} onPointerLeave={() => setSenalada(null)}>
                                    <a href={t.url ?? "/blog"} target={t.url ? "_blank" : undefined} rel={t.url ? "noopener noreferrer" : undefined} lang={t.ingles ? "en" : undefined}>{t.titulo}</a>
                                    <small>{t.fuente}, {t.hace}</small>
                                </li>
                            ))}
                        </ol>
                    ) : <p className="no-vacia">Los titulares no cargaron. En el blog se reintenta cada pocos minutos.</p>}
                    <p className="par-acciones"><Link className="boton lleno" href="/blog">Leer el blog</Link></p>
                </div>
                <Maqueta nombre="kiosko" className="par-maqueta" senalada={senalada} onSobre={alSobre} onPieza={alSobre} />
            </div>
        </section>
    );
}
