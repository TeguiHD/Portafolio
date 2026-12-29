"use client";

import { useEffect, useId, useRef, useState } from "react";
import { sinCortes } from "@/lib/sin-cortes";
import { BAJANDO } from "./filas";
import { Glifo } from "./Glifo";
import type { Glifo as Cual } from "./glifos";

export interface Celda { id: string; n: string; cifra: string | null; corta: string; /** Mientras no hay cifra, qué se dice. */ sin: string }

/** Una cifra que cambia sola se nota una vez. Si cambió porque se eligió otro lugar u otra hora, no: eso ya se sabe. */
function Cifra({ v, de }: { v: string; de: string }) {
    const [antes, setAntes] = useState({ v, de }), [veces, setVeces] = useState(0);
    if (antes.v !== v || antes.de !== de) { setAntes({ v, de }); if (antes.de === de) setVeces(veces + 1); }
    return <b key={veces} data-nueva={veces ? "" : undefined}>{v}</b>;
}

/** Qué ver. Cada filtro lleva el dibujo que usa el mapa y su cifra; al elegir uno, ninguno cambia de lugar. */
export function Filtros({ titulo, celdas, ver, de, alElegir }: { titulo: string; celdas: readonly Celda[]; ver: string; /** De qué lugar y hora son las cifras. */ de: string; alElegir: (id: string) => void }) {
    const id = useId(), caja = useRef<HTMLFieldSetElement>(null), llegaron = celdas.every((c) => c.cifra !== null || c.sin !== BAJANDO);
    // En el teléfono los filtros van en una fila que se desliza: el elegido queda a la vista, también si vino en el enlace.
    useEffect(() => {
        const f = caja.current, e = f?.querySelector("input:checked")?.parentElement;
        if (!f || !e || f.scrollWidth <= f.clientWidth) return;
        const a = f.getBoundingClientRect(), b = e.getBoundingClientRect();
        if (b.left < a.left || b.right > a.right) f.scrollBy({ left: b.left - a.left - (a.width - b.width) / 2 });
        // Al llegar las cifras las celdas cambian de ancho, y el elegido puede quedar afuera.
    }, [ver, llegaron]);
    return (
        <fieldset className="mp-filas" ref={caja}>
            <legend className="mp-oculto">{titulo}</legend>
            {celdas.map((c) => (
                <label key={c.id} className="mp-fila" data-de={c.id}>
                    <input type="radio" name={id} checked={ver === c.id} onChange={() => alElegir(c.id)} />
                    <Glifo de={c.id as Cual} />
                    <span className="mp-nombre">{c.n}</span>
                    <span className={c.sin === BAJANDO && c.cifra === null ? "mp-cifra mp-baja" : "mp-cifra"}>{c.cifra === null ? (c.sin === BAJANDO ? BAJANDO : "Sin datos") : <><Cifra v={c.cifra} de={de} />{c.corta && ` ${sinCortes(c.corta)}`}</>}</span>
                </label>
            ))}
        </fieldset>
    );
}

export interface Renglon { id: string; n: string; chico?: string; dice: string; glifo?: string; nivel?: string; actual?: boolean; tono?: string; al: () => void }
/** Una lista donde cada línea lleva a su lugar. Muestra las primeras; el resto, si se pide. */
export function Lista({ l, cuantas = 5, que = "las" }: { l: readonly Renglon[]; cuantas?: number; que?: "las" | "los" }) {
    const [todas, setTodas] = useState(false), sobran = l.length > cuantas;
    if (!l.length) return null;
    return (
        <>
            <ul className="mp-lista">{(todas ? l : l.slice(0, cuantas)).map((x) => (
                <li key={x.id}><button type="button" aria-current={x.actual || undefined} onClick={x.al}>
                    {x.glifo && <Glifo de={x.glifo as Cual} nivel={x.nivel} />}
                    <span>{sinCortes(x.n)}{x.chico && <small>{sinCortes(x.chico)}</small>}</span>
                    <em data-tono={x.tono}>{sinCortes(x.dice)}</em>
                </button></li>
            ))}</ul>
            {sobran && <button type="button" className="mp-mas" aria-expanded={todas} onClick={() => setTodas(!todas)}>{todas ? "Ver menos" : `Ver ${que} ${l.length}`}</button>}
        </>
    );
}
