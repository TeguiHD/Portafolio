"use client";

import { memo, useId } from "react";
import { promedio, type Anual, type Periodo, type Sismo } from "../lector/lector";
import { enAnio, num, type Tira } from "../tiras";

export interface Eje { de: number; a: number }
const ALTO = 92, ARRIBA = 10, ABAJO = 8;
export const xDe = (eje: Eje, ancho: number, anio: number): number => ((anio - eje.de + 0.5) * ancho) / (eje.a - eje.de + 1);

/** Los tramos de años sin dato: se traman, para que nadie los lea como un cero. */
function huecos(s: Anual, eje: Eje): [number, number][] {
    const l: [number, number][] = [];
    for (let a = eje.de; a <= eje.a; a++) {
        if (enAnio(s, a) === enAnio(s, a)) continue;
        const u = l.at(-1);
        if (u && u[1] === a - 1) u[1] = a; else l.push([a, a]);
    }
    return l;
}
/** Los límites del dibujo. Las barras parten de cero; una línea usa lo que de verdad varía, y nunca menos de lo que sería puro ruido. */
function escala(t: Tira, eje: Eje): [number, number] {
    if (t.forma === "puntos") return [5, Math.max(8, ...t.sismos!.map((x) => x.magnitud))];
    let min = Infinity, max = -Infinity;
    for (const s of [t.serie, ...(t.otras ?? [])]) for (let a = eje.de; a <= eje.a; a++) { const x = enAnio(s, a); if (x === x) { min = Math.min(min, x); max = Math.max(max, x); } }
    if (min > max) return [0, 1];
    if (t.forma === "barras") return [0, max || 1];
    // Un pozo surgente marca bajo cero: el agua sale sobre el suelo.
    if (t.otras) return [Math.min(0, min), Math.max(0, max) || 1];
    const minimo = t.id === "temperatura" ? 2 : 10, falta = Math.max(0, minimo - (max - min)) / 2;
    return [min - falta, max + falta];
}

function linea(s: Anual, de: number, a: number, x: (n: number) => number, y: (v: number) => number): string {
    let d = "", seguido = false;
    for (let n = de; n <= a; n++) {
        const v = enAnio(s, n);
        if (v !== v) { seguido = false; continue; }
        // Un año suelto entre dos huecos se dibuja como un punto: una línea de largo cero no se ve.
        d += seguido ? `L${x(n).toFixed(1)} ${y(v).toFixed(1)}` : `M${x(n).toFixed(1)} ${y(v).toFixed(1)}h.01`;
        seguido = true;
    }
    return d;
}

/** El dibujo de una tira: gris todo el registro, y en su color los años de cada época. */
export const Grafico = memo(function Grafico({ tira: t, eje, ancho, usa, desde = 0 }: { tira: Tira; eje: Eje; ancho: number; usa: [Periodo, Periodo] | null; /** Los sismos más chicos que esto no se comparan: van en gris. */ desde?: number }) {
    const id = useId().replace(/[^a-z0-9]/gi, ""), [min, max] = escala(t, eje), alto = ALTO - ARRIBA - ABAJO, paso = ancho / (eje.a - eje.de + 1);
    const x = (n: number) => xDe(eje, ancho, n), y = (v: number) => { const p = (v - min) / (max - min || 1); return ARRIBA + alto * (t.haciaAbajo ? p : 1 - p); };
    const cual = (n: number): 0 | 1 | 2 => (!usa ? 0 : n >= usa[1].de && n <= usa[1].a ? 2 : n >= usa[0].de && n <= usa[0].a && t.id !== "pozos" ? 1 : 0);
    const d = ["", "", ""];
    if (t.forma === "barras") {
        const w = Math.max(1, paso * 0.72);
        for (let n = eje.de; n <= eje.a; n++) { const v = enAnio(t.serie, n); if (v > 0) d[cual(n)] += `M${(x(n) - w / 2).toFixed(1)} ${y(0).toFixed(1)}V${y(v).toFixed(1)}h${w.toFixed(1)}V${y(0).toFixed(1)}z`; }
    } else if (t.forma === "puntos") {
        for (const q of t.sismos!) {
            const r = 0.9 + Math.max(0, q.magnitud - 5) * 1.25, cx = x(q.anio) + ((q.dia % 365.25) / 365.25 - 0.5) * paso;
            d[q.magnitud >= desde ? cual(q.anio) : 0] += `M${(cx - r).toFixed(1)} ${y(q.magnitud).toFixed(1)}a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(2 * r).toFixed(1)} 0a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(-2 * r).toFixed(1)} 0`;
        }
    } else {
        d[0] = linea(t.serie, eje.de, eje.a, x, y);
        if (usa) { if (t.id !== "pozos") d[1] = linea(t.serie, usa[0].de, usa[0].a, x, y); d[2] = linea(t.serie, usa[1].de, usa[1].a, x, y); }
    }
    // El promedio de cada época, como una raya a su altura: es lo que se compara.
    const rayas = usa && t.forma !== "puntos" && t.id !== "pozos" && !t.contados ? usa.map((p) => ({ p, m: promedio(t.serie, p) })).filter((r) => r.m.alcanza) : [];
    const mayor = t.forma === "puntos" ? t.sismos!.reduce<Sismo | null>((m, q) => (!m || q.magnitud > m.magnitud ? q : m), null) : null;
    const relleno = t.forma !== "linea";
    return (
        <svg width={ancho} height={ALTO} aria-hidden="true">
            <defs><pattern id={`h${id}`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V7" className="pl-trama" /></pattern></defs>
            {huecos(t.serie, eje).map(([de, a]) => <rect key={de} x={x(de) - paso / 2} width={(a - de + 1) * paso} y={ARRIBA} height={alto} fill={`url(#h${id})`} />)}
            {t.diferencia && min < 0 && max > 0 && <path d={`M0 ${y(0)}H${ancho}`} className="pl-cero" />}
            {t.otras && <path d={t.otras.map((s) => linea(s, eje.de, eje.a, x, y)).join("")} className="pl-otras" />}
            {d.map((p, i) => p && <path key={i} d={p} className={`${relleno ? "pl-lleno" : "pl-linea"} pl-e${i}`} />)}
            {rayas.map(({ p, m }, i) => <path key={i} d={`M${x(p.de) - paso / 2} ${y(m.valor)}H${x(p.a) + paso / 2}`} className={`pl-media pl-e${p === usa![0] ? 1 : 2}`} />)}
            {mayor && mayor.magnitud >= 6 && <text x={x(mayor.anio) + (x(mayor.anio) > ancho - 110 ? -14 : 14)} y={y(mayor.magnitud) + 5} textAnchor={x(mayor.anio) > ancho - 110 ? "end" : "start"}>{num(mayor.magnitud, 1)} en {mayor.anio}</text>}
        </svg>
    );
});

/** Lo más alto y lo más bajo del dibujo, para leer su tamaño sin una grilla. */
export function Limites({ tira: t, eje }: { tira: Tira; eje: Eje }) {
    const [min, max] = escala(t, eje), dice = (v: number) => (t.forma === "puntos" ? num(v, 0) : t.id === "fuego" && max >= 1e6 ? `${num(v / 1e6, 1)} M` : num(v, max - min < 10 && t.decimales ? 1 : 0));
    return <div className="pl-limites" aria-hidden="true"><span>{dice(t.haciaAbajo ? min : max)}</span><span>{dice(t.haciaAbajo ? max : min)}</span></div>;
}
export { ALTO };
