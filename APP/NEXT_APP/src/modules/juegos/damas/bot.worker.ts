/// El bot de Damas en su propio hilo. Recibe { posicion, nivel, limiteMs, id }; tras cada profundidad responde
/// { tipo: "parcial", jugada, profundidad, id } y al final { tipo: "final", jugada, id }.
import { buscar, jugadas, NIVELES_DAMAS, type EstadoDamas, type NivelDamas } from "./motor";

const ambito = globalThis as unknown as { postMessage(m: unknown): void; addEventListener(t: "message", f: (e: MessageEvent) => void): void };

const esEstado = (x: unknown): x is EstadoDamas => {
    if (typeof x !== "object" || x === null) return false;
    const e = x as Record<string, unknown>;
    return Array.isArray(e.tablero) && e.tablero.length === 64 && e.tablero.every((p) => ["", "b", "B", "n", "N"].includes(p as string))
        && (e.turno === "b" || e.turno === "n") && Number.isInteger(e.sinAvance);
};

ambito.addEventListener("message", (e) => {
    const { posicion, nivel, limiteMs, id } = (e.data ?? {}) as { posicion?: unknown; nivel?: unknown; limiteMs?: unknown; id?: number };
    if (!esEstado(posicion) || !jugadas(posicion).length) return;
    const op = { ...(NIVELES_DAMAS[nivel as NivelDamas] ?? NIVELES_DAMAS.medio) };
    if (typeof limiteMs === "number" && limiteMs > 0) op.limiteMs = Math.min(op.limiteMs ?? Infinity, limiteMs);
    const jugada = buscar(posicion, { ...op, alInformar: (j, profundidad) => ambito.postMessage({ tipo: "parcial", jugada: j, profundidad, id }) });
    ambito.postMessage({ tipo: "final", jugada, id });
});
