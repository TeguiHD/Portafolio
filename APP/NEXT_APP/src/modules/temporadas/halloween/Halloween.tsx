"use client";

import { enCelular } from "../planos";
import { useEffect, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { horaChile, mesDia } from "../calendario";
import { azar, useBarra, useTandas, useUnaVez, useMover } from "../comun";
import { Horizonte } from "../Horizonte";
import "./halloween.css";

/**
 * Halloween: una araña cuelga de la barra y va subiendo por su hilo a medida que se baja en la página (con una animación
 * ligada al scroll, sin JavaScript); si se la toca, se esconde en la barra y vuelve a bajar. Cada 20 a 35 s cruzan dos o
 * tres murciélagos detrás del contenido, sobre una niebla baja. En el horizonte del pie, un cementerio con ojos que
 * parpadean en la oscuridad. La noche del 31 (desde las 20:00 de Chile) la página se oscurece un instante, una vez por
 * visita: un solo atenuado lento, nunca un parpadeo. Con movimiento reducido la araña queda quieta, no vuelan murciélagos
 * ni se oscurece nada.
 */

export default function Halloween() {
    const barra = useBarra();
    const mover = useMover();
    return (
        <>
            <Niebla />
            {mover && <Murcielagos />}
            {mover && <Apagon />}
            {barra && createPortal(<Arana />, barra)}
            <Horizonte clase="ojos">{() => <Cementerio />}</Horizonte>
        </>
    );
}

function Arana() {
    const [huye, setHuye] = useState(0);
    useEffect(() => {
        if (!huye) return;
        const fin = setTimeout(() => setHuye(0), 2600);
        return () => clearTimeout(fin);
    }, [huye]);
    return (
        <div className={huye ? "arana huye" : "arana"} aria-hidden="true">
            <span className="hilo" />
            <span className="baja">
                <span className="cuerpo" onPointerDown={() => setHuye((h) => h || Date.now())}>
                    <svg viewBox="0 0 24 22">
                        <path className="patas" d="M9 10 3 6 1 9M9 12 2 11 0 15M9.5 14 3 16 2 21M10 15.5 6 19 6 22M15 10l6-4 2 3M15 12l7-1 2 4M14.5 14l6.5 2 1 5M14 15.5l4 3.5v3" />
                        <ellipse cx="12" cy="9" rx="3.2" ry="3" />
                        <ellipse cx="12" cy="14.5" rx="4.2" ry="5" />
                        <circle className="ojo" cx="10.9" cy="8.6" r=".75" />
                        <circle className="ojo" cx="13.1" cy="8.6" r=".75" />
                    </svg>
                </span>
            </span>
        </div>
    );
}

interface Murcielago { y: number; dy: number; d: number; r: number; s: number }
interface Vuelo { izq: boolean; bandada: Murcielago[] }

function vuelo(semilla: number): Vuelo {
    const r = azar(semilla);
    const n = enCelular() ? 1 + Math.round(r()) : 2 + Math.round(r());
    const y = 14 + r() * 40;
    return {
        izq: r() < 0.5,
        bandada: Array.from({ length: n }, (_, i) => ({ y: y + i * (5 + r() * 6), dy: 3 + r() * 6, d: 7.5 + r() * 2.5, r: i * (0.35 + r() * 0.5), s: 34 + r() * 16 })),
    };
}

function Murcielagos() {
    const vuelos = useTandas(vuelo, 2500, 20_000, 35_000, 12_500);
    return (
        <div className="murcielagos" aria-hidden="true">
            {vuelos.map(({ id, v }) => (
                <div key={id} className="vuelo" data-izq={v.izq ? "" : undefined}>
                    {v.bandada.map((m, i) => (
                        <i key={i} className="murcielago" style={{ "--y": `${m.y.toFixed(1)}vh`, "--dy": `${m.dy.toFixed(1)}vh`, "--d": `${m.d.toFixed(1)}s`, "--r": `${m.r.toFixed(2)}s`, "--s": `${m.s.toFixed(0)}px` } as CSSProperties}>
                            <b className="ala" /><b className="ala der" /><b className="lomo" />
                        </i>
                    ))}
                </div>
            ))}
        </div>
    );
}

/** Niebla baja detrás del contenido: tres capas de gradientes (sin filter) que se desplazan despacio. */
function Niebla() {
    return (
        <div className="niebla" aria-hidden="true">
            <i /><i /><i />
        </div>
    );
}

/** La noche del 31 de octubre de Chile, una vez por visita: la página se oscurece un instante y vuelve. */
function Apagon() {
    const [noche] = useState(() => { const [m, d] = mesDia(); return m === 10 && d === 31 && horaChile() >= 20; });
    const viva = useUnaVez("apagon", 6_000, 2_600, noche);
    return viva ? <div className="apagon" aria-hidden="true" /> : null;
}

const OJOS = [{ x: 132, y: 52 }, { x: 318, y: 57 }, { x: 512, y: 50 }, { x: 690, y: 56 }, { x: 860, y: 53 }];

const ZAPALLOS = [{ x: 292, s: 1 }, { x: 664, s: 0.8 }];

/** Una luna llena detrás de un árbol seco, lápidas, zapallos con la cara encendida y ojos en la oscuridad que
 *  parpadean cada uno a su ritmo. */
function Cementerio() {
    return (
        <svg viewBox="0 0 980 72" preserveAspectRatio="xMidYMax slice">
            <circle className="luna" cx="598" cy="26" r="13" />
            <path className="tierra" d="M0 72V63c120-4 260-3 400 0s300 2 420-2 120 1 160 2v9Z" />
            <path className="arbol" d="M584 64V40c-6-4-12-6-20-6m20 1c4-6 6-12 6-19m-6 26c6-3 12-3 20-1m-12-1c2-5 6-8 11-9m-37 3c-3-3-4-7-3-11" />
            <g className="lapidas">
                <path d="M210 64V52a7 7 0 0 1 14 0v12Z" /><path d="M236 64V55a5 5 0 0 1 10 0v9Z" />
                <path d="M402 64V50a8 8 0 0 1 16 0v14Z" /><path d="M430 64v-8h3v-4h4v4h3v8Z" />
                <path d="M760 64V53a6.5 6.5 0 0 1 13 0v11Z" /><path d="M786 64V56a4.5 4.5 0 0 1 9 0v8Z" />
            </g>
            {ZAPALLOS.map((z, i) => (
                <g key={i} className="zapallo" transform={`translate(${z.x} 64) scale(${z.s})`}>
                    <path className="tallo" d="M0-9.5q.6-2.6 2.6-3.4" />
                    <ellipse cx="-3.2" cy="-4.8" rx="4.4" ry="4.8" /><ellipse cx="3.2" cy="-4.8" rx="4.4" ry="4.8" /><ellipse cx="0" cy="-4.9" rx="4.2" ry="5" />
                    <path className="cara" d="M-4.4-6.6l1.6-2 1.6 2Zm5.6 0 1.6-2 1.6 2ZM-4.2-3.4h8.4l-1.4 1.8h-5.6Z" />
                </g>
            ))}
            {OJOS.map((o, i) => (
                <g key={i} className="ojo" style={{ animationDelay: `${(i * 1.7) % 5}s`, animationDuration: `${4.2 + (i % 3) * 1.3}s` } as CSSProperties}>
                    <ellipse cx={o.x - 3.4} cy={o.y} rx="2.1" ry="1.4" /><ellipse cx={o.x + 3.4} cy={o.y} rx="2.1" ry="1.4" />
                </g>
            ))}
        </svg>
    );
}
