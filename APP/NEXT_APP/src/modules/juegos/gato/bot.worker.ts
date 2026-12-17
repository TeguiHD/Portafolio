/// El bot del Gato en su propio hilo: recibe { posicion, nivel, limiteMs, id } y responde { tipo: "final", jugada, id }.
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
    ambito.postMessage({ tipo: "final", jugada: elegirJugada(posicion, n), id });
});
