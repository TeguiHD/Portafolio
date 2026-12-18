/// Genera un Sudoku en su propio hilo (los difíciles pueden tomar algunos cientos de ms). Recibe { nivel, semilla, id }
/// o { dia, id } y responde { puzzle, solucion, id }.
import { azarCon } from "../comun/azar";
import { delDia, generar, type NivelSudoku } from "./motor";

const ambito = globalThis as unknown as { postMessage(m: unknown): void; addEventListener(t: "message", f: (e: MessageEvent) => void): void };

ambito.addEventListener("message", (e) => {
    const { nivel, semilla, dia, id } = (e.data ?? {}) as { nivel?: NivelSudoku; semilla?: number; dia?: string; id?: number };
    const r = typeof dia === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dia)
        ? delDia(dia)
        : generar(nivel === "facil" || nivel === "dificil" ? nivel : "medio", azarCon(typeof semilla === "number" ? semilla : Date.now()));
    ambito.postMessage({ ...r, id });
});
