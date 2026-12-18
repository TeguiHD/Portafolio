"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { azar, quieto, useBarra } from "../comun";
import "./fiestas-patrias.css";

/**
 * Fiestas Patrias: banderines tricolores colgando de la barra, que flamean con el viento, y un volantín que cruza el
 * cielo de vez en cuando, detrás del contenido. Tocar un banderín manda una ráfaga que recorre la fila desde ahí.
 * Con movimiento reducido los banderines quedan quietos y el volantín no sale.
 */

const COLORES = ["rojo", "blanco", "azul"] as const;

export default function FiestasPatrias() {
    const barra = useBarra();
    const [mover] = useState(() => !quieto());
    return (
        <>
            {mover && <Volantin />}
            {barra && createPortal(<Banderines barra={barra} />, barra)}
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
