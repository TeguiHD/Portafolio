"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";

export interface PuntoCurva { clave: string; valor: number; /** Bajo el eje. */ corta: string; /** En el globo. */ larga: string }

const numero = new Intl.NumberFormat("es-CL");
/** A lo más siete rótulos bajo el eje, contados desde el último: el día de hoy siempre lleva el suyo. */
export const conRotulo = (i: number, total: number) => (total - 1 - i) % Math.max(1, Math.ceil(total / 7)) === 0;

/**
 * Una serie en el tiempo (Visitas, Seguridad). El trazo va en un SVG que se estira con la caja; los puntos, los
 * rótulos y el globo son HTML puestos con el mismo porcentaje, así el texto no se deforma y cada día cae bajo su punto.
 * Se recorre con el puntero, con el dedo o con las flechas del teclado; con `onElegir`, un clic o Enter fija el punto.
 */
export function Curva({ puntos, nombre, unidad, elegido = null, onElegir }: {
    puntos: PuntoCurva[]; nombre: string; unidad: [singular: string, plural: string];
    elegido?: number | null; onElegir?: (i: number | null) => void;
}) {
    const [sobre, setSobre] = useState<number | null>(null);
    const n = puntos.length, max = Math.max(1, ...puntos.map((p) => p.valor));
    const x = (i: number) => (n === 1 ? 50 : (i / (n - 1)) * 100), y = (v: number) => 100 - (v / max) * 100;
    const visto = sobre ?? elegido, p = visto === null ? undefined : puntos[visto];
    const trazo = puntos.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(2)} ${y(d.valor).toFixed(2)}`).join("");
    const guias = max >= 2 ? [max, Math.round(max / 2), 0] : [max, 0];
    const decir = (d: PuntoCurva) => `${d.larga}: ${numero.format(d.valor)} ${d.valor === 1 ? unidad[0] : unidad[1]}`;

    const alMover = (e: PointerEvent<HTMLDivElement>) => {
        const c = e.currentTarget.getBoundingClientRect();
        setSobre(Math.min(n - 1, Math.max(0, Math.round(((e.clientX - c.left) / c.width) * (n - 1)))));
    };
    const alTeclear = (e: KeyboardEvent) => {
        const i = visto ?? n - 1;
        const a = { ArrowLeft: Math.max(0, i - 1), ArrowRight: Math.min(n - 1, i + 1), Home: 0, End: n - 1 }[e.key];
        if (a !== undefined) setSobre(a);
        else if (e.key === "Escape") { setSobre(null); onElegir?.(null); }
        else if (onElegir && (e.key === "Enter" || e.key === " ")) onElegir(elegido === i ? null : i);
        else return;
        e.preventDefault();
    };

    return (
        <div className="ad-curva">
            <div aria-hidden="true" className="ad-curva-y">{guias.map((g) => <span key={g} style={{ top: `${y(g)}%` }}>{numero.format(g)}</span>)}</div>
            <div className="ad-curva-campo" role="slider" tabIndex={0} aria-label={nombre} aria-valuemin={1} aria-valuemax={n} aria-valuenow={(visto ?? n - 1) + 1}
                aria-valuetext={decir(p ?? puntos[n - 1]!)}
                onPointerMove={alMover} onPointerDown={alMover} onPointerLeave={() => setSobre(null)} onBlur={() => setSobre(null)} onKeyDown={alTeclear}
                onClick={() => { if (sobre !== null) onElegir?.(elegido === sobre ? null : sobre); }}>
                <svg key={`${n}-${puntos[0]?.clave}`} aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
                    {guias.map((g) => <line key={g} x1="0" x2="100" y1={y(g)} y2={y(g)} />)}
                    <path d={`${trazo}L${x(n - 1)} 100L${x(0)} 100Z`} />
                    <path d={trazo} />
                </svg>
                {puntos.map((d, i) => (n <= 14 || i === visto) && <i key={d.clave} aria-hidden="true" data-visto={i === visto || undefined} style={{ left: `${x(i)}%`, top: `${y(d.valor)}%` }} />)}
                {p && visto !== null && (
                    <p aria-hidden="true" className="ad-curva-globo" style={{ left: `clamp(48px, ${x(visto)}%, calc(100% - 48px))` }}><b>{numero.format(p.valor)}</b> {p.larga}</p>
                )}
            </div>
            <div aria-hidden="true" className="ad-curva-x">{puntos.map((d, i) => conRotulo(i, n) && <span key={d.clave} style={{ left: `${x(i)}%` }}>{d.corta}</span>)}</div>
        </div>
    );
}
