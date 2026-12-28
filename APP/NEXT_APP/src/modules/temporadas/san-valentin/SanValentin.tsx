"use client";

import { enCelular } from "../planos";
import type { CSSProperties } from "react";
import { azar, useTandas, useMover } from "../comun";
import "./san-valentin.css";

/**
 * San Valentín: cada 9 a 15 s suben, detrás del contenido, unos pocos corazones tenues que se mecen y se desvanecen, en
 * planos distintos (lejos, medio y cerca).
 * El punto de la marca late despacio (en el CSS). Con movimiento reducido no sube ninguno.
 */

type Plano = "lejos" | "medio" | "cerca";
interface Corazon { x: number; w: number; d: number; r: number; s: number; o: number; c: number; plano: Plano }

/** En cada tanda los corazones van en planos distintos: los lejanos chicos, tenues y lentos; el cercano grande. */
const ORDEN: Plano[] = ["lejos", "cerca", "medio", "lejos"];
const PLANOS: Record<Plano, { s: [number, number]; o: [number, number]; d: [number, number] }> = {
    lejos: { s: [10, 13], o: [0.2, 0.32], d: [12, 15] },
    medio: { s: [15, 20], o: [0.35, 0.5], d: [10, 12] },
    cerca: { s: [24, 32], o: [0.45, 0.62], d: [8, 9.5] },
};

function tanda(semilla: number): Corazon[] {
    const r = azar(semilla), entre = ([a, b]: [number, number]) => a + r() * (b - a);
    return ORDEN.slice(0, enCelular() ? 2 : 4).map((plano) => {
        const p = PLANOS[plano];
        return { plano, x: 4 + r() * 92, w: r() * 10 - 5, d: entre(p.d), r: r() * 2.5, s: entre(p.s), o: entre(p.o), c: Math.floor(r() * 3) };
    });
}

export default function SanValentin() {
    const mover = useMover();
    return <div className="corazones" aria-hidden="true">{mover && <Corazones />}</div>;
}

function Corazones() {
    const tandas = useTandas(tanda, 1200, 9000, 15_000, 16_000);
    return tandas.flatMap(({ id, v }) => v.map((c, i) => (
        <i key={`${id}-${i}`} data-c={c.c} data-plano={c.plano} style={{ "--x": `${c.x.toFixed(1)}vw`, "--w": `${c.w.toFixed(1)}vw`, "--d": `${c.d.toFixed(1)}s`, "--r": `${c.r.toFixed(1)}s`, "--s": `${c.s.toFixed(0)}px`, "--o": c.o.toFixed(2) } as CSSProperties} />
    )));
}
