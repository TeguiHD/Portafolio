"use client";

import type { CSSProperties } from "react";
import type { Periodo } from "../lector/lector";
import { periodo } from "../tiras";
import { xDe, type Eje } from "./Grafico";

const LARGOS = [10, 20, 30];
/** Las dos épocas sobre el mismo eje de años que las tiras. El mando de cada barra mide lo que dura su época: por eso calza justo debajo. */
export function Epocas({ eje, ancho, antes, despues, cambia, largo }: { eje: Eje; ancho: number; antes: Periodo; despues: Periodo; cambia: (cual: "antes" | "despues", de: number) => void; largo: (n: number) => void }) {
    const total = eje.a - eje.de + 1, dura = (p: Periodo) => p.a - p.de + 1, igual = dura(antes) === dura(despues) ? dura(antes) : 0;
    const cada = [10, 20, 25, 50].find((n) => (n * ancho) / total >= 46) ?? 50, marcas: number[] = [];
    for (let a = Math.ceil(eje.de / cada) * cada; a <= eje.a; a += cada) marcas.push(a);
    return (
        <fieldset className="pl-epocas">
            <legend>Compara dos épocas</legend>
            {([["antes", "Antes", antes], ["despues", "Después", despues]] as const).map(([id, n, p]) => (
                <div key={id} className="pl-epoca" data-cual={id}>
                    <label htmlFor={`pl-${id}`}>{n} <b>{periodo(p)}</b></label>
                    <input id={`pl-${id}`} type="range" min={eje.de} max={eje.a - dura(p) + 1} value={p.de} onChange={(e) => cambia(id, Number(e.target.value))} aria-valuetext={`de ${p.de} a ${p.a}`} style={{ "--pl-t": `${((dura(p) * ancho) / total).toFixed(1)}px` } as CSSProperties} />
                </div>
            ))}
            <div className="pl-epoca pl-eje">
                <label>Años por época <select value={igual} onChange={(e) => largo(Number(e.target.value))}>{!LARGOS.includes(igual) && <option value={igual}>{igual || "Distintos"}</option>}{LARGOS.map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
                <div aria-hidden="true">{ancho > 0 && marcas.map((a) => <span key={a} style={{ left: xDe(eje, ancho, a) }}>{a}</span>)}</div>
            </div>
        </fieldset>
    );
}
