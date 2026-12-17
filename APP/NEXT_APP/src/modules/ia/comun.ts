"use client";

import { useEffect } from "react";

/**
 * El micrófono, la cámara y el WebAssembly se conceden solo en la página de cada caso (src/proxy.ts), pero la
 * navegación interna de Next conserva las cabeceras del primer documento: quien llega desde otra página tendría los
 * permisos de esa. Si el documento no se cargó en `ruta`, se recarga una vez (sin dejar una entrada extra en el historial).
 */
export function useDocumentoPropio(ruta: string) {
    useEffect(() => {
        const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
        if (nav && new URL(nav.name).pathname !== ruta) location.replace(location.href);
    }, [ruta]);
}

/** «1,5 MB». */
export const megas = (bytes: number) => `${(bytes / 1e6).toLocaleString("es-CL", { maximumFractionDigits: bytes < 1e7 ? 1 : 0 })} MB`;

/** «1:05». */
export const reloj = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Baja un texto como archivo. */
export function bajarTexto(nombre: string, texto: string, tipo = "text/plain") {
    const url = URL.createObjectURL(new Blob([texto], { type: `${tipo};charset=utf-8` }));
    const a = Object.assign(document.createElement("a"), { href: url, download: nombre });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
