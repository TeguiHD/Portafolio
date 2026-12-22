"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";

type Oyente = (seccion: HTMLElement | null) => void;

const Contexto = createContext<(f: Oyente) => () => void>(() => () => undefined);

/** La parada en que va el visitante (la más cercana al centro de la pantalla), o null. */
export function useSeccion(): HTMLElement | null {
    const suscribir = useContext(Contexto);
    const [seccion, setSeccion] = useState<HTMLElement | null>(null);
    useEffect(() => suscribir(setSeccion), [suscribir]);
    return seccion;
}

function seccionAlCentro(): HTMLElement | null {
    const medio = innerHeight / 2; let mejor: HTMLElement | null = null, dist = Infinity;
    for (const s of document.querySelectorAll<HTMLElement>("section[data-parada]")) {
        const b = s.getBoundingClientRect(), d = b.top <= medio && b.bottom >= medio ? 0 : Math.min(Math.abs(b.top - medio), Math.abs(b.bottom - medio));
        if (d < dist) { dist = d; mejor = s; }
    }
    return mejor;
}

/** El avance de lectura lo mueve el CSS (animation-timeline: scroll) sin pasar por JavaScript; donde no existe, va en --avance. */
const CON_AVANCE = typeof CSS !== "undefined" && CSS.supports("animation-timeline: scroll()");

/** Avisa a la barra y al recorrido qué parada está al centro de la pantalla. */
export function Secciones({ children }: { children: ReactNode }) {
    const oyentes = useRef(new Set<Oyente>()), ultima = useRef<HTMLElement | null>(null), evaluar = useRef<() => void>(() => undefined);
    const ruta = usePathname();
    const suscribir = useCallback((f: Oyente) => { oyentes.current.add(f); f(ultima.current); return () => { oyentes.current.delete(f); }; }, []);
    useEffect(() => {
        let pendiente = 0;
        const ya = () => {
            pendiente = 0;
            if (!CON_AVANCE) { const max = document.documentElement.scrollHeight - innerHeight; document.documentElement.style.setProperty("--avance", (max > 0 ? Math.min(1, scrollY / max) : 0).toFixed(3)); }
            const mejor = seccionAlCentro();
            if (mejor !== ultima.current) { ultima.current = mejor; for (const o of oyentes.current) o(mejor); }
        };
        const pedir = () => { pendiente ||= requestAnimationFrame(ya); };
        evaluar.current = pedir;
        addEventListener("scroll", pedir, { passive: true }); addEventListener("resize", pedir); pedir();
        return () => { removeEventListener("scroll", pedir); removeEventListener("resize", pedir); cancelAnimationFrame(pendiente); };
    }, []);
    // Al cambiar de página las secciones son otras: se vuelve a mirar cuál manda.
    useEffect(() => { evaluar.current(); }, [ruta]);
    return <Contexto.Provider value={suscribir}>{children}</Contexto.Provider>;
}
