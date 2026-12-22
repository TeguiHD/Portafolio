"use client";

import { useEffect, useMemo, useRef, type CSSProperties } from "react";
import { sinMovimiento, MOVIMIENTO } from "@/lib/movimiento";
import { ABIERTA, APRETADA, ENTRE, anchoLetra } from "./ancho";
import "./letrero.css";

const sinEntre = (l: string, a: number) => anchoLetra(l, a) - ENTRE;
/** Abre las letras según `peso` (0 a 1 cada una) sin que cambie el largo total. */
function acomodar(letras: string[], peso: number[], em: number): number[] {
    const con = (k: number) => peso.map((p) => Math.min(ABIERTA, Math.max(APRETADA, k + p * 63)));
    let a: number = -10, b: number = ABIERTA;
    for (let i = 0; i < 16; i++) { const m = (a + b) / 2, s = con(m).reduce((t, v, j) => t + sinEntre(letras[j]!, v), 0); if (s < em) a = m; else b = m; }
    return con((a + b) / 2);
}

/**
 * Una palabra de lado a lado cuyas letras se abren bajo el cursor o el dedo y se aprietan a los costados: el largo total no
 * cambia. Sola, una onda la recorre despacio mientras está a la vista. Con «menos movimiento» queda quieta.
 */
export function Rotulo({ texto, className = "" }: { texto: string; className?: string }) {
    const caja = useRef<HTMLDivElement>(null);
    const letras = useMemo(() => [...texto], [texto]);
    const em = useMemo(() => letras.reduce((s, l) => s + sinEntre(l, 88), 0), [letras]);
    const parejas = useMemo(() => acomodar(letras, letras.map(() => 0), em), [letras, em]);

    useEffect(() => {
        const c = caja.current; if (!c) return;
        const nodos = [...c.querySelectorAll<HTMLElement>("i")], puestas = parejas.map(Math.round);
        let x: number | null = null, foco = 0.5, fuerza = 0, cuadro = 0, visible = false, antes = 0;
        const pinta = (t: number) => {
            cuadro = 0;
            if (!visible || document.hidden) return;
            const quieta = sinMovimiento();
            if (quieta && x === null) { nodos.forEach((n, i) => { puestas[i] = Math.round(parejas[i]!); n.style.setProperty("--a", `${puestas[i]}%`); }); return; }
            const dt = Math.min(0.05, (t - antes) / 1000 || 0.016); antes = t;
            const destino = x ?? 0.5 + 0.62 * Math.sin(t / 2600), meta = x === null ? 0.55 : 1;
            const k = quieta ? 1 : 1 - Math.exp(-dt * (x === null ? 2.4 : 9));
            foco += (destino - foco) * k; fuerza += (meta - fuerza) * k;
            const n = nodos.length, peso = nodos.map((_, i) => fuerza * Math.exp(-(((i + 0.5) / n - foco) ** 2) / 0.022));
            acomodar(letras, peso, em).forEach((v, i) => { const r = Math.round(v * 2) / 2; if (r !== puestas[i]) { puestas[i] = r; nodos[i]!.style.setProperty("--a", `${r}%`); } });
            if (!quieta) pedir();
        };
        const pedir = () => { cuadro ||= requestAnimationFrame(pinta); };
        const mueve = (e: PointerEvent) => { const b = c.getBoundingClientRect(); x = (e.clientX - b.left) / b.width; pedir(); };
        const sale = () => { x = null; pedir(); };
        const ojo = new IntersectionObserver((es) => { visible = es[es.length - 1]!.isIntersecting; if (visible) pedir(); });
        ojo.observe(c);
        c.addEventListener("pointermove", mueve, { passive: true }); c.addEventListener("pointerdown", mueve, { passive: true });
        for (const s of ["pointerleave", "pointerup", "pointercancel"] as const) c.addEventListener(s, sale);
        addEventListener(MOVIMIENTO, pedir); document.addEventListener("visibilitychange", pedir);
        return () => { ojo.disconnect(); cancelAnimationFrame(cuadro); removeEventListener(MOVIMIENTO, pedir); document.removeEventListener("visibilitychange", pedir); };
    }, [letras, em, parejas]);

    return (
        <div className={`rotulo ${className}`} ref={caja} aria-hidden="true" style={{ "--em": Math.round(em * 1000) / 1000 } as CSSProperties}>
            <span>{letras.map((l, i) => <i key={i} style={{ "--a": `${Math.round(parejas[i]!)}%` } as CSSProperties}>{l}</i>)}</span>
        </div>
    );
}
