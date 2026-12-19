"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { diaDeAdviento } from "../calendario";
import { azar, quieto, useBarra } from "../comun";
import { Horizonte } from "../Horizonte";
import { enCelular, repartir, varsDe, type Pieza, type Plano, type Rango } from "../planos";
import { Pueblito } from "./Pueblito";
import { REGALOS } from "./regalos";
import { RAFAGA, Trineo } from "./Trineo";
import "./navidad.css";

/**
 * Navidad: una guirnalda de ampolletas colgando de la barra, nieve en tres planos detrás del contenido y un pueblito
 * nevado en el horizonte del pie. Cada ampolleta se apaga al tocarla; si se apagan todas, vuelven a encenderse en
 * cascada, cae una ráfaga de nieve y pasa el trineo. La guirnalda cambia de secuencia cada rato, como un controlador de
 * luces de verdad, y una ampolleta dorada guarda el regalo del día (calendario de adviento, del 1 al 26).
 * Todo se anima con opacity y translate (lo hace el compositor); con movimiento reducido, la guirnalda queda quieta, no
 * nieva ni pasa el trineo, y el regalo sigue.
 */

const COLORES = ["rojo", "oro", "verde", "turquesa"] as const;
/** Secuencias de la guirnalda: titilar al azar, carrera de a tres, una marea que la recorre y pares que se alternan. */
const MODOS = ["titilar", "carrera", "marea", "alterna"] as const;
const CADA_MODO = 18_000;

export default function Navidad() {
    const barra = useBarra();
    const [mover] = useState(() => !quieto());
    const dia = useDiaDeAdviento();
    return (
        <>
            {mover && <Nieve />}
            {mover && <Trineo />}
            {barra && createPortal(<Guirnalda barra={barra} dia={dia} mover={mover} />, barra)}
            <Horizonte clase="pueblito">{(visible) => <Pueblito visible={visible} mover={mover} />}</Horizonte>
        </>
    );
}

/** El día del adviento según la fecha de Chile, revisado cada medio minuto: una pestaña abierta pasa sola al día siguiente. */
function useDiaDeAdviento(): number | null {
    const [dia, setDia] = useState<number | null>(() => diaDeAdviento());
    useEffect(() => {
        const id = setInterval(() => setDia(diaDeAdviento()), 30_000);
        return () => clearInterval(id);
    }, []);
    return dia;
}

/** Una ampolleta cada ~46 px de barra, entre 8 y 26. */
const cuantas = (ancho: number) => Math.max(8, Math.min(26, Math.round((ancho - 44) / 46)));
/** Sin Popover API (navegadores viejos) no hay regalo: la ampolleta dorada sería un botón que no abre nada. */
const hayPopover = () => typeof HTMLElement !== "undefined" && Object.hasOwn(HTMLElement.prototype, "popover");

function Guirnalda({ barra, dia, mover }: { barra: HTMLElement; dia: number | null; mover: boolean }) {
    const [n, setN] = useState(() => cuantas(barra.offsetWidth));
    const [apagadas, setApagadas] = useState<ReadonlySet<number>>(new Set());
    const [ola, setOla] = useState(false);
    /** Cada celebración es una ronda nueva: si llega otra en plena cascada, la guirnalda se vuelve a montar y parte de cero. */
    const [ronda, setRonda] = useState(0);
    const [modo, setModo] = useState(0);
    const [conRegalo] = useState(hayPopover);
    /** Dónde va la ampolleta dorada: cambia de lugar cada día. */
    const regalo = conRegalo && dia !== null && REGALOS[dia - 1] ? (dia * 7) % n : -1;

    // La barra cambia de ancho al recogerse en cápsula: las ampolletas van en porcentajes y siguen solas; solo se
    // recalcula cuántas caben (React no vuelve a pintar si el número no cambia).
    useEffect(() => {
        const ro = new ResizeObserver(() => setN(cuantas(barra.offsetWidth)));
        ro.observe(barra);
        return () => ro.disconnect();
    }, [barra]);

    // La secuencia cambia cada 18 s, solo con la pestaña a la vista (y nunca con movimiento reducido: ahí no hay animación).
    useEffect(() => {
        if (!mover) return;
        const id = setInterval(() => { if (!document.hidden) setModo((m) => (m + 1) % MODOS.length); }, CADA_MODO);
        return () => clearInterval(id);
    }, [mover]);

    // Todas apagadas (contando solo las que existen y sin la del regalo, que no se apaga): un respiro, y se encienden en
    // cascada con una ráfaga de nieve. El fin de la cascada va en su propio efecto: vaciar `apagadas` limpia este, y si el
    // temporizador del fin viviera aquí se cancelaría y la guirnalda quedaría en celebración.
    useEffect(() => {
        let vivas = 0;
        for (const i of apagadas) if (i < n && i !== regalo) vivas++;
        if (vivas < n - (regalo >= 0 ? 1 : 0)) return;
        const a = setTimeout(() => { setApagadas(new Set()); setOla(true); setRonda((r) => r + 1); dispatchEvent(new Event(RAFAGA)); }, 450);
        return () => clearTimeout(a);
    }, [apagadas, n, regalo]);
    useEffect(() => {
        if (!ola) return;
        const b = setTimeout(() => setOla(false), n * 55 + 900);
        return () => clearTimeout(b);
    }, [ola, n, ronda]);

    const r = azar(n * 7 + 3);
    const cable = Array.from({ length: n }, (_, i) => `Q${i * 20 + 10} 17 ${(i + 1) * 20} 2`).join(" ");
    return (
        <div key={ronda} className={ola ? "guirnalda ola" : "guirnalda"} data-modo={MODOS[modo]}>
            <svg viewBox={`0 0 ${n * 20} 12`} preserveAspectRatio="none" aria-hidden="true"><path d={`M0 2 ${cable}`} /></svg>
            {Array.from({ length: n }, (_, i) => {
                const estilo = {
                    "--i": i, "--k": i % 3, "--p": i % 2, "--g": `${(r() * 16 - 8).toFixed(1)}deg`, "--d": `${(2.4 + r() * 1.4).toFixed(2)}s`,
                    "--r": `${(-r() * 3).toFixed(2)}s`, left: `${((i + 0.5) / n) * 100}%`,
                } as CSSProperties;
                if (i === regalo && dia !== null) return <AmpolletaRegalo key={`regalo-${dia}`} dia={dia} estilo={estilo} />;
                return (
                    <span key={i} className="ampolleta" aria-hidden="true" data-c={COLORES[i % COLORES.length]} data-apagada={apagadas.has(i) ? "" : undefined} style={estilo}
                        onPointerDown={() => setApagadas((s) => { const nuevo = new Set(s); if (nuevo.has(i)) nuevo.delete(i); else nuevo.add(i); return nuevo; })}>
                        <i />
                    </span>
                );
            })}
        </div>
    );
}

/**
 * La ampolleta dorada del día: un botón de verdad que abre el regalo en un popover (se cierra con Escape, tocando fuera
 * o al seguir el enlace). El popover va en el <body>: dentro de la barra heredaría su visibilidad al esconderse.
 */
function AmpolletaRegalo({ dia, estilo }: { dia: number; estilo: CSSProperties }) {
    const [abierto, setAbierto] = useState(false);
    const pop = useRef<HTMLDivElement>(null);
    const regalo = REGALOS[dia - 1];
    useEffect(() => {
        const el = pop.current;
        if (!el) return;
        const cambio = (e: Event) => { if ((e as ToggleEvent).newState === "open") setAbierto(true); };
        el.addEventListener("toggle", cambio);
        return () => el.removeEventListener("toggle", cambio);
    }, []);
    const cerrar = () => { try { pop.current?.hidePopover(); } catch { /* ya estaba cerrado */ } };
    return (
        <>
            <button type="button" className="regalo" popoverTarget="regalo-del-dia" aria-label={`Regalo del día ${dia}`} data-abierto={abierto ? "" : undefined} style={estilo}>
                <i />
            </button>
            {createPortal(
                <div ref={pop} id="regalo-del-dia" popover="auto" className="regalo-pop" aria-label={`Regalo del ${dia} de diciembre`}>
                    <p className="regalo-fecha">{dia} de diciembre</p>
                    <p className="regalo-texto">{regalo.texto}</p>
                    {regalo.href === "/escritorio"
                        ? <a className="regalo-ir" href={regalo.href}>{regalo.enlace}</a>
                        : <Link className="regalo-ir" href={regalo.href} onClick={cerrar}>{regalo.enlace}</Link>}
                </div>,
                document.body,
            )}
        </>
    );
}

/** Cada plano con su tamaño, su ritmo y su brillo: lo lejano es chico, lento y tenue; lo cercano, grande y escaso. */
const PLANOS: Record<Plano, Rango> = {
    lejos: { s: [1.4, 2.4], d: [26, 36], o: [0.16, 0.32], w: 4 },
    medio: { s: [2.6, 4], d: [16, 22], o: [0.3, 0.5], w: 8 },
    cerca: { s: [5.5, 8.5], d: [9, 13], o: [0.42, 0.66], w: 16 },
};

/** Nieve tenue detrás del contenido, en tres planos: 32 copos en el computador y 16 en el celular. */
function Nieve() {
    const [base] = useState(() => repartir(enCelular() ? { lejos: 8, medio: 5, cerca: 3 } : { lejos: 16, medio: 10, cerca: 6 }, PLANOS, 2026));
    const [rafaga, setRafaga] = useState<Pieza[] | null>(null);
    useEffect(() => {
        let fin = 0;
        const caer = () => {
            setRafaga(repartir(enCelular() ? { lejos: 4, medio: 5, cerca: 3 } : { lejos: 8, medio: 10, cerca: 6 }, PLANOS, Date.now() % 1000, true));
            clearTimeout(fin); fin = window.setTimeout(() => setRafaga(null), 12_000);
        };
        addEventListener(RAFAGA, caer);
        return () => { removeEventListener(RAFAGA, caer); clearTimeout(fin); };
    }, []);
    return (
        <div className="nieve" aria-hidden="true">
            {[...base, ...(rafaga ?? [])].map((c, i) => (
                <i key={i} data-plano={c.plano} style={varsDe(c) as CSSProperties} />
            ))}
        </div>
    );
}
