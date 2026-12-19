"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { Horizonte } from "../Horizonte";
import { enCelular, repartir, varsDe, type Plano, type Rango } from "../planos";

/**
 * En Chile la Pascua cae en otoño: hojas secas que caen meciéndose detrás del contenido, en tres planos, y un conejo
 * que cada rato asoma detrás de una loma en el horizonte del pie. Si se lo toca, se esconde un buen rato.
 */

const PLANOS: Record<Plano, Rango> = {
    lejos: { s: [7, 10], d: [22, 30], o: [0.22, 0.36], w: 10 },
    medio: { s: [11, 15], d: [15, 20], o: [0.36, 0.52], w: 16 },
    cerca: { s: [17, 22], d: [10, 13], o: [0.48, 0.66], w: 22 },
};

/** Hojas que caen: 12 en el computador y 6 en el celular. */
export function Hojas() {
    const [piezas] = useState(() => repartir(enCelular() ? { lejos: 2, medio: 2, cerca: 2 } : { lejos: 5, medio: 4, cerca: 3 }, PLANOS, 2027));
    return (
        <div className="hojas" aria-hidden="true">
            {piezas.map((c, i) => <i key={i} data-plano={c.plano} data-c={i % 3} style={varsDe(c) as CSSProperties} />)}
        </div>
    );
}

/** Árboles de otoño en la loma: en Chile la Pascua cae en otoño. */
const ARBOLES = [{ x: 205, y: 62, s: 1, c: "#c2410c" }, { x: 226, y: 62, s: 0.7, c: "#d97706" }, { x: 520, y: 58, s: 0.9, c: "#b45309" }, { x: 790, y: 60, s: 1.05, c: "#ea580c" }, { x: 905, y: 62, s: 0.75, c: "#ca8a04" }];

export function Conejo() {
    const [escondido, setEscondido] = useState(false);
    useEffect(() => {
        if (!escondido) return;
        const fin = setTimeout(() => setEscondido(false), 20_000);
        return () => clearTimeout(fin);
    }, [escondido]);
    return (
        <Horizonte clase="conejo" data-escondido={escondido ? "" : undefined}>
            {() => (
                <svg viewBox="0 0 980 72" preserveAspectRatio="xMidYMax slice">
                    {/* El conejo va antes que la loma: así se esconde detrás de ella. */}
                    <g className="bicho" transform="translate(-90 3)" onPointerDown={() => setEscondido(true)}>
                        <g className="cuerpo">
                            <path className="oreja izq" d="M688 40c-3-9-2-17 1-18s5 7 4 17Z" />
                            <path className="oreja der" d="M697 40c1-9 4-16 7-15s2 8-2 17Z" />
                            <ellipse cx="694" cy="47" rx="9.5" ry="8" />
                            <circle className="ojo" cx="690.5" cy="45.5" r="1.1" />
                            <circle className="ojo" cx="697.5" cy="45.5" r="1.1" />
                            <path className="nariz" d="M692.6 49h2.8l-1.4 1.4Z" />
                        </g>
                    </g>
                    {ARBOLES.map((a, i) => (
                        <g key={i} className="arbol-otono" transform={`translate(${a.x} ${a.y}) scale(${a.s})`} style={{ "--c": a.c } as CSSProperties}>
                            <path className="tronco" d="M0 0V-14m0 5 5-5m-5 2-4-4" />
                            <circle cx="0" cy="-19" r="8" /><circle cx="-6" cy="-15" r="5.5" /><circle cx="6.5" cy="-14.5" r="5.5" />
                        </g>
                    ))}
                    <path className="loma" d="M0 72V62c80-6 160-4 240 0s150 3 230-3 140-2 190-7 50-5 70-5 40 1 70 6 110 2 180 5v14Z" />
                    <g className="matas">
                        <circle cx="140" cy="60" r="5" /><circle cx="148" cy="59" r="6.5" /><circle cx="157" cy="61" r="4.5" />
                        <circle cx="430" cy="60" r="4" /><circle cx="437" cy="58.5" r="5.5" />
                        <circle cx="840" cy="61" r="5" /><circle cx="849" cy="59.5" r="6" /><circle cx="858" cy="62" r="4" />
                    </g>
                </svg>
            )}
        </Horizonte>
    );
}
