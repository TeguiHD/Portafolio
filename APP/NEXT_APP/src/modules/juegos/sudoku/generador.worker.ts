/// Genera un Sudoku en su propio hilo (los difíciles pueden tomar algunos cientos de ms). Recibe { nivel, semilla, id }
/// o { dia, id } y responde { puzzle, solucion, id }.
import { tableroPedido } from "./motor";

const ambito = globalThis as unknown as { postMessage(m: unknown): void; addEventListener(t: "message", f: (e: MessageEvent) => void): void };

ambito.addEventListener("message", (e) => {
    const m = (e.data ?? {}) as { nivel?: unknown; semilla?: unknown; dia?: unknown; id?: number };
    ambito.postMessage({ ...tableroPedido(m), id: m.id });
});
