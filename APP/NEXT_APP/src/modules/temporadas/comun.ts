"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { MOVIMIENTO, sinMovimiento } from "@/lib/movimiento";
import { claveApagado, fechaDeChile, TEMPORADAS, type Temporada } from "./calendario";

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
        else localStorage.setItem("adornos-apagados", claveApagado(t, fechaDeChile(Date.now())));
    } catch { /* sin almacenamiento: vale para esta página */ }
    if (encender) raiz.dataset.temporada = t; else delete raiz.dataset.temporada;
    dispatchEvent(new Event(CAMBIO));
}

/** Nada debe moverse solo: el visitante pidió menos movimiento en su equipo o lo pausó desde el pie. */
export const quieto = () => sinMovimiento();

/**
 * Si los adornos pueden moverse, al día: al pausar desde el pie se desmonta lo que vuela (trineo, volantín, nieve) y no
 * sale otro; al reanudar vuelve.
 */
export function useMover(): boolean {
    const ruta = usePathname(), [mover, setMover] = useState(() => !quieto());
    useEffect(() => {
        const leer = () => setMover(!quieto());
        addEventListener(MOVIMIENTO, leer);
        return () => removeEventListener(MOVIMIENTO, leer);
    }, []);
    // Sobre un mapa con datos, una chispa parece un foco.
    return mover && ruta !== "/mapa" && ruta !== "/planeta";
}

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

/**
 * Tandas que aparecen cada cierto rato (corazones, murciélagos): la primera a los `primera` ms y las siguientes cada
 * `min`–`max` ms. Cada tanda vive `dura` ms y se quita sola. Con la pestaña oculta no se programa ninguna: al volver,
 * la siguiente llega a los 1,5 s. `crear` debe ser una función fija (de módulo) que arma la tanda a partir de una semilla.
 */
export function useTandas<T>(crear: (semilla: number) => T, primera: number, min: number, max: number, dura: number): { id: number; v: T }[] {
    const [tandas, setTandas] = useState<{ id: number; v: T }[]>([]);
    useEffect(() => {
        let n = 0, prox = 0;
        const vivas = new Set<number>();
        const programar = (ms: number) => { clearTimeout(prox); prox = window.setTimeout(lanzar, ms); };
        function lanzar() {
            if (document.hidden) return;
            const id = ++n;
            setTandas((t) => [...t, { id, v: crear(Date.now() + id) }]);
            const fin = window.setTimeout(() => { vivas.delete(fin); setTandas((t) => t.filter((x) => x.id !== id)); }, dura);
            vivas.add(fin);
            programar(min + Math.random() * (max - min));
        }
        const visible = () => { if (document.hidden) clearTimeout(prox); else programar(1500); };
        programar(primera);
        document.addEventListener("visibilitychange", visible);
        return () => { clearTimeout(prox); vivas.forEach((f) => clearTimeout(f)); document.removeEventListener("visibilitychange", visible); };
    }, [crear, primera, min, max, dura]);
    return tandas;
}

/**
 * Una sorpresa que pasa una sola vez por visita (por pestaña: se anota en sessionStorage con `clave`): a los `espera` ms
 * de cumplirse `activo`, dura `dura` ms y se quita. Si la pestaña está oculta en ese momento, no pasa (no se anota).
 */
export function useUnaVez(clave: string, espera: number, dura: number, activo: boolean): boolean {
    const [viva, setViva] = useState(false);
    useEffect(() => {
        if (!activo) return;
        try { if (sessionStorage.getItem(clave) === "1") return; } catch { /* sin almacenamiento: pasa igual */ }
        let fin = 0;
        const inicio = window.setTimeout(() => {
            if (document.hidden) return;
            try { sessionStorage.setItem(clave, "1"); } catch { /* idem */ }
            setViva(true);
            fin = window.setTimeout(() => setViva(false), dura);
        }, espera);
        return () => { clearTimeout(inicio); clearTimeout(fin); setViva(false); };
    }, [clave, espera, dura, activo]);
    return viva;
}
