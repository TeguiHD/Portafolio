"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { mesDia } from "../calendario";
import { azar, quieto, useBarra, useUnaVez } from "../comun";
import { Horizonte } from "../Horizonte";
import "./fiestas-patrias.css";

/**
 * Fiestas Patrias: banderines tricolores colgando de la barra, que flamean con el viento, un volantín lejano que se mece
 * todo el rato y otro que cruza el cielo de vez en cuando, detrás del contenido. El 18 y el 19, una comisión: un volantín
 * le corta el hilo a otro, una vez por visita (como en los Doodles chilenos de Google, con volantines en el cielo).
 * Tocar un banderín manda una ráfaga que recorre la fila desde ahí.
 * En el horizonte del pie, una ramada con su guirnalda de banderitas y ampolletas, entre dos mástiles con la bandera.
 * Con movimiento reducido los banderines quedan quietos y el volantín no sale.
 */

const COLORES = ["rojo", "blanco", "azul"] as const;

export default function FiestasPatrias() {
    const barra = useBarra();
    const [mover] = useState(() => !quieto());
    return (
        <>
            <VolantinLejano />
            {mover && <Volantin />}
            {mover && <Comision />}
            {barra && createPortal(<Banderines barra={barra} />, barra)}
            <Horizonte clase="fonda">{() => <Ramada />}</Horizonte>
        </>
    );
}

/** Un banderín cada ~28 px de barra, entre 10 y 40. */
const cuantos = (ancho: number) => Math.max(10, Math.min(40, Math.round((ancho - 44) / 28)));

function Banderines({ barra }: { barra: HTMLElement }) {
    const [n, setN] = useState(() => cuantos(barra.offsetWidth));
    const [rafaga, setRafaga] = useState<{ desde: number; vez: number; viva: boolean }>({ desde: 0, vez: 0, viva: false });

    useEffect(() => {
        const ro = new ResizeObserver(() => setN(cuantos(barra.offsetWidth)));
        ro.observe(barra);
        return () => ro.disconnect();
    }, [barra]);

    useEffect(() => {
        if (!rafaga.viva) return;
        const fin = setTimeout(() => setRafaga((a) => ({ ...a, viva: false })), 900 + n * 45);
        return () => clearTimeout(fin);
    }, [rafaga, n]);

    const r = azar(n * 5 + 1);
    const cordel = Array.from({ length: n }, (_, i) => `Q${i * 20 + 10} 12 ${(i + 1) * 20} 2`).join(" ");
    return (
        <div className="banderines" aria-hidden="true">
            <svg viewBox={`0 0 ${n * 20} 10`} preserveAspectRatio="none"><path d={`M0 2 ${cordel}`} /></svg>
            {Array.from({ length: n }, (_, i) => {
                const estilo = {
                    left: `${((i + 0.5) / n) * 100}%`, "--d": `${(2.2 + r() * 1.2).toFixed(2)}s`, "--r": `${(-r() * 2).toFixed(2)}s`,
                    "--v": `${Math.abs(i - rafaga.desde) * 45}ms`,
                } as CSSProperties;
                return (
                    <span key={`${i}-${rafaga.vez}`} className={rafaga.viva ? "banderin rafaga" : "banderin"} data-c={COLORES[i % 3]} style={estilo}
                        onPointerDown={() => setRafaga((a) => ({ desde: i, vez: a.vez + 1, viva: true }))}>
                        <i />
                    </span>
                );
            })}
        </div>
    );
}

/** El volantín: un rombo con su cola, que entra por la izquierda y se va subiendo hacia la derecha (todo en CSS). */
function Volantin() {
    return (
        <div className="volantin">
            <svg viewBox="0 0 40 92" aria-hidden="true">
                <path className="hilo" d="M20 24C2 80-30 140-90 260" />
                <path className="cola" d="M20 46c-5 8 5 14 0 22s5 14 0 22" />
                <path d="M20 2 38 22 20 46 2 22Z" fill="#d52b1e" />
                <path d="M20 2 38 22H2Z" fill="#fff" />
                <path d="M20 2v44M2 22h36" className="varillas" />
            </svg>
        </div>
    );
}

/** Un volantín: el rombo de papel en dos colores, con su cola. */
function Rombo({ a, b, cola }: { a: string; b: string; cola: string }) {
    return (
        <>
            <path className="cola" d="M20 46c-5 8 5 14 0 22s5 14 0 22" style={{ stroke: cola }} />
            <path d="M20 2 38 22 20 46 2 22Z" fill={a} />
            <path d="M20 2 38 22H2Z" fill={b} />
            <path d="M20 2v44M2 22h36" className="varillas" />
        </>
    );
}

/** Uno lejano, chico y tenue, que se mece arriba a la derecha todo el rato (con movimiento reducido, quieto). */
function VolantinLejano() {
    return (
        <div className="volantin-lejano">
            <svg viewBox="0 0 40 92" aria-hidden="true">
                <path className="hilo" d="M20 24C10 70-10 120-60 200" />
                <Rombo a="#0039a6" b="#f8fafc" cola="#d52b1e" />
            </svg>
        </div>
    );
}

/** El 18 y el 19 de septiembre de Chile, una vez por visita: dos volantines se cruzan y uno se va cortado. */
function Comision() {
    const [md] = useState(() => mesDia());
    const viva = useUnaVez("comision", 9_000, 11_500, md[0] === 9 && (md[1] === 18 || md[1] === 19));
    if (!viva) return null;
    return (
        <div className="comision" aria-hidden="true">
            <div className="ganador">
                <svg viewBox="0 0 40 92"><path className="hilo" d="M20 24C2 80-30 140-90 260" /><Rombo a="#d52b1e" b="#f8fafc" cola="#f8fafc" /></svg>
            </div>
            <div className="perdedor">
                <div className="vuelo">
                    <svg viewBox="0 0 40 92"><path className="hilo" d="M20 24C38 80 70 140 130 260" /><Rombo a="#f8fafc" b="#0039a6" cola="#fbbf24" /></svg>
                </div>
            </div>
        </div>
    );
}

/** Ampolletas de la guirnalda de la ramada (x sobre el alero, de 418 a 562). */
const AMPOLLETAS = Array.from({ length: 13 }, (_, i) => 418 + i * 12);
/** Banderitas triangulares bajo el alero, alternando los tres colores. */
const BANDERITAS = Array.from({ length: 12 }, (_, i) => ({ x: 424 + i * 12, c: COLORES[i % 3] }));

/** Una bandera chilena chica en su mástil, parada en el suelo del horizonte. */
function Mastil({ x }: { x: number }) {
    return (
        <g className="mastil" transform={`translate(${x} 64)`}>
            <path className="palo" d="M0 0V-38" />
            <g transform="translate(0.8 -37)">
                <rect className="b-blanco" width="15" height="5" /><rect className="b-rojo" y="5" width="15" height="5" />
                <rect className="b-azul" width="5" height="5" /><circle className="b-estrella" cx="2.5" cy="2.5" r=".9" />
            </g>
        </g>
    );
}

/** La ramada: cuatro horcones, techo de ramas, guirnalda de banderitas y ampolletas encendidas. */
function Ramada() {
    return (
        <svg viewBox="0 0 980 72" preserveAspectRatio="xMidYMax slice">
            <path className="tierra" d="M0 72V63c120-4 260-3 400 0s300 2 420-2 120 1 160 2v9Z" />
            <g className="ramada">
                <path className="horcon" d="M414 64V37M440 64V40M540 64V40M566 64V37" />
                <path className="ramas" d="M404 39c8-7 16-4 22-8 6-5 14-2 20-6 7-4 15 0 22-4 7-3 14 1 22-2 7-3 14 1 21-1 7-2 15 2 22-1 6-2 14 3 21 0 8 2 15 6 22 12 2 2-3 4-6 3-10-3-20-1-30-3-12-2-24 0-36-2-12-1-24 1-36-1-12-2-24 1-36-1-8-1-17 2-22 1-4-1-6-4-6-7Z" />
                <path className="cordel" d="M412 42q78 10 156 0" />
                {BANDERITAS.map((b) => <path key={b.x} className={`banderita b-${b.c}`} d={`M${b.x - 4} ${42.6 + Math.sin((b.x - 412) / 156 * Math.PI) * 5}h8l-4 6.5Z`} />)}
                {AMPOLLETAS.map((x, i) => <circle key={x} className="foco" cx={x} cy={38.2 + Math.sin((x - 404) / 170 * Math.PI) * -1.2} r="1.5" style={{ animationDelay: `${(i * 0.37) % 2.4}s` } as CSSProperties} />)}
                <path className="mesa" d="M452 64v-9h76v9M448 55h84" />
            </g>
            <Mastil x={318} /><Mastil x={652} />
        </svg>
    );
}
