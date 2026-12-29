"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import "./registro.css";

const oye = (avisa: () => void) => { addEventListener("hashchange", avisa); return () => removeEventListener("hashchange", avisa); };

/**
 * Una fila de un registro (fallas, decisiones, cómo se hizo): se lee cerrada y al tocarla cuenta el resto. El título es botón y
 * encabezado a la vez, para que un lector de pantalla salte de una a otra. Lo cerrado va en el HTML, sale con Ctrl+F donde el
 * navegador lo permite, y sin JavaScript se ve entero. Con #id en la dirección, esa fila parte abierta.
 */
export function Fila({ id, titulo, lado, bajada, nivel = 2, children }: { id: string; titulo: string; /** A la izquierda: la fecha y cuánto duró. */ lado?: ReactNode; /** Lo que se lee sin abrir. */ bajada?: ReactNode; nivel?: 2 | 3; children: ReactNode }) {
    const ancla = useSyncExternalStore(oye, () => location.hash === `#${id}`, () => false), [tocada, toca] = useState<boolean | null>(null), abierta = tocada ?? ancla;
    const cuerpo = useRef<HTMLDivElement>(null), Titulo = nivel === 2 ? "h2" : "h3";
    // React convierte hidden="until-found" en un hidden común: se pone a mano.
    useEffect(() => { if (abierta) cuerpo.current!.removeAttribute("hidden"); else cuerpo.current!.setAttribute("hidden", "until-found"); }, [abierta]);
    useEffect(() => { const c = cuerpo.current!, si = () => toca(true); c.addEventListener("beforematch", si); return () => c.removeEventListener("beforematch", si); }, []);
    return (
        <article id={id} className="fl" aria-labelledby={`${id}-t`} data-lado={lado ? "" : undefined}>
            <div className="fl-cabeza">
                {lado ? <p className="fl-lado">{lado}</p> : null}
                <div>
                    <Titulo id={`${id}-t`}><button type="button" aria-expanded={abierta} aria-controls={`${id}-d`} onClick={() => toca(!abierta)}>{titulo}</button></Titulo>
                    {bajada}
                </div>
            </div>
            <div ref={cuerpo} id={`${id}-d`} className="fl-cuerpo" data-cerrado={abierta ? undefined : ""}><div>{children}</div></div>
        </article>
    );
}
