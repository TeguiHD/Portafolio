"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { azar, quieto, useBarra } from "../comun";
import "./navidad.css";

/**
 * Navidad: una guirnalda de ampolletas colgando de la barra y nieve lenta detrás del contenido.
 * Cada ampolleta se apaga al tocarla; si se apagan todas, vuelven a encenderse en cascada y cae una ráfaga de nieve.
 * Todo se anima con opacity y translate (lo hace el compositor); con movimiento reducido, la guirnalda queda quieta y
 * no nieva.
 */

const RAFAGA = "adornos:rafaga";
const COLORES = ["rojo", "oro", "verde", "turquesa"] as const;

export default function Navidad() {
    const barra = useBarra();
    const [mover] = useState(() => !quieto());
    return (
        <>
            {mover && <Nieve />}
            {barra && createPortal(<Guirnalda barra={barra} />, barra)}
        </>
    );
}

/** Una ampolleta cada ~46 px de barra, entre 8 y 26. */
const cuantas = (ancho: number) => Math.max(8, Math.min(26, Math.round((ancho - 44) / 46)));

function Guirnalda({ barra }: { barra: HTMLElement }) {
    const [n, setN] = useState(() => cuantas(barra.offsetWidth));
    const [apagadas, setApagadas] = useState<ReadonlySet<number>>(new Set());
    const [ola, setOla] = useState(false);
    /** Cada celebración es una ronda nueva: si llega otra en plena cascada, la guirnalda se vuelve a montar y parte de cero. */
    const [ronda, setRonda] = useState(0);

    // La barra cambia de ancho al recogerse en cápsula: las ampolletas van en porcentajes y siguen solas; solo se
    // recalcula cuántas caben (React no vuelve a pintar si el número no cambia).
    useEffect(() => {
        const ro = new ResizeObserver(() => setN(cuantas(barra.offsetWidth)));
        ro.observe(barra);
        return () => ro.disconnect();
    }, [barra]);

    // Todas apagadas (contando solo las que existen: si cambió cuántas caben, las de más no cuentan): un respiro, y se
    // encienden en cascada con una ráfaga de nieve. El fin de la cascada va en su propio efecto: vaciar `apagadas` limpia
    // este, y si el temporizador del fin viviera aquí se cancelaría y la guirnalda quedaría en celebración.
    useEffect(() => {
        let vivas = 0;
        for (const i of apagadas) if (i < n) vivas++;
        if (vivas < n) return;
        const a = setTimeout(() => { setApagadas(new Set()); setOla(true); setRonda((r) => r + 1); dispatchEvent(new Event(RAFAGA)); }, 450);
        return () => clearTimeout(a);
    }, [apagadas, n]);
    useEffect(() => {
        if (!ola) return;
        const b = setTimeout(() => setOla(false), n * 55 + 900);
        return () => clearTimeout(b);
    }, [ola, n, ronda]);

    const r = azar(n * 7 + 3);
    const cable = Array.from({ length: n }, (_, i) => `Q${i * 20 + 10} 17 ${(i + 1) * 20} 2`).join(" ");
    return (
        <div key={ronda} className={ola ? "guirnalda ola" : "guirnalda"} aria-hidden="true">
            <svg viewBox={`0 0 ${n * 20} 12`} preserveAspectRatio="none"><path d={`M0 2 ${cable}`} /></svg>
            {Array.from({ length: n }, (_, i) => {
                const estilo = { "--i": i, "--g": `${(r() * 16 - 8).toFixed(1)}deg`, "--d": `${(2.4 + r() * 1.4).toFixed(2)}s`, "--r": `${(-r() * 3).toFixed(2)}s`, left: `${((i + 0.5) / n) * 100}%` } as CSSProperties;
                return (
                    <span key={i} className="ampolleta" data-c={COLORES[i % COLORES.length]} data-apagada={apagadas.has(i) ? "" : undefined} style={estilo}
                        onPointerDown={() => setApagadas((s) => { const nuevo = new Set(s); if (nuevo.has(i)) nuevo.delete(i); else nuevo.add(i); return nuevo; })}>
                        <i />
                    </span>
                );
            })}
        </div>
    );
}

interface Copo { x: number; w: number; d: number; r: number; s: number; o: number }

function copos(cuantos: number, semilla: number, rafaga: boolean): Copo[] {
    const r = azar(semilla);
    return Array.from({ length: cuantos }, () => {
        const d = rafaga ? 7 + r() * 4 : 14 + r() * 12;
        return { x: r() * 100, w: r() * 12 - 6, d, r: rafaga ? r() * 2 : -r() * d, s: 2 + r() * 3, o: rafaga ? 0.45 + r() * 0.35 : 0.22 + r() * 0.38 };
    });
}

/** Nieve tenue detrás del contenido: pocos copos (28 en el computador, 14 en el celular), cada uno con su ritmo. */
function Nieve() {
    const [base] = useState(() => copos(innerWidth < 760 ? 14 : 28, 2026, false));
    const [rafaga, setRafaga] = useState<Copo[] | null>(null);
    useEffect(() => {
        let fin = 0;
        const caer = () => {
            setRafaga(copos(innerWidth < 760 ? 12 : 24, Date.now() % 1000, true));
            clearTimeout(fin); fin = window.setTimeout(() => setRafaga(null), 12_000);
        };
        addEventListener(RAFAGA, caer);
        return () => { removeEventListener(RAFAGA, caer); clearTimeout(fin); };
    }, []);
    return (
        <div className="nieve" aria-hidden="true">
            {[...base, ...(rafaga ?? [])].map((c, i) => (
                <i key={i} style={{ "--x": `${c.x.toFixed(1)}vw`, "--w": `${c.w.toFixed(1)}vw`, "--d": `${c.d.toFixed(1)}s`, "--r": `${c.r.toFixed(1)}s`, "--s": `${c.s.toFixed(1)}px`, "--o": c.o.toFixed(2) } as CSSProperties} />
            ))}
        </div>
    );
}
