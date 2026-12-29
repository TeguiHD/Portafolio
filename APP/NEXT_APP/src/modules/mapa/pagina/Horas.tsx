"use client";

import { useId, type CSSProperties } from "react";
import type { Minuto } from "../tipos";
import { cuandoSera, mayuscula, num } from "./filas";
import { tono, type Rampa } from "./pinturas";

export interface Escala { rampa: Rampa; desde: number; hasta: number; marcas: readonly number[]; unidad: string }
const css = ([r, g, b, a]: readonly number[]) => `rgb(${Math.round(r!)} ${Math.round(g!)} ${Math.round(b!)} / ${a!.toFixed(2)})`;
const degrade = ({ rampa, desde, hasta }: Escala) => `linear-gradient(90deg, ${Array.from({ length: 25 }, (_, i) => css(tono(rampa, desde + (i / 24) * (hasta - desde)))).join(", ")})`;

/** La hora que se mira de un pronóstico, y qué quiere decir cada color. `horas` parte en la de ahora. */
export function Horas({ horas, paso, ahora, corre, escala, alMover, alCorrer }: { horas: readonly Minuto[]; paso: number; ahora: Minuto; corre: boolean; escala?: Escala; alMover: (paso: number) => void; alCorrer: () => void }) {
    const id = useId(), dice = paso === 0 ? "ahora" : cuandoSera(horas[paso]!, ahora);
    return (
        <div className="mp-hora">
            <button type="button" onClick={alCorrer} aria-label={corre ? "Detener" : "Ver pasar las próximas 48 horas"}><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d={corre ? "M6 4h4v16H6zM14 4h4v16h-4z" : "M7 4l13 8-13 8z"} fill="currentColor" /></svg></button>
            <label htmlFor={id}>{mayuscula(dice)}</label>
            <input id={id} type="range" min={0} max={horas.length - 1} value={paso} onChange={(e) => alMover(Number(e.target.value))} aria-valuetext={dice} />
            {escala && <div className="mp-rampa" aria-hidden="true"><i style={{ background: degrade(escala) }} />{escala.marcas.map((v) => <span key={v} style={{ "--p": (v - escala.desde) / (escala.hasta - escala.desde) } as CSSProperties}>{num(v)}{escala.unidad}</span>)}</div>}
        </div>
    );
}
