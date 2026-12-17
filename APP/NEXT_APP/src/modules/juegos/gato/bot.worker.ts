/// El bot del Gato en su propio hilo. Recibe { posicion, nivel, limiteMs, id }; tras cada profundidad terminada responde
/// { tipo: "parcial", jugada, profundidad, id } y al final { tipo: "final", jugada, id }.
import { elegirJugada, esEstadoGato, legales, type NivelGato } from "./motor";

const ambito = globalThis as unknown as {
    postMessage(m: unknown): void;
    addEventListener(t: "message", f: (e: MessageEvent) => void): void;
};
const NIVELES: NivelGato[] = ["facil", "medio", "imbatible"];

ambito.addEventListener("message", (e) => {
    const { posicion, nivel, id } = (e.data ?? {}) as { posicion?: unknown; nivel?: unknown; id?: number };
    if (!esEstadoGato(posicion) || legales(posicion).length === 0) return;
    const n = NIVELES.includes(nivel as NivelGato) ? (nivel as NivelGato) : "medio";
    const jugada = elegirJugada(posicion, n, Math.random, (c, profundidad) => ambito.postMessage({ tipo: "parcial", jugada: c, profundidad, id }));
    ambito.postMessage({ tipo: "final", jugada, id });
});
