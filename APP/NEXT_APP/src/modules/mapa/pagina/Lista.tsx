"use client";

import { useState, type ReactNode } from "react";
import { sinCortes } from "@/lib/sin-cortes";
import { Cambio, type Flecha } from "./Cambio";
import { Glifo } from "./Glifo";
import type { Glifo as Cual } from "./glifos";

export interface Renglon { id: string; n: string; chico?: string; dice: string; glifo?: string; nivel?: string; tono?: string; flecha?: Flecha; al: () => void }
/** Una lista donde cada línea lleva a su lugar en el mapa y, si tiene ficha, la abre ahí mismo. Muestra las primeras; el resto, si se pide. */
export function Lista({ l, cuantas = 5, que = "las", abierta, ficha }: { l: readonly Renglon[]; cuantas?: number; que?: "las" | "los"; /** La línea que tiene su ficha abierta. */ abierta?: string | null; ficha?: ReactNode }) {
    const [todas, setTodas] = useState(false), sobran = l.length > cuantas;
    if (!l.length) return null;
    return (
        <>
            <ul className="mp-lista">{(todas ? l : l.slice(0, cuantas)).map((x) => (
                <li key={x.id}><button type="button" aria-expanded={abierta === undefined ? undefined : abierta === x.id} onClick={x.al}>
                    {x.glifo && <Glifo de={x.glifo as Cual} nivel={x.nivel} />}
                    <span>{sinCortes(x.n)}{x.chico && <small>{sinCortes(x.chico)}</small>}</span>
                    <em data-tono={x.tono}>{sinCortes(x.dice)}</em>
                    {x.flecha && <Cambio f={x.flecha} />}
                </button>{abierta === x.id && ficha}</li>
            ))}</ul>
            {sobran && <button type="button" className="mp-mas" aria-expanded={todas} onClick={() => setTodas(!todas)}>{todas ? "Ver menos" : `Ver ${que} ${l.length}`}</button>}
        </>
    );
}
