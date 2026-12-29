"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Vista } from "@/modules/landing/viva/Vista";

const DIA = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short", timeZone: "UTC" });
const fecha = (dia: string) => DIA.format(new Date(`${dia}T12:00:00Z`)).replace(".", "");

/** Los títulos a la izquierda; al lado, la figura y el resultado del que se señala con el puntero o el teclado. */
export function EstudiosLista({ estudios, figuras, acciones, rss }: { estudios: { ruta: string; titulo: string; resumen: string; fecha: string }[]; figuras: ReactNode[]; acciones: ReactNode; rss: string }) {
    const [cual, setCual] = useState(0), router = useRouter();
    return (
        <section id="blog" className="be" data-al-cargar="" aria-labelledby="be-titulo">
            <Vista className="ancho">
                <div className="be-cab"><h1 id="be-titulo"><span className="linea-r"><span>Blog</span></span></h1><div className="bg-acc">{acciones}</div></div>
                <div className="be-cuerpo">
                    <ol className="be-lista">
                        {estudios.map((e, i) => (
                            <li key={e.ruta} data-ve={i === cual || undefined}>
                                <Link href={e.ruta} prefetch={false} onPointerEnter={(ev) => { if (ev.pointerType === "mouse") setCual(i); }} onFocus={() => setCual(i)}>
                                    <h2>{e.titulo}</h2>
                                    <time dateTime={e.fecha}>{fecha(e.fecha)}</time>
                                    <p>{e.resumen}</p>
                                </Link>
                            </li>
                        ))}
                    </ol>
                    {/* Repite la fila señalada: el lector de pantalla y el teclado ya la tienen en la lista. Tocarla con el mouse abre lo mismo. */}
                    <div className="be-lado" aria-hidden="true" onClick={() => router.push(estudios[cual]!.ruta)}>
                        {estudios.map((e, i) => (
                            <div key={e.ruta} className="be-figura" data-ve={i === cual || undefined}><div>{figuras[i]}</div><p>{e.resumen}</p></div>
                        ))}
                    </div>
                </div>
                <p className="be-mas"><Link className="enlace-ir" href="/investigacion">Todos los estudios</Link><a className="enlace-ir" href={rss}>Seguir por RSS</a></p>
            </Vista>
        </section>
    );
}
