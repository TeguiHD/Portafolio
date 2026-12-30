"use client";

import { ANGOSTO, useAncho } from "../ancho";
import { RESUMEN } from "./resumen";

/** Las 20 semillas: el promedio de cada alumna con su intervalo de 95 %, en una sola escala, con la línea del azar. */
const FILAS: [string, number, string][] = [
    ["todo", 0, "Mismo punto de partida"], ["todo", 0.1, "Capas ocultas mezcladas, 10 %"], ["todo", 0.2, "Mezcladas, 20 %"], ["todo", 0.3, "Mezcladas, 30 %"],
    ["todo", 0.5, "Mezcladas, 50 %"], ["todo", 0.7, "Mezcladas, 70 %"], ["todo", 0.85, "Mezcladas, 85 %"], ["cabezas", 0, "Solo la capa de salida igual"],
    ["cuerpo", 0, "Solo las capas ocultas iguales"], ["nada", 0, "Otro punto de partida"],
];
const TOPE = 50;
export function ResumenSubliminal() {
    // Se dibuja al ancho real; en angosto cada nombre va sobre su fila en vez de a la izquierda.
    const [marco, W] = useAncho<HTMLElement>(680), angosto = W < ANGOSTO;
    const X0 = angosto ? 18 : 250, X1 = W - 62, ALTO = angosto ? 48 : 30, ARRIBA = angosto ? 56 : 30;
    const px = (v: number) => X0 + (v / TOPE) * (X1 - X0);
    const filas = FILAS.map(([a, m, n]) => ({ n, r: RESUMEN.find((x) => x.alumna === a && x.mezcla === m)! }));
    const alto = ARRIBA + (filas.length - 1) * ALTO + 56;
    return (
        <figure className="sl-resumen" ref={marco}>
            <svg viewBox={`0 0 ${W} ${alto}`} role="img" aria-label={`Promedio de 20 repeticiones: ${filas.map((f) => `${f.n}, ${f.r.media} %`).join("; ")}. Al azar, 10 %.`}>
                {[0, 10, 20, 30, 40, 50].map((v) => <g key={v}><line x1={px(v)} x2={px(v)} y1="8" y2={alto - 40} className={v === 10 ? "sl-azar" : "sl-guia"} /><text x={px(v)} y={alto - 20} textAnchor="middle">{v}&nbsp;%</text></g>)}
                <text x={px(10) + 6} y="20" className="sl-azar-texto">al azar</text>
                {filas.map((f, i) => {
                    const y = ARRIBA + i * ALTO;
                    return (
                        <g key={f.n} data-de={f.r.alumna}>
                            <text x={angosto ? X0 : X0 - 12} y={angosto ? y - 14 : y + 5} textAnchor={angosto ? "start" : "end"} className="sl-fila">{f.n}</text>
                            <line x1={px(f.r.media - f.r.ic)} x2={px(f.r.media + f.r.ic)} y1={y} y2={y} className="sl-ic" />
                            <circle cx={px(f.r.media)} cy={y} r="6"><title>{`${f.n}: ${f.r.media} % en promedio (de ${f.r.min} a ${f.r.max} %)`}</title></circle>
                            <text x={px(f.r.media + f.r.ic) + 8} y={y + 5} className="sl-valor">{f.r.media.toLocaleString("es-CL")}&nbsp;%</text>
                        </g>
                    );
                })}
            </svg>
            <figcaption>Aciertos al leer 2.000 números de prueba, en promedio de 20 repeticiones con maestras distintas; la raya es el intervalo de 95&nbsp;%. La maestra acierta {RESUMEN.find((x) => x.alumna === "maestra")!.media.toLocaleString("es-CL")}&nbsp;%.</figcaption>
        </figure>
    );
}
