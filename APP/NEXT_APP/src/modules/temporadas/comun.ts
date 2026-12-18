"use client";

import { useEffect, useState } from "react";
import { anioDe, TEMPORADAS, type Temporada } from "./calendario";

/** Se emite en `window` cada vez que cambia `data-temporada` (al apagar o encender los adornos). */
export const CAMBIO = "temporada:cambio";

const esTemporada = (v: string | undefined): v is Temporada => !!v && v in TEMPORADAS;

/** La temporada con adornos encendidos, o null. Se lee después de montar (el servidor no la sabe). */
export function useTemporada(): Temporada | null {
    const [t, setT] = useState<Temporada | null>(null);
    useEffect(() => {
        const leer = () => { const v = document.documentElement.dataset.temporada; setT(esTemporada(v) ? v : null); };
        leer();
        addEventListener(CAMBIO, leer);
        return () => removeEventListener(CAMBIO, leer);
    }, []);
    return t;
}

/** La temporada vigente aunque los adornos estén apagados, y si están encendidos. */
export function useVigente(): { vigente: Temporada; encendidos: boolean } | null {
    const [e, setE] = useState<{ vigente: Temporada; encendidos: boolean } | null>(null);
    useEffect(() => {
        const leer = () => {
            const d = document.documentElement.dataset;
            setE(esTemporada(d.temporadaVigente) ? { vigente: d.temporadaVigente, encendidos: !!d.temporada } : null);
        };
        leer();
        addEventListener(CAMBIO, leer);
        return () => removeEventListener(CAMBIO, leer);
    }, []);
    return e;
}

/** Apaga los adornos de esta temporada (por este año) o los vuelve a encender. */
export function cambiarAdornos(t: Temporada, encender: boolean): void {
    const raiz = document.documentElement;
    try {
        if (encender) localStorage.removeItem("adornos-apagados");
        else localStorage.setItem("adornos-apagados", `${t}-${anioDe()}`);
    } catch { /* sin almacenamiento: vale para esta página */ }
    if (encender) raiz.dataset.temporada = t; else delete raiz.dataset.temporada;
    dispatchEvent(new Event(CAMBIO));
}

/** El visitante pidió menos movimiento. */
export const quieto = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Llama a `f` cuando la página ya cargó y el hilo está libre (o a los 2 s, si algo externo se demora), como el motor de
 * partículas: los adornos nunca compiten con lo que se lee. Devuelve cómo cancelar.
 */
export function enReposo(f: () => void): () => void {
    let cancelado = false, espera = 0, idle = 0;
    const correr = () => { if (!cancelado) f(); };
    const listo = () => {
        removeEventListener("load", listo); clearTimeout(espera);
        if (typeof requestIdleCallback === "function") idle = requestIdleCallback(correr, { timeout: 1200 }); else espera = window.setTimeout(correr, 200);
    };
    if (document.readyState === "complete") listo();
    else { addEventListener("load", listo); espera = window.setTimeout(listo, 2000); }
    return () => {
        cancelado = true; removeEventListener("load", listo); clearTimeout(espera);
        if (idle) cancelIdleCallback(idle);
    };
}

/** La barra del sitio (`#nb`), para colgarle adornos con un portal. */
export function useBarra(): HTMLElement | null {
    const [b, setB] = useState<HTMLElement | null>(null);
    useEffect(() => { setB(document.getElementById("nb")); }, []);
    return b;
}

/** Azar con semilla: los adornos caen siempre igual en la misma pantalla (sin saltos entre visitas). */
export function azar(semilla: number): () => number {
    let s = semilla >>> 0;
    return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
