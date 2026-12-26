"use client";

import { useId, useState } from "react";
import { ANGOSTO, useAncho } from "../ancho";
import { SIMPLEQA } from "../lecturas";
import { cruce, puntaje, umbralDe } from "./reglas";

/**
 * SimpleQA según OpenAI: cuánto vale cada modelo si cada respuesta mala resta `castigo`. Sin descuento gana el que adivina;
 * desde un descuento de 2/49 gana el que dice «no sé». Una sola escala: puntaje por cada 100 preguntas.
 */
const [CALLA, ADIVINA] = SIMPLEQA as [typeof SIMPLEQA[number], typeof SIMPLEQA[number]];
const EMPATE = cruce(ADIVINA, CALLA);
const X0 = 48, Y0 = 20, Y1 = 250, MIN = -55, MAX = 35;
const py = (v: number) => Y0 + ((MAX - v) / (MAX - MIN)) * (Y1 - Y0);
const num = (v: number, d = 1) => v.toLocaleString("es-CL", { maximumFractionDigits: d });
// «casi todas las pruebas» va un renglón más abajo: en el mismo renglón pisaría a «la PSU».
const MARCAS = [{ c: 0, t: "casi todas las pruebas", fila: 2 }, { c: 0.25, t: "la PSU", fila: 1 }, { c: 1, t: "umbral de 50 %", fila: 1 }];

export function Balanza() {
    const [castigo, setCastigo] = useState(0.25), id = useId();
    // Se dibuja al ancho real; en angosto los nombres de los modelos salen a una leyenda.
    const [marco, W] = useAncho<HTMLElement>(680), angosto = W < ANGOSTO, X1 = angosto ? W - 16 : W - 160;
    const px = (c: number) => X0 + c * (X1 - X0);
    const a = puntaje(ADIVINA.bien, ADIVINA.mal, castigo), b = puntaje(CALLA.bien, CALLA.mal, castigo), gana = Math.abs(a - b) < 0.05 ? null : a > b ? ADIVINA : CALLA;
    return (
        <figure className="ad-balanza" ref={marco}>
            <div className="ad-control">
                <label htmlFor={id}>Cuánto resta cada respuesta mala</label>
                <input id={id} type="range" min="0" max="1" step="0.01" value={castigo} onChange={(e) => setCastigo(Number(e.target.value))} aria-valuetext={`${num(castigo, 2)} de una buena`} />
                <output htmlFor={id}>{num(castigo, 2)} de una buena{castigo > 0 ? `: responder solo si estás más de ${Math.round(umbralDe(castigo) * 100)} % seguro` : ""}</output>
            </div>
            <svg viewBox={`0 0 ${W} 312`} role="img" aria-label={`Con un descuento de ${num(castigo, 2)}, ${ADIVINA.modelo} queda en ${num(a)} y ${CALLA.modelo} en ${num(b)} por cada 100 preguntas. Empatan con un descuento de ${num(EMPATE, 3)}.`}>
                {[-50, -25, 0, 25].map((v) => <g key={v}><line x1={X0} x2={X1} y1={py(v)} y2={py(v)} className={v === 0 ? "ad-cero" : "ad-guia"} /><text x={X0 - 8} y={py(v) + 5} textAnchor="end">{v}</text></g>)}
                {MARCAS.map((m) => <g key={m.c}><text x={px(m.c)} y={Y1 + 20} textAnchor={m.c === 1 ? "end" : m.c === 0 ? "start" : "middle"}>{num(m.c, 2)}</text><text x={px(m.c)} y={Y1 + 20 + 16 * m.fila} textAnchor={m.c === 1 ? "end" : m.c === 0 ? "start" : "middle"} className="adi-marca">{m.t}</text></g>)}
                <line x1={px(EMPATE)} x2={px(EMPATE)} y1={Y0} y2={Y1} className="ad-empate" />
                <text x={px(EMPATE) + 6} y={Y0 + 12} className="adi-marca">empatan en {num(EMPATE, 2)}</text>
                <line x1={px(castigo)} x2={px(castigo)} y1={Y0} y2={Y1} className="ad-ahora" />
                {([[ADIVINA, "adivina"], [CALLA, "calla"]] as const).map(([m, k]) => {
                    const v1 = puntaje(m.bien, m.mal, 1), v = puntaje(m.bien, m.mal, castigo);
                    return (
                        <g key={k} data-de={k}>
                            <line x1={px(0)} y1={py(m.bien)} x2={px(1)} y2={py(v1)} />
                            <circle cx={px(castigo)} cy={py(v)} r="6" />
                            {!angosto && <text x={px(1) + 8} y={py(v1) + 5}>{m.modelo}</text>}
                        </g>
                    );
                })}
            </svg>
            {angosto && <ul className="inv-leyenda">{([[ADIVINA, "adivina"], [CALLA, "calla"]] as const).map(([m, k]) => <li key={k} data-de={k}>{m.modelo}</li>)}</ul>}
            <figcaption>
                <span role="status">{gana ? `Gana ${gana.modelo}: ${num(Math.max(a, b))} contra ${num(Math.min(a, b))} por cada 100 preguntas.` : `Empate: ${num(a)} cada uno.`}</span>{" "}
                Datos de SimpleQA publicados por OpenAI: {ADIVINA.modelo} acierta {ADIVINA.bien}, falla {ADIVINA.mal} y no responde {ADIVINA.calla} de cada 100; {CALLA.modelo} acierta {CALLA.bien}, falla {CALLA.mal} y no responde {CALLA.calla}.
            </figcaption>
        </figure>
    );
}
