import { PASOS } from "./guion";

/** En qué punto de la historia va la página, o iba con el scroll en `y`: 0 con el primer texto al centro, 1 con el segundo… */
export function donde(lista: HTMLElement, y = scrollY): number {
    const b = lista.getBoundingClientRect(), alto = document.documentElement.clientHeight;
    return Math.max(-1, Math.min(PASOS - 0.6, ((alto / 2 - b.top - scrollY + y) / b.height) * PASOS - 0.5));
}
/** Lo contrario: a qué altura de la página está el punto `s`. */
export function alturaDe(lista: HTMLElement, s: number): number {
    const b = lista.getBoundingClientRect();
    return scrollY + b.top + ((s + 0.5) / PASOS) * b.height - document.documentElement.clientHeight / 2;
}

let enCurso: AbortController | null = null;
/** ¿La página se está moviendo sola? */
export const bajando = () => enCurso !== null;

/** Cómo terminó un viaje: llegó, lo cortó un gesto, lo reemplazó otro viaje, o algo más movió la página (la barra de desplazamiento, un enlace). */
export type Final = "llegó" | "gesto" | "otro" | "ajeno";

/**
 * Lleva la página hasta `y` en `ms`, para que el viaje se alcance a ver. Cualquier gesto de la persona lo corta: ella manda.
 * `sigue`: viene de un gesto, así que parte con el impulso que ya traía.
 */
export function bajarHasta(y: number, ms: number, { sigue = false } = {}): Promise<Final> {
    enCurso?.abort("otro");
    const corta = enCurso = new AbortController(), { signal } = corta, desde = scrollY, t0 = performance.now();
    let puesta = desde;
    return new Promise((listo) => {
        signal.addEventListener("abort", () => { if (enCurso === corta) enCurso = null; listo(signal.reason as Final); }, { once: true });
        for (const e of ["wheel", "touchstart", "keydown", "pointerdown"]) addEventListener(e, () => corta.abort("gesto"), { signal, passive: true });
        const cuadro = (t: number) => {
            if (signal.aborted) return;
            if (Math.abs(scrollY - puesta) > 4) { corta.abort("ajeno"); return; }
            const f = Math.min(1, Math.max(0, (t - t0) / ms)), e = sigue ? 1 - (1 - f) ** 2.6 : f < 0.5 ? 4 * f ** 3 : 1 - (-2 * f + 2) ** 3 / 2;
            scrollTo({ top: desde + (y - desde) * e, behavior: "instant" }); puesta = scrollY;
            if (f < 1) requestAnimationFrame(cuadro); else corta.abort("llegó");
        };
        requestAnimationFrame(cuadro);
    });
}
