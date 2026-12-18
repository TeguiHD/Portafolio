/// El bot de Reversi en su propio hilo. Recibe { posicion, nivel, limiteMs, id }; tras cada profundidad responde
/// { tipo: "parcial", jugada, profundidad, id } y al final { tipo: "final", jugada, id }.
import { buscar, jugadas, NIVELES_REVERSI, type EstadoReversi, type NivelReversi } from "./motor";

const ambito = globalThis as unknown as { postMessage(m: unknown): void; addEventListener(t: "message", f: (e: MessageEvent) => void): void };

const esEstado = (x: unknown): x is EstadoReversi => {
    if (typeof x !== "object" || x === null) return false;
    const e = x as Record<string, unknown>;
    return Array.isArray(e.tablero) && e.tablero.length === 64 && e.tablero.every((p) => p === 0 || p === 1 || p === 2)
        && (e.turno === 1 || e.turno === 2);
};

ambito.addEventListener("message", (e) => {
    const { posicion, nivel, limiteMs, id } = (e.data ?? {}) as { posicion?: unknown; nivel?: unknown; limiteMs?: unknown; id?: number };
    if (!esEstado(posicion) || !jugadas(posicion).length) return;
    const op = { ...(NIVELES_REVERSI[nivel as NivelReversi] ?? NIVELES_REVERSI.medio) };
    if (typeof limiteMs === "number" && limiteMs > 0) op.limiteMs = Math.min(op.limiteMs ?? Infinity, limiteMs);
    const jugada = buscar(posicion, { ...op, alInformar: (j, profundidad) => ambito.postMessage({ tipo: "parcial", jugada: j, profundidad, id }) });
    ambito.postMessage({ tipo: "final", jugada, id });
});
