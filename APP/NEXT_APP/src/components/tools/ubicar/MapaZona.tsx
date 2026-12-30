"use client";

import { useEffect, useRef } from "react";
import { Lienzo, type Pintura } from "@/modules/mapa/pagina/lienzo";
import "@/modules/mapa/pagina/mapa.css";
import type { Respuesta } from "@/lib/tools/ubicar/region";
import { acercamiento, borde } from "@/lib/tools/ubicar/zona";

function pintaZona({ la, lo, radio }: Respuesta): Pintura {
    const b = borde(la, lo, radio);
    return {
        alto(c, m) {
            const [x] = m.aPantalla(la, lo), g = m.escala / 360; c.beginPath();
            b.forEach(([a, o], i) => { const y = m.aPantalla(a, lo)[1], px = x + (o - lo) * g; if (i) c.lineTo(px, y); else c.moveTo(px, y); });
            c.closePath(); c.globalAlpha = 0.16; c.fillStyle = m.colores.marca; c.fill(); c.globalAlpha = 1; c.lineWidth = 2; c.strokeStyle = m.colores.marca; c.stroke();
        },
    };
}
/** La zona y nada más: un punto en el centro se leería como el lugar exacto. */
export function MapaZona({ zona, dice }: { zona: Respuesta; dice: string }) {
    const tela = useRef<HTMLCanvasElement>(null), mapa = useRef<Lienzo | null>(null);
    useEffect(() => {
        const m = new Lienzo(tela.current!, { centro: [0, 0], zoom: 1, url: (parte, z, x, y) => `/api/mapa/mundo/${parte}/${z}/${x}/${y}.gz`, alTocar: () => { }, alPasar: () => { }, alMover: () => { }, alSeguir: () => { } });
        mapa.current = m; return () => { m.cierra(); mapa.current = null; };
    }, []);
    useEffect(() => {
        const m = mapa.current, l = tela.current; if (!m || !l) return;
        m.capas = [pintaZona(zona)]; m.va(zona.la, zona.lo, acercamiento(zona.la, zona.radio, Math.min(l.clientWidth, l.clientHeight) || 320)); m.pinta();
    }, [zona]);
    return (
        <div className="mp mp-marco uf-mapa">
            <canvas ref={tela} className="mp-tela" tabIndex={0} role="application" aria-label={`Mapa. ${dice} Flechas para moverse, más y menos para acercar.`} />
            <div className="mp-zoom"><button type="button" onClick={() => mapa.current?.acerca(1)} aria-label="Acercar">+</button><button type="button" onClick={() => mapa.current?.acerca(-1)} aria-label="Alejar">−</button></div>
            <div className="mp-pie"><p className="mp-osm"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a></p></div>
        </div>
    );
}
