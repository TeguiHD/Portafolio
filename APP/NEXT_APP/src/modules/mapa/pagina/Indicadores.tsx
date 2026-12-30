"use client";

import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { sinCortes } from "@/lib/sin-cortes";
import { Cambio, type Flecha } from "./Cambio";
import { BAJANDO } from "./filas";
import { Glifo } from "./Glifo";
import type { Glifo as Cual } from "./glifos";

export interface Linea { id: string; n: string; cifra: string | null; corta: string; /** Mientras no hay cifra, qué se dice. */ sin: string; flecha?: Flecha }

/** La unidad no se separa de su cifra; una palabra sí baja de renglón si no cabe. «24°, hace 4 h» no lleva espacio. */
const une = (corta: string) => (!corta || corta.startsWith(",") ? "" : /^(km|mm|µ)/.test(corta) ? "\u00a0" : " ");
/** Una cifra que cambia sola se nota una vez. Si cambió porque se eligió otro lugar u otra hora, no: eso ya se sabe. */
function Cifra({ v, de }: { v: string; de: string }) {
    const [antes, setAntes] = useState({ v, de }), [veces, setVeces] = useState(0);
    if (antes.v !== v || antes.de !== de) { setAntes({ v, de }); if (antes.de === de) setVeces(veces + 1); }
    return <b key={veces} data-nueva={veces ? "" : undefined}>{v}</b>;
}

/**
 * Lo que se mide, una línea por cosa: su dibujo en el mapa, la cifra y cuánto cambió. La que se toca se abre ahí mismo y el mapa muestra solo eso;
 * tocarla de nuevo la cierra. Al cambiar de una a otra, la que se tocó no se mueve de donde estaba el dedo.
 */
export function Indicadores({ titulo, lineas, ver, de, alElegir, children }: { titulo: string; lineas: readonly Linea[]; /** La abierta; con otra cosa, ninguna. */ ver: string; /** De qué lugar y hora son las cifras. */ de: string; alElegir: (id: string | null) => void; /** Lo que se sabe de la abierta. */ children: ReactNode }) {
    const id = useId(), caja = useRef<HTMLUListElement>(null), tocada = useRef<{ e: HTMLElement; y: number } | null>(null);
    useLayoutEffect(() => {
        const t = tocada.current;
        tocada.current = null;
        if (t) { const y = t.e.getBoundingClientRect().top - t.y; if (Math.abs(y) > 1) scrollBy({ top: y, behavior: "instant" }); }
    }, [ver]);
    return (
        <ul className="mp-lineas" ref={caja} aria-label={titulo}>
            {lineas.map((c) => {
                const abierta = ver === c.id, espera = c.cifra === null && c.sin === BAJANDO;
                return (
                    <li key={c.id} data-de={c.id} data-abierta={abierta || undefined}>
                        <h2><button type="button" aria-expanded={abierta} aria-controls={abierta ? `${id}${c.id}` : undefined} onClick={(e) => { tocada.current = { e: e.currentTarget, y: e.currentTarget.getBoundingClientRect().top }; alElegir(abierta ? null : c.id); }}>
                            <Glifo de={c.id as Cual} />
                            <span className="mp-nombre">{c.n}</span>
                            <span className={espera ? "mp-cifra mp-baja" : "mp-cifra"}>{c.cifra === null ? (espera ? BAJANDO : "Sin datos") : <><Cifra v={c.cifra} de={de} />{une(c.corta)}{sinCortes(c.corta)}</>}</span>
                            {c.flecha ? <Cambio f={c.flecha} /> : <span className="mp-cambio" />}
                        </button></h2>
                        {abierta && <div className="mp-abierta" id={`${id}${c.id}`}>{children}</div>}
                    </li>
                );
            })}
        </ul>
    );
}
