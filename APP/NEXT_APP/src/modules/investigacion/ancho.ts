"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Ancho real, en píxeles CSS, del elemento al que se pega `ref`. Los gráficos lo usan como ancho del viewBox: así una unidad
 * es un píxel y la letra mide lo mismo en un teléfono que en un escritorio, en vez de achicarse con el dibujo.
 * Antes de medir (en el servidor y en la primera pintura) vale `inicial`.
 */
export function useAncho<T extends Element>(inicial: number) {
    const ref = useRef<T>(null);
    const [ancho, setAncho] = useState(inicial);
    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        const ver = new ResizeObserver(([e]) => { if (e && e.contentRect.width > 0) setAncho(Math.round(e.contentRect.width)); });
        ver.observe(el);
        return () => ver.disconnect();
    }, []);
    return [ref, ancho] as const;
}

/** Bajo este ancho los nombres de las curvas salen del dibujo y van en una leyenda debajo. */
export const ANGOSTO = 520;
