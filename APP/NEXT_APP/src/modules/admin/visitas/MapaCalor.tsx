"use client";

import { useEffect, useRef, useState } from "react";
import { MARCO_MAPA } from "@/modules/medidas/propio";
import type { Punto } from "./datos";

/** El tamaño con que se abre la página en el marco, según el equipo. */
const PANTALLA: Record<string, [ancho: number, alto: number]> = { celular: [390, 780], tableta: [820, 1100], computador: [1280, 800] };
const RADIO = 26;

/**
 * La página de verdad, abierta en un marco del mismo sitio, y encima los toques. Cada punto se busca por su elemento en cada
 * cuadro que cambia algo: así acompaña a las escenas que se quedan fijas, al tema y a la temporada. Un elemento que ya no existe
 * (la página cambió) no se dibuja, y se dice cuántos quedaron fuera.
 */
export function MapaCalor({ ruta, equipo, puntos, nombre }: { ruta: string; equipo: string; puntos: Punto[]; nombre: string }) {
    const caja = useRef<HTMLDivElement>(null), marco = useRef<HTMLIFrameElement>(null), lienzo = useRef<HTMLCanvasElement>(null);
    const [w, h] = PANTALLA[equipo] ?? PANTALLA.computador!, [zoom, setZoom] = useState(0), [perdidos, setPerdidos] = useState(0), [lista, setLista] = useState(false);

    useEffect(() => {
        const c = caja.current; if (!c) return;
        const o = new ResizeObserver(() => setZoom(Math.min(1, c.clientWidth / w)));
        o.observe(c); return () => o.disconnect();
    }, [w]);

    useEffect(() => {
        const m = marco.current, l = lienzo.current; if (!m || !l || !lista) return;
        const v = m.contentWindow, doc = m.contentDocument, ctx = l.getContext("2d", { willReadFrequently: true }); if (!v || !doc || !ctx) return;
        l.width = w; l.height = h;
        const por = Map.groupBy(puntos, (p) => p.o), max = Math.max(1, ...puntos.map((p) => p.n));
        // Una gota gris por punto: se suman y después la suma se pinta de un solo color, más lleno donde hay más.
        const gota = document.createElement("canvas"); gota.width = gota.height = RADIO * 2;
        const g = gota.getContext("2d")!, r = g.createRadialGradient(RADIO, RADIO, 0, RADIO, RADIO, RADIO); r.addColorStop(0, "rgb(0 0 0 / 1)"); r.addColorStop(1, "rgb(0 0 0 / 0)"); g.fillStyle = r; g.fillRect(0, 0, RADIO * 2, RADIO * 2);
        const hallar = (o: string): Element | null => { try { return doc.querySelector(o); } catch { return null; } };

        let pendiente = 0, antes = "";
        const dibujar = () => {
            pendiente = 0;
            let fuera = 0; const sitios: [number, number, number][] = [];
            for (const [o, ps] of por) {
                const el = hallar(o); if (!el) { for (const p of ps) fuera += p.n; continue; }
                const b = el.getBoundingClientRect(); if (b.bottom < -RADIO || b.top > h + RADIO || !b.width || !(el as HTMLElement).checkVisibility?.({ opacityProperty: true, visibilityProperty: true })) continue;
                for (const p of ps) sitios.push([b.left + (p.x ?? 0.5) * b.width, b.top + (p.y ?? 0.5) * b.height, p.n]);
            }
            setPerdidos(fuera);
            const firma = sitios.map(([x, y]) => `${x | 0},${y | 0}`).join(";"); if (firma === antes) return;
            antes = firma; ctx.clearRect(0, 0, w, h);
            if (!sitios.length) return;
            for (const [x, y, n] of sitios) { ctx.globalAlpha = 0.18 + 0.62 * Math.sqrt(n / max); ctx.drawImage(gota, x - RADIO, y - RADIO); }
            ctx.globalAlpha = 1;
            const img = ctx.getImageData(0, 0, w, h), d = img.data;
            for (let i = 0; i < d.length; i += 4) { const a = d[i + 3]!; if (a) { d[i] = 225; d[i + 1] = 29; d[i + 2] = 116; d[i + 3] = Math.min(235, a * 1.05); } }
            ctx.putImageData(img, 0, 0);
        };
        const pedir = () => { pendiente ||= requestAnimationFrame(dibujar); };
        v.addEventListener("scroll", pedir, { passive: true }); const reloj = setInterval(pedir, 600); pedir();
        return () => { v.removeEventListener("scroll", pedir); clearInterval(reloj); cancelAnimationFrame(pendiente); };
    }, [puntos, w, h, lista]);

    return (
        <div>
            <div ref={caja} className="vi-marco" style={{ blockSize: h * zoom }}>
                <div style={{ inlineSize: w, blockSize: h, transform: `scale(${zoom})` }}>
                    {zoom ? <iframe ref={marco} src={ruta} name={MARCO_MAPA} title={`${nombre}, tal como se ve en este equipo`} onLoad={() => setLista(true)} /> : null}
                    <canvas ref={lienzo} aria-hidden="true" />
                </div>
            </div>
            <p className="vi-leyenda"><span>Pocos toques</span><i aria-hidden="true" /><span>Muchos</span></p>
            {perdidos ? <p className="m-0 mt-1 text-[13px] text-[var(--mut)]">{perdidos.toLocaleString("es-CL")} toques fueron en cosas que ya cambiaron o aún no aparecen en la página.</p> : null}
        </div>
    );
}
