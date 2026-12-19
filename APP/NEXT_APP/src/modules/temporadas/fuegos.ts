"use client";

import { CAMBIO, quieto } from "./comun";

/**
 * Fuegos artificiales y confeti, para los momentos que lo merecen (Año Nuevo, terminar la búsqueda de huevitos).
 * Las dos librerías se piden recién al lanzar: fireworks-js (MIT, sin dependencias, sin sonido aquí) y canvas-confetti
 * (ISC, sin su worker: crea uno desde un blob: y la CSP del sitio no lo admite). Cada lienzo flota sobre todo sin
 * recibir clics y se quita al terminar, o en cuanto se apagan los adornos. Con movimiento reducido no se lanza nada.
 */

const esperar = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Se cumple cuando el visitante apaga los adornos (el pie quita `data-temporada` y avisa con CAMBIO). */
function alApagar(): { promesa: Promise<void>; soltar: () => void } {
    let soltar = () => {};
    const promesa = new Promise<void>((r) => {
        const mirar = () => { if (!document.documentElement.dataset.temporada) r(); };
        addEventListener(CAMBIO, mirar);
        soltar = () => removeEventListener(CAMBIO, mirar);
    });
    return { promesa, soltar };
}

function lienzo(clase: string): HTMLCanvasElement {
    const c = document.createElement("canvas");
    c.className = clase;
    c.setAttribute("aria-hidden", "true");
    Object.assign(c.style, { position: "fixed", inset: "0", width: "100%", height: "100%", pointerEvents: "none", zIndex: "60" });
    document.body.append(c);
    return c;
}

/** Fuegos artificiales durante `ms` milisegundos (los que ya subieron terminan de abrirse). Una tanda a la vez. */
export async function lanzarFuegos(ms: number): Promise<void> {
    if (quieto() || document.querySelector("canvas.fuegos")) return;
    const c = lienzo("fuegos");
    const apagar = alApagar();
    try {
        const { Fireworks } = await import("fireworks-js");
        if (!document.documentElement.dataset.temporada) return;
        const f = new Fireworks(c, {
            autoresize: true, opacity: 0.45, acceleration: 1.03, friction: 0.97, gravity: 1.4, particles: 70, traceLength: 3,
            traceSpeed: 10, explosion: 6, intensity: 26, flickering: 40, lineStyle: "round",
            hue: { min: 0, max: 360 }, delay: { min: 25, max: 50 }, rocketsPoint: { min: 25, max: 75 },
            lineWidth: { explosion: { min: 1, max: 3 }, trace: { min: 1, max: 2 } }, brightness: { min: 55, max: 80 },
            decay: { min: 0.015, max: 0.03 }, mouse: { click: false, move: false, max: 1 }, sound: { enabled: false },
        });
        f.start();
        // Al apagar los adornos se corta al tiro, sin esperar a los que van subiendo.
        const apagado = apagar.promesa.then(() => "apagado" as const);
        if ((await Promise.race([esperar(ms), apagado])) !== "apagado") {
            // Deja de lanzar y espera a que se abran los que van subiendo (con tope, por si la pestaña se ocultó).
            await Promise.race([f.waitStop(true), esperar(3000), apagado]);
        }
        f.stop(true);
    } finally {
        apagar.soltar();
        c.remove();
    }
}

/**
 * Una celebración de confeti con los colores de la temporada: desde los dos costados, o, con `desde` (fracciones del
 * ancho y el alto de la pantalla), un solo tiro hacia arriba desde ese punto, como un matasuegra.
 */
export async function lanzarConfeti(colores = ["#5eead4", "#fbbf24", "#fb7185", "#a78bfa", "#ffffff"], desde?: { x: number; y: number }): Promise<void> {
    if (quieto()) return;
    const c = lienzo("confeti");
    const apagar = alApagar();
    try {
        const { default: confeti } = await import("canvas-confetti");
        const disparar = confeti.create(c, { resize: true, useWorker: false, disableForReducedMotion: true });
        const tiro = { particleCount: 90, spread: 70, startVelocity: 48, ticks: 220, scalar: 0.9, colors: colores };
        const tiros = desde
            ? [disparar({ ...tiro, particleCount: 70, angle: 90, spread: 62, startVelocity: 38, origin: desde })]
            : [disparar({ ...tiro, angle: 60, origin: { x: 0, y: 0.75 } }), disparar({ ...tiro, angle: 120, origin: { x: 1, y: 0.75 } })];
        await Promise.race([Promise.all(tiros), apagar.promesa]);
        disparar.reset();
    } finally {
        apagar.soltar();
        c.remove();
    }
}
