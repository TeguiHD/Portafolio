"use client";

import { useEffect, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { sinCortes } from "@/lib/sin-cortes";
import type { Periodo } from "../lector/lector";
import { enEsteAnio, periodo, type Dicho, type Tira } from "../tiras";
import { Grafico, Limites, xDe, type Eje } from "./Grafico";

/** Lo que se abre bajo una línea: qué cambió, año por año, y cuánto creerle. */
export function Detalle({ tira: t, dicho: d, eje, epocas: [antes, despues], avisos, children }: { tira: Tira; dicho: Dicho; eje: Eje; epocas: [Periodo, Periodo]; avisos: readonly string[]; children?: ReactNode }) {
    const caja = useRef<HTMLDivElement>(null), dedo = useRef<[number, number] | null>(null), [ancho, setAncho] = useState(0), [anio, setAnio] = useState<number | null>(null);
    useEffect(() => { const o = new ResizeObserver(([e]) => setAncho(Math.floor(e!.contentRect.width))); o.observe(caja.current!); return () => o.disconnect(); }, []);
    const senala = (e: MouseEvent) => { const r = caja.current!.getBoundingClientRect(), k = Math.floor(((e.clientX - r.left) / r.width) * (eje.a - eje.de + 1)); if (k >= 0 && k <= eje.a - eje.de) setAnio(eje.de + k); };
    // Con el dedo, de lado lee los años; hacia abajo, baja la página.
    const mueve = (e: PointerEvent) => { if (e.pointerType === "mouse") { senala(e); return; } const [x, y] = dedo.current ?? [e.clientX, e.clientY], dx = Math.abs(e.clientX - x); if (dx > 8 && dx > Math.abs(e.clientY - y)) senala(e); };
    const total = eje.a - eje.de + 1, cada = [10, 20, 25, 50].find((n) => (n * ancho) / total >= 46) ?? 50, marcas: number[] = [], [x1, x2] = d.usa ?? [antes, despues];
    for (let a = Math.ceil(eje.de / cada) * cada; a <= eje.a; a += cada) marcas.push(a);
    return (
        <>
            <p>{sinCortes(`${d.grande}.${d.chico && ` ${d.chico}`}`)}</p>
            <p className="pl-lapsos">{anio ? <b>{anio}: {enEsteAnio(t, anio)}</b> : d.usa && <>{t.id !== "pozos" && <span data-cual="antes">{periodo(x1)}</span>}<span data-cual="despues">{periodo(x2)}</span></>}</p>
            <div className="pl-anios" onPointerDown={(e) => { dedo.current = [e.clientX, e.clientY]; }} onPointerMove={mueve} onClick={senala} onPointerLeave={(e) => { if (e.pointerType === "mouse") setAnio(null); }}>
                <div ref={caja} className="pl-dibujo">{ancho > 0 && <Grafico tira={t} eje={eje} ancho={ancho} usa={d.usa} desde={d.desde} />}{anio !== null && ancho > 0 && <i style={{ left: xDe(eje, ancho, anio) }} />}</div>
                <Limites tira={t} eje={eje} />
                <div className="pl-eje" aria-hidden="true">{ancho > 0 && marcas.map((a) => <span key={a} style={{ left: xDe(eje, ancho, a) }}>{a}</span>)}</div>
            </div>
            <label className="pl-anio">Año que se lee <input type="range" min={eje.de} max={eje.a} value={anio ?? eje.a} onChange={(e) => setAnio(Number(e.target.value))} aria-valuetext={anio ? `${anio}: ${enEsteAnio(t, anio)}` : undefined} /></label>
            {children}
            <details className="pl-creer"><summary>{sinCortes(t.origen)}. Cuánto creerle</summary><ul>{avisos.map((a) => <li key={a}>{sinCortes(a)}</li>)}</ul></details>
        </>
    );
}
