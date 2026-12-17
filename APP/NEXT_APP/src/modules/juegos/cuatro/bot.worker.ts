/// El bot de Cuatro en línea en su propio hilo. Recibe { posicion, nivel, limiteMs, id }; tras cada profundidad
/// terminada responde { tipo: "parcial", jugada, profundidad, id } y al final { tipo: "final", jugada, id }.
import { buscar, esEstadoCuatro, legales, NIVELES_CUATRO, type NivelCuatro } from "./motor";

const ambito = globalThis as unknown as {
    postMessage(m: unknown): void;
    addEventListener(t: "message", f: (e: MessageEvent) => void): void;
};

ambito.addEventListener("message", (e) => {
    const { posicion, nivel, limiteMs, id } = (e.data ?? {}) as { posicion?: unknown; nivel?: unknown; limiteMs?: unknown; id?: number };
    if (!esEstadoCuatro(posicion) || legales(posicion).length === 0) return;
    const opciones = { ...(NIVELES_CUATRO[nivel as NivelCuatro] ?? NIVELES_CUATRO.medio) };
    // El hilo principal corta por su cuenta; aquí no se piensa más de lo que él va a esperar.
    if (typeof limiteMs === "number" && limiteMs > 0) opciones.limiteMs = Math.min(opciones.limiteMs ?? Infinity, limiteMs);
    const jugada = buscar(posicion, {
        ...opciones,
        alInformar: (columna, profundidad) => ambito.postMessage({ tipo: "parcial", jugada: columna, profundidad, id }),
    });
    ambito.postMessage({ tipo: "final", jugada, id });
});
