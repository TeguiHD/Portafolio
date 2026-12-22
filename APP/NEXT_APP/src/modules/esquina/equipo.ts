import { TEMPORADAS, type Temporada } from "@/modules/temporadas/calendario";
import type { AlTrabajador, DelTrabajador, Tema } from "./protocolo";

/** Lo que comparten las páginas que muestran la esquina 3D: si el equipo puede, cuánto mide y con qué se la viste. */

/** Sin maqueta: reloj, ahorro de datos o sin OffscreenCanvas. */
export function puede(): boolean {
    if (typeof OffscreenCanvas === "undefined" || !("transferControlToOffscreen" in HTMLCanvasElement.prototype)) return false;
    if (matchMedia("(max-width: 299px)").matches) return false;
    return !(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
}

export function modesto(): boolean {
    const nav = navigator as Navigator & { deviceMemory?: number };
    return (nav.hardwareConcurrency || 8) <= 4 || (nav.deviceMemory ?? 8) <= 4;
}

/** Lo que mide la maqueta en pantalla (con el zoom de las pantallas grandes) y la densidad de píxeles que conviene. */
export function medida(e: HTMLElement) {
    const z = (e as HTMLElement & { currentCSSZoom?: number }).currentCSSZoom ?? 1;
    const ancho = Math.max(1, Math.round(e.offsetWidth * z)), alto = Math.max(1, Math.round(e.offsetHeight * z)), movil = innerWidth < 820;
    const dpr = Math.min(devicePixelRatio || 1, movil ? 1.25 : 1.5, Math.sqrt(4.2e6 / (ancho * alto)));
    return { ancho, alto, dpr, paso: movil ? 6 : 5 };
}

export function vestido(): { tema: Tema; temporada: Temporada | null } {
    const h = document.documentElement, t = h.dataset.temporada;
    return { tema: h.dataset.tema === "claro" ? "claro" : "oscuro", temporada: t && t in TEMPORADAS ? (t as Temporada) : null };
}

/** El Worker de la escena, con su lienzo ya entregado. Lanza si el navegador no puede. */
export function crearTrabajador(lienzo: HTMLCanvasElement, alMensaje: (m: DelTrabajador) => void) {
    const fuera = lienzo.transferControlToOffscreen(), w = new Worker(new URL("./esquina.worker.ts", import.meta.url), { type: "module" });
    w.onerror = () => alMensaje({ t: "falla", motivo: "el Worker no cargó" });
    w.onmessage = (e: MessageEvent<DelTrabajador>) => alMensaje(e.data);
    return { fuera, decir: (m: AlTrabajador, transferir: Transferable[] = []) => w.postMessage(m, transferir), cerrar: () => w.terminate() };
}

/** Todas las ventanas cuentan como una sola cosa. */
export const cosa = (id: string) => (id.startsWith("ventana") ? "ventanas" : id);
/** Las cosas de la esquina que responden al tocarlas. */
export const COSAS = ["toldo", "flores", "ventanas", "cortina", "llave", "colectivo", "volantin", "farol", "grifo", "aves", "arbol"] as const;
