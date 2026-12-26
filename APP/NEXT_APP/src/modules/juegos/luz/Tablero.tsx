"use client";

import { useEffect, useState } from "react";
import { sinMovimiento } from "@/lib/movimiento";
import { Destellos, DibujoAparato, escrito, nombreSigno, Signo } from "./dibujos";
import { listo, ordenDeSignos, VOLTAJES, type Avance, type Manual, type Modulo, type Tablero as Datos } from "./motor";

/** Cómo se llama cada parte, y qué tiene que decir quien la mira. */
export const PARTES = {
    tapones: { nombre: "Tapones", dile: "Di en qué termina el medidor y qué dibujos ves. Sube solo los que te digan." },
    cables: { nombre: "Cables", dile: "Lee los colores de izquierda a derecha y di en qué termina el medidor. Corta uno solo." },
    citofono: { nombre: "Citófono", dile: "Di qué palabra muestra la pantalla y cómo se escribe. Aprieta la que te respondan." },
    simbolos: { nombre: "Signos", dile: "Describe los cuatro signos. Apriétalos en el orden que te digan." },
    testigo: { nombre: "Luz testigo", dile: "Di cómo son los cuatro destellos, largos o cortos. Fija el voltaje que te digan." },
} as const;

/** La luz que destella: medio segundo la corta y uno y medio la larga, con una pausa larga antes de repetir. */
function Testigo({ destellos }: { destellos: readonly number[] }) {
    const [va, setVa] = useState(-1), [quieta, setQuieta] = useState(false);
    useEffect(() => {
        if (sinMovimiento()) { const id = requestAnimationFrame(() => setQuieta(true)); return () => cancelAnimationFrame(id); }
        let id = 0, i = -1;
        const paso = () => { i++; if (i < destellos.length) { setVa(i); id = window.setTimeout(() => { setVa(-1 - i - 1); id = window.setTimeout(paso, 500); }, destellos[i] ? 1400 : 420); } else { setVa(-1); i = -1; id = window.setTimeout(paso, 1700); } };
        id = window.setTimeout(paso, 600); return () => clearTimeout(id);
    }, [destellos]);
    // Mientras destella se van anotando debajo: sirve para quien no alcanzó a contarlos.
    const van = quieta ? destellos.length : va >= 0 ? va + 1 : va < -1 ? -va - 1 : 0;
    return (
        <div className="lz-foco">
            <span className="lz-lampara" data-on={va >= 0 || quieta || undefined} aria-hidden="true" />
            <span className="lz-anotados" role="img" aria-label={`Destellos: ${escrito(destellos)}`}><Destellos de={destellos.slice(0, van)} /></span>
        </div>
    );
}

interface Props { t: Datos; manual: Manual; avance: Avance; activo: boolean; alTocar(modulo: number, cual: number): void }
function Cuerpo({ m, i, a, hecho, p }: { m: Modulo; i: number; a: number; hecho: boolean; p: Props }) {
    const quieto = !p.activo || hecho, tocar = (c: number) => { if (!quieto) p.alTocar(i, c); };
    if (m.tipo === "tapones") return (
        <div className="lz-tapones">{m.aparatos.map((x, c) => { const arriba = ((a >> c) & 1) === 1; return (
            <button key={x} type="button" data-arriba={arriba || undefined} aria-pressed={arriba} aria-label={`Tapón: ${x}`} disabled={quieto || arriba} onClick={() => tocar(c)}><DibujoAparato de={x} /><i aria-hidden="true" /></button>
        ); })}</div>
    );
    if (m.tipo === "cables") return (
        <div className="lz-cables">{m.colores.map((x, c) => { const cortado = ((a >> c) & 1) === 1; return (
            <button key={c} type="button" data-color={x} data-cortado={cortado || undefined} disabled={quieto || cortado} aria-label={`Cable ${c + 1}, ${x}${cortado ? ", cortado" : ""}`} onClick={() => tocar(c)}>
                <svg viewBox="0 0 40 120" preserveAspectRatio="none" aria-hidden="true">{cortado ? <><path d="M20 0c0 18-6 24-4 44" /><path d="M20 120c0-20 7-24 5-42" /></> : <path d={c % 2 ? "M20 0c0 34-9 40-3 62s6 30 3 58" : "M20 0c0 30 10 42 3 62s-6 32-3 58"} />}</svg><span aria-hidden="true">{x}</span>
            </button>
        ); })}</div>
    );
    if (m.tipo === "citofono") { const e = m.etapas[Math.min(a, m.etapas.length - 1)]!; return (
        <div className="lz-citofono">
            <output aria-live="off">{hecho ? "Listo" : e.pantalla}</output>
            <p className="lz-etapas" role="img" aria-label={`Van ${a} de ${m.etapas.length}`}>{m.etapas.map((_, k) => <i key={k} data-hay={k < a || undefined} />)}</p>
            <div>{e.botones.map((b, c) => <button key={`${a}${b}`} type="button" disabled={quieto} onClick={() => tocar(c)}>{b}</button>)}</div>
        </div>
    ); }
    if (m.tipo === "simbolos") { const orden = ordenDeSignos(p.manual.simbolos, m.signos)!; return (
        <div className="lz-signos">{m.signos.map((s, c) => { const va = orden.indexOf(s) < a; return <button key={s} type="button" data-hay={va || undefined} aria-pressed={va} disabled={quieto || va} aria-label={nombreSigno(s)} onClick={() => tocar(c)}><Signo de={s} /></button>; })}</div>
    ); }
    return <div className="lz-testigo"><Testigo destellos={m.destellos} /><div>{VOLTAJES.map((v, c) => <button key={v} type="button" disabled={quieto} onClick={() => tocar(c)}>{v}<small> V</small></button>)}</div></div>;
}

/** Lo que ve quien está frente al tablero. */
export function Tablero(p: Props) {
    const { t, manual, avance } = p;
    return (
        <div className="lz-tablero" role="region" aria-label="El tablero">
            <p className="lz-medidor"><span>Medidor</span> <output aria-label={`Medidor ${t.medidor.split("").join(" ")}`}>{[...t.medidor].map((d, i) => <b key={i}>{d}</b>)}</output></p>
            <div className="lz-modulos" data-cuantos={t.modulos.length}>
                {t.modulos.map((m, i) => { const hecho = listo(m, avance[i] ?? 0, t, manual); return (
                    <div key={m.tipo} className="lz-modulo" role="group" aria-label={PARTES[m.tipo].nombre} data-listo={hecho || undefined}>
                        <h3>{PARTES[m.tipo].nombre}<span className="lz-piloto" role="img" aria-label={hecho ? "Listo" : "Falta"} /></h3>
                        <Cuerpo m={m} i={i} a={avance[i] ?? 0} hecho={hecho} p={p} />
                        <p className="lz-dile">{hecho ? "Listo." : PARTES[m.tipo].dile}</p>
                    </div>
                ); })}
            </div>
        </div>
    );
}
