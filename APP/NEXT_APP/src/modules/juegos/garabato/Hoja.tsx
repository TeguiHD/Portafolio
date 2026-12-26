"use client";

import { useEffect, useImperativeHandle, useRef, useState, type PointerEvent, type RefObject } from "react";
import { ALTO, ANCHO, BORRA, COLORES, continua, DESHACE, empieza, GROSORES, NOMBRES_COLOR, pintar, TOPE, trazosDe } from "./trazos";

/** La hoja de papel. Los pasos del dibujo viven fuera (en `pasos`): aquí se agregan y se pintan, sin pasar por React en cada punto. */
export interface Mando { pintar(): void; foto(): string | null }
interface Props { pasos: RefObject<string[]>; mando: RefObject<Mando | null>; activa: boolean; color: number; grosor: number; alDibujar(): void; dice: string }
const SALTO = 5;

export function Hoja({ pasos, mando, activa, color, grosor, alDibujar, dice }: Props) {
    const lienzo = useRef<HTMLCanvasElement>(null), cuadro = useRef(0), lapiz = useRef<{ id: number; x: number; y: number } | null>(null);
    const dibujar = () => {
        cuadro.current = 0; const c = lienzo.current, g = c?.getContext("2d"); if (!c || !g) return;
        const w = Math.round(c.clientWidth * Math.min(2, devicePixelRatio || 1)); if (!w) return; if (c.width !== w) { c.width = w; c.height = Math.round((w * ALTO) / ANCHO); }
        g.setTransform(c.width / ANCHO, 0, 0, c.height / ALTO, 0, 0); g.fillStyle = "#fff"; g.fillRect(0, 0, ANCHO, ALTO); pintar(g, trazosDe(pasos.current));
    };
    const pedir = () => { cuadro.current ||= requestAnimationFrame(dibujar); };
    useImperativeHandle(mando, () => ({ pintar: pedir, foto: () => lienzo.current?.toDataURL("image/png") ?? null }));
    useEffect(() => { pedir(); const o = new ResizeObserver(pedir); o.observe(lienzo.current!); return () => { o.disconnect(); cancelAnimationFrame(cuadro.current); cuadro.current = 0; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al montar: dibujar lee todo de refs.
    }, []);
    useEffect(() => { if (!activa) lapiz.current = null; }, [activa]);

    const donde = (e: { clientX: number; clientY: number }) => { const r = lienzo.current!.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * ANCHO, y: ((e.clientY - r.top) / r.height) * ALTO }; };
    const sumar = (p: string) => { if (pasos.current.length >= TOPE) return; pasos.current = [...pasos.current, p]; };
    const baja = (e: PointerEvent<HTMLCanvasElement>) => { if (!activa || e.button || lapiz.current) return; e.preventDefault(); const q = donde(e); lapiz.current = { id: e.pointerId, ...q }; e.currentTarget.setPointerCapture(e.pointerId); sumar(empieza(color, grosor, q.x, q.y)); pedir(); alDibujar(); };
    const mueve = (e: PointerEvent<HTMLCanvasElement>) => {
        const l = lapiz.current; if (!l || l.id !== e.pointerId) return; const juntos = e.nativeEvent.getCoalescedEvents?.() ?? [], mas = pasos.current.slice();
        for (const ev of juntos.length ? juntos : [e.nativeEvent]) { const q = donde(ev); if (Math.hypot(q.x - l.x, q.y - l.y) < SALTO || mas.length >= TOPE) continue; l.x = q.x; l.y = q.y; mas.push(continua(q.x, q.y)); }
        if (mas.length > pasos.current.length) { pasos.current = mas; pedir(); }
    };
    const sube = (e: PointerEvent<HTMLCanvasElement>) => { if (lapiz.current?.id === e.pointerId) lapiz.current = null; };
    return <canvas ref={lienzo} className="gb-lienzo" width={ANCHO} height={ALTO} data-activa={activa || undefined} role="img" aria-label={dice} onPointerDown={baja} onPointerMove={mueve} onPointerUp={sube} onPointerCancel={sube} />;
}

/** El estuche: colores, grosor, deshacer y borrar. */
export function Estuche({ color, grosor, alColor, alGrosor, alPaso, vacia }: { color: number; grosor: number; alColor(c: number): void; alGrosor(g: number): void; alPaso(p: string): void; vacia: boolean }) {
    const [seguro, setSeguro] = useState(false);
    return (
        <>
            <div className="gb-colores" role="group" aria-label="Color">{COLORES.map((c, i) => <button key={c} type="button" className="gb-color" data-goma={i === COLORES.length - 1 || undefined} aria-pressed={i === color} aria-label={NOMBRES_COLOR[i]} title={NOMBRES_COLOR[i]} onClick={() => alColor(i)}><i style={{ background: c }}>{i === COLORES.length - 1 ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 15 8.500-9 7 6.500-7.500 8H8ZM8.500 10.500l7 6.500" /></svg> : null}</i></button>)}</div>
            <div className="gb-grosores" role="group" aria-label="Grosor">{GROSORES.map((g, i) => <button key={g} type="button" aria-pressed={i === grosor} aria-label={["Fino", "Medio", "Grueso"][i]} onClick={() => alGrosor(i)}><i style={{ width: 5 + i * 7, height: 5 + i * 7 }} /></button>)}</div>
            <div className="gb-acciones">
                <button type="button" onClick={() => alPaso(DESHACE)}>Deshacer</button>
                <button type="button" disabled={vacia} onBlur={() => setSeguro(false)} onClick={() => { if (seguro) alPaso(BORRA); setSeguro(!seguro); }}>{seguro ? "¿Borrar?" : "Borrar"}</button>
            </div>
        </>
    );
}
