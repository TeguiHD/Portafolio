"use client";

import { useEffect, useRef } from "react";
import { Lienzo, type Pintura } from "@/modules/mapa/pagina/lienzo";
import "@/modules/mapa/pagina/mapa.css";
import { alcance, type Sismo } from "@/lib/tools/segundos/ondas";
import { acercamiento, borde } from "@/lib/tools/ubicar/zona";

export interface Lugar { n: string; la: number; lo: number }
/** `t`: segundos desde que partió, o `null` quieto: ahí se ven las marcas de cada 30 segundos de la onda fuerte. */
function ondas(q: Sismo, l: Lugar, t: () => number | null): Pintura {
    const traza = (c: CanvasRenderingContext2D, m: Lienzo, km: number) => { const [x] = m.aPantalla(q.la, q.lo), g = m.escala / 360; c.beginPath(); borde(q.la, q.lo, km, 72).forEach(([a, o], i) => { const y = m.aPantalla(a, q.lo)[1], px = x + (o - q.lo) * g; if (i) c.lineTo(px, y); else c.moveTo(px, y); }); c.closePath(); };
    // Hacia el poniente: ahí está el mar, y el número no tapa el nombre de una ciudad.
    const marca = (c: CanvasRenderingContext2D, m: Lienzo, t: string, la: number, lo: number) => { const [x, y] = m.aPantalla(la, lo); c.save(); c.textAlign = "center"; c.textBaseline = "middle"; c.font = `600 13px ${getComputedStyle(m.lienzo).fontFamily}`; c.lineWidth = 5; c.strokeStyle = m.colores.mar; c.strokeText(t, x, y); c.fillText(t, x, y); c.restore(); };
    return {
        alto(c, m) {
            const va = t(); c.lineJoin = "round"; c.strokeStyle = m.colores.marca; c.fillStyle = m.colores.marca;
            if (va === null) for (let s = 30; s <= 240; s += 30) { const k = alcance(q.s, s); if (!k || k >= 1000) continue; traza(c, m, k); c.globalAlpha = 0.55; c.lineWidth = 1; c.stroke(); c.globalAlpha = 1; marca(c, m, `${s} s`, ...borde(q.la, q.lo, k, 8)[6]!); }
            else {
                const p = alcance(q.p, va), s = alcance(q.s, va);
                if (p && p < 1000) { traza(c, m, p); c.setLineDash([6, 6]); c.lineWidth = 1.5; c.stroke(); c.setLineDash([]); }
                if (s && s < 1000) { traza(c, m, s); c.globalAlpha = 0.14; c.fill(); c.globalAlpha = 1; c.lineWidth = 3; c.stroke(); }
            }
            const [ex, ey] = m.aPantalla(q.la, q.lo), [lx, ly] = m.aPantalla(l.la, l.lo); c.lineWidth = 3; c.beginPath(); c.moveTo(ex - 6, ey - 6); c.lineTo(ex + 6, ey + 6); c.moveTo(ex + 6, ey - 6); c.lineTo(ex - 6, ey + 6); c.stroke();
            c.beginPath(); c.arc(lx, ly, 7, 0, 7); c.fill(); c.lineWidth = 2; c.strokeStyle = m.colores.tierra; c.stroke();
        },
    };
}
export function MapaOndas({ q, l, reloj, corre, dice }: { q: Sismo; l: Lugar; reloj: { current: number | null }; corre: boolean; dice: string }) {
    const tela = useRef<HTMLCanvasElement>(null), mapa = useRef<Lienzo | null>(null);
    useEffect(() => {
        const m = new Lienzo(tela.current!, { centro: [-30, -71], zoom: 3, url: (parte, z, x, y) => `/api/mapa/mundo/${parte}/${z}/${x}/${y}.gz`, alTocar: () => { }, alPasar: () => { }, alMover: () => { }, alSeguir: () => { } });
        mapa.current = m; return () => { m.cierra(); mapa.current = null; };
    }, []);
    useEffect(() => {
        const m = mapa.current, e = tela.current; if (!m || !e) return; m.capas = [ondas(q, l, () => reloj.current)];
        const la = (q.la + l.la) / 2, lejos = Math.max(120, Math.hypot((q.la - l.la) * 111, (q.lo - l.lo) * 95) * 0.75); m.va(la, (q.lo + l.lo) / 2, Math.min(7.5, acercamiento(la, lejos, Math.min(e.clientWidth, e.clientHeight) || 340))); m.pinta();
    }, [q, l, reloj]);
    // Solo se vuelve a pintar mientras las ondas avanzan.
    useEffect(() => { if (!corre) { mapa.current?.pinta(); return; } let cuadro = 0; const sigue = () => { mapa.current?.pinta(); cuadro = requestAnimationFrame(sigue); }; cuadro = requestAnimationFrame(sigue); return () => cancelAnimationFrame(cuadro); }, [corre]);
    return (
        <div className="mp mp-marco sg-mapa">
            <canvas ref={tela} className="mp-tela" tabIndex={0} role="application" aria-label={`Mapa. ${dice} Flechas para moverse, más y menos para acercar.`} />
            <div className="mp-zoom"><button type="button" onClick={() => mapa.current?.acerca(1)} aria-label="Acercar">+</button><button type="button" onClick={() => mapa.current?.acerca(-1)} aria-label="Alejar">−</button></div>
            <div className="mp-pie"><p className="mp-osm"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a></p></div>
        </div>
    );
}
