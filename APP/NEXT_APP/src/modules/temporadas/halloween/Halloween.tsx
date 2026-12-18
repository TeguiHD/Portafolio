"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { azar, quieto, useBarra, useTandas } from "../comun";
import "./halloween.css";

/**
 * Halloween: una araña cuelga de la barra y va subiendo por su hilo a medida que se baja en la página (con una animación
 * ligada al scroll, sin JavaScript); si se la toca, se esconde en la barra y vuelve a bajar. Cada 20 a 35 s cruzan dos o
 * tres murciélagos detrás del contenido. Con movimiento reducido la araña queda quieta y no vuelan murciélagos.
 */

export default function Halloween() {
    const barra = useBarra();
    const [mover] = useState(() => !quieto());
    return (
        <>
            {mover && <Murcielagos />}
            {barra && createPortal(<Arana />, barra)}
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
    const n = innerWidth < 760 ? 1 + Math.round(r()) : 2 + Math.round(r());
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
