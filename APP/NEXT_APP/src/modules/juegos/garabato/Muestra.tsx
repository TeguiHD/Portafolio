"use client";

import { useEffect, useRef } from "react";
import { sinMovimiento } from "@/lib/movimiento";
import { continua, empieza, pintar, trazosDe } from "./trazos";

/** Un caracol hecho con el mismo lápiz del juego: color, grosor y puntos de cada trazo. */
const espiral = Array.from({ length: 112 }, (_, i) => { const a = i * 0.155 + 0.9, r = 10 + i * 1.37 + Math.sin(i * 0.9) * 1.6; return [590 + Math.cos(a) * r, 258 + Math.sin(a) * r * 0.96]; });
const CARACOL = ([
    [9, 1, espiral],
    [0, 1, [[806, 430], [748, 436], [640, 432], [520, 437], [410, 432], [330, 424], [272, 392], [238, 338], [222, 276], [228, 226], [256, 198], [292, 206], [312, 244], [322, 300], [346, 346], [392, 374], [444, 384]]],
    [0, 1, [[246, 200], [232, 160], [214, 118]]], [0, 1, [[284, 200], [292, 156], [308, 116]]], [0, 2, [[212, 108]]], [0, 2, [[311, 105]]],
    [2, 1, [[252, 268], [262, 283], [279, 284], [291, 271]]],
    [5, 1, [[150, 462], [168, 424], [182, 464], [204, 418], [214, 464]]], [5, 1, [[822, 464], [838, 422], [852, 462], [876, 416], [884, 464]]],
] as [number, number, number[][]][]).flatMap(([color, grosor, puntos]) => puntos.map(([x, y], i) => (i ? continua(x!, y!) : empieza(color, grosor, x!, y!))));

/** El pedazo de hoja que ocupa: así el dibujo llena su fila, sea cual sea el tamaño. */
const X = 130, Y = 72, LARGO = 780, ALTURA = 412;

/** Lo que recibe a quien llega: un dibujo a medio adivinar, que se traza una vez. Es adorno; lo que hay que hacer lo dice el botón. */
export function Muestra() {
    const lienzo = useRef<HTMLCanvasElement>(null);
    useEffect(() => {
        const c = lienzo.current!, g = c.getContext("2d"); if (!g) return;
        let cuadro = 0, desde = 0, van = sinMovimiento() ? CARACOL.length : 0;
        const pinta = () => { const w = Math.round(c.clientWidth * Math.min(2, devicePixelRatio || 1)); if (!w) return; if (c.width !== w) { c.width = w; c.height = Math.round((w * ALTURA) / LARGO); } const k = c.width / LARGO; g.setTransform(k, 0, 0, k, -X * k, -Y * k); g.clearRect(X, Y, LARGO, ALTURA); pintar(g, trazosDe(CARACOL.slice(0, van))); };
        const sigue = (t: number) => { desde ||= t; van = Math.min(CARACOL.length, Math.ceil(((t - desde) / 1900) * CARACOL.length)); pinta(); if (van < CARACOL.length) cuadro = requestAnimationFrame(sigue); };
        if (van) pinta(); else cuadro = requestAnimationFrame(sigue);
        const o = new ResizeObserver(pinta); o.observe(c);
        return () => { cancelAnimationFrame(cuadro); o.disconnect(); };
    }, []);
    return <><canvas ref={lienzo} className="gb-muestra" width={LARGO} height={ALTURA} aria-hidden="true" /><p className="gb-palabra gb-pista" aria-hidden="true"><span>{[..."c_r_c_l"].map((l, i) => <i key={i} data-hay={l !== "_" || undefined}>{l === "_" ? "" : l}</i>)}</span></p></>;
}
