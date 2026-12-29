"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { sinCortes } from "@/lib/sin-cortes";
import type { Minuto } from "../tipos";
import type { DatosFicha } from "./fichas";
import { cuando, hace, mayuscula } from "./filas";
import { Glifo } from "./Glifo";

/** Lo que se tocó: qué es, dónde, de cuándo es el dato y quién lo informa. En la lista va bajo su línea, que ya lleva el título. */
export function Ficha({ f, ahora, alCerrar, children }: { f: DatosFicha; ahora: Minuto; /** Sin él va dentro de la lista, y la cierra su línea. */ alCerrar?: () => void; /** Lo que se puede hacer con ese lugar. */ children?: ReactNode }) {
    const caja = useRef<HTMLDivElement>(null), suelta = alCerrar !== undefined;
    // Si se tocó en el mapa con la lista más abajo, quedaría fuera de la vista.
    useEffect(() => { if (suelta) caja.current?.scrollIntoView({ block: "nearest", behavior: "instant" }); }, [f.id, suelta]);
    const hora = f.cuando ?? (f.t === null ? "la fuente no da la hora" : `${cuando(f.t, ahora)}, ${hace(f.t, ahora)}`);
    return (
        <div className="mp-ficha" ref={caja} data-suelta={suelta || undefined}>
            {alCerrar && <><h2><Glifo de={f.glifo} nivel={f.nivel} />{sinCortes(f.titulo)}</h2>
                <button type="button" className="mp-cierra" onClick={alCerrar} aria-label="Cerrar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button></>}
            {f.nota && <p>{sinCortes(f.nota)}</p>}
            <dl>
                {f.donde && (suelta || f.glifo !== "luz") && <div><dt>Dónde</dt><dd>{sinCortes(mayuscula(f.donde))}</dd></div>}
                <div><dt>Cuándo</dt><dd>{sinCortes(mayuscula(hora))}</dd></div>
                <div><dt>Fuente</dt><dd>{f.enlace ? <a href={f.enlace} target="_blank" rel="noopener noreferrer">{f.quien}</a> : f.quien}{f.leido !== null && `. Leída ${hace(f.leido, ahora).replace("ahora", "recién")}`}</dd></div>
            </dl>
            {children && <p className="mp-pasos">{children}</p>}
        </div>
    );
}
