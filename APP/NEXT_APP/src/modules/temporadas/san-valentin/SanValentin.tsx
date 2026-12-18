"use client";

import { useState, type CSSProperties } from "react";
import { azar, quieto, useTandas } from "../comun";
import "./san-valentin.css";

/**
 * San Valentín: cada 9 a 15 s suben, detrás del contenido, unos pocos corazones tenues que se mecen y se desvanecen.
 * El punto de la marca late despacio (en el CSS). Con movimiento reducido no sube ninguno.
 */

interface Corazon { x: number; w: number; d: number; r: number; s: number; o: number; c: number }

function tanda(semilla: number): Corazon[] {
    const r = azar(semilla);
    return Array.from({ length: innerWidth < 760 ? 2 : 4 }, () => ({
        x: 4 + r() * 92, w: r() * 10 - 5, d: 9 + r() * 4, r: r() * 2.5, s: 12 + r() * 14, o: 0.35 + r() * 0.35, c: Math.floor(r() * 3),
    }));
}

export default function SanValentin() {
    const [mover] = useState(() => !quieto());
    return <div className="corazones" aria-hidden="true">{mover && <Corazones />}</div>;
}

function Corazones() {
    const tandas = useTandas(tanda, 1200, 9000, 15_000, 16_000);
    return tandas.flatMap(({ id, v }) => v.map((c, i) => (
        <i key={`${id}-${i}`} data-c={c.c} style={{ "--x": `${c.x.toFixed(1)}vw`, "--w": `${c.w.toFixed(1)}vw`, "--d": `${c.d.toFixed(1)}s`, "--r": `${c.r.toFixed(1)}s`, "--s": `${c.s.toFixed(0)}px`, "--o": c.o.toFixed(2) } as CSSProperties} />
    )));
}
