"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import { proyecta } from "@/modules/mapa/mercator";
import { Lienzo, type Pintura } from "@/modules/mapa/pagina/lienzo";
import "@/modules/mapa/pagina/mapa.css";
import { acercamiento } from "@/lib/tools/ubicar/zona";
import { km, lunaSobre, pasoEn, ruta, sombraEn, type Eclipse, type Lugar, type Punto, type Ruta } from "./cuenta";

/** Recorre las vueltas del mundo que caben en la pantalla: el mapa se repite hacia los lados y las formas vienen de -180 a 180. */
function enCadaVuelta(m: Lienzo, con: (x: (lo: number) => number, y: (la: number) => number) => void): void {
    const e = m.escala, medio = m.w / 2 / e;
    for (let k = Math.floor(m.x - medio); k <= Math.floor(m.x + medio); k++) con((lo) => ((lo + 180) / 360 + k - m.x) * e + m.w / 2, (la) => (proyecta(la, 0)[1] - m.y) * e + m.h / 2);
}
type Trozos = readonly (readonly Punto[])[];
function traza(c: CanvasRenderingContext2D, trozos: Trozos, x: (lo: number) => number, y: (la: number) => number, cierra: boolean): void {
    for (const t of trozos) { t.forEach(([la, lo], i) => { if (i) c.lineTo(x(lo), y(la)); else c.moveTo(x(lo), y(la)); }); if (cierra) c.closePath(); }
}
const llena = (c: CanvasRenderingContext2D, m: Lienzo, trozos: Trozos, color: string) => { c.fillStyle = color; enCadaVuelta(m, (x, y) => { c.beginPath(); traza(c, trozos, x, y, true); c.fill("evenodd"); }); };
const raya = (c: CanvasRenderingContext2D, m: Lienzo, trozos: Trozos, color: string, ancho: number) => { c.strokeStyle = color; c.lineWidth = ancho; enCadaVuelta(m, (x, y) => { c.beginPath(); traza(c, trozos, x, y, false); c.stroke(); }); };

/** La franja completa, la sombra a esa hora y el lugar elegido. */
function pintura(e: Eclipse, franja: Ruta | null, l: Lugar, t: () => number): Pintura {
    return {
        bajo(c, m) {
            const ms = t(); c.save(); c.lineJoin = "round";
            if (e.de === "luna") {
                // Se oscurece la mitad de la Tierra que a esa hora no tiene la Luna en el cielo.
                const todo: Punto[] = [[85.05, -180], [85.05, 180], [-85.05, 180], [-85.05, -180]]; llena(c, m, [todo, ...lunaSobre(e, ms).trozos], "rgb(8 14 32 / .62)");
            } else {
                const s = sombraEn(e, ms);
                if (franja) { llena(c, m, franja.franja, "rgb(240 134 28 / .5)"); raya(c, m, [...franja.norte, ...franja.sur], "rgb(176 82 6 / .9)", 1.2); raya(c, m, franja.centro, "rgb(120 52 0 / .85)", 1.6); }
                if (s) { for (const p of s.penumbra) llena(c, m, p.trozos, "rgb(8 14 32 / .2)"); llena(c, m, s.umbra, s.clase === "total" ? "#05070d" : "#ffd98f"); }
                // De lejos la sombra entera mide menos que un punto: se marca su centro.
                if (s?.centro && s.clase) enCadaVuelta(m, (x, y) => { c.beginPath(); c.arc(x(s.centro!.lo), y(s.centro!.la), 6, 0, 7); c.fillStyle = s.clase === "total" ? "#05070d" : "#ffc65c"; c.fill(); c.lineWidth = 2; c.strokeStyle = "#fff"; c.stroke(); });
            }
            c.restore();
        },
        alto(c, m) { enCadaVuelta(m, (x, y) => { c.beginPath(); c.arc(x(l.lo), y(l.la), 7, 0, 7); c.fillStyle = "#14233b"; c.fill(); c.lineWidth = 3; c.strokeStyle = "#fff"; c.stroke(); }); },
    };
}
/** Qué parte del mundo mostrar: el lugar y la franja si pasa cerca; si no, el mundo. */
function encuadre(e: Eclipse, franja: Ruta | null, l: Lugar, lado: number): [la: number, lo: number, z: number] {
    if (e.de === "luna") return [0, l.lo, 0];
    const cerca = franja?.pasos.reduce<{ p: Lugar; d: number } | null>((a, p) => { const d = km(l, p); return !a || d < a.d ? { p, d } : a; }, null);
    if (cerca && cerca.d < 3200) { const lejos = Math.abs(cerca.p.lo - l.lo) < 180; return [(l.la + cerca.p.la) / 2, lejos ? (l.lo + cerca.p.lo) / 2 : l.lo, acercamiento((l.la + cerca.p.la) / 2, Math.max(620, cerca.d * 0.85), lado)]; }
    const p = pasoEn(e, e.maximo) ?? sombraEn(e, e.maximo)?.centro ?? l; return [Math.max(-45, Math.min(45, p.la)), p.lo, 1];
}

export default function MapaSombra({ e, l, t, dice, alTocar }: { e: Eclipse; l: Lugar; t: number; dice: string; alTocar: (la: number, lo: number) => void }) {
    const tela = useRef<HTMLCanvasElement>(null), mapa = useRef<Lienzo | null>(null), reloj = useRef(t), toca = useEffectEvent(alTocar);
    useEffect(() => {
        const m = new Lienzo(tela.current!, { centro: [-33, -71], zoom: 2, url: (parte, z, x, y) => `/api/mapa/mundo/${parte}/${z}/${x}/${y}.gz`, alTocar: (la, lo) => toca(la, lo), alPasar: () => { }, alMover: () => { }, alSeguir: () => { } });
        mapa.current = m; return () => { m.cierra(); mapa.current = null; };
    }, []);
    useEffect(() => {
        const m = mapa.current, c = tela.current; if (!m || !c) return;
        const franja = e.de === "sol" ? ruta(e) : null; m.capas = [pintura(e, franja, l, () => reloj.current)];
        m.va(...encuadre(e, franja, l, Math.min(c.clientWidth, c.clientHeight) || 340)); m.pinta();
    }, [e, l]);
    useEffect(() => { reloj.current = t; mapa.current?.pinta(); }, [t]);
    return (
        <>
            <canvas ref={tela} className="mp-tela" tabIndex={0} role="application" aria-label={`Mapa. ${dice} Flechas para moverse, más y menos para acercar.`} />
            <div className="mp-zoom"><button type="button" onClick={() => mapa.current?.acerca(1)} aria-label="Acercar">+</button><button type="button" onClick={() => mapa.current?.acerca(-1)} aria-label="Alejar">−</button></div>
            <div className="mp-pie"><p className="mp-osm"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a></p></div>
        </>
    );
}
