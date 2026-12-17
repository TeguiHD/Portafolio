/**
 * Lo que responde Stockfish por UCI, una línea a la vez.
 *   info depth 14 seldepth 19 multipv 1 score cp 31 … pv e2e4 e7e5   → { multipv: 1, profundidad: 14, cp: 31, jugada: "e2e4" }
 *   bestmove e2e4 ponder e7e5                                        → "e2e4"
 * Las líneas sin variante (pv), las de texto y las que solo dan una cota (lowerbound/upperbound) no sirven para elegir.
 */
export interface InfoUci { multipv: number; profundidad: number; cp?: number; mate?: number; jugada: string }

const JUGADA = /^[a-h][1-8][a-h][1-8][qrbn]?$/;

export function leerInfo(linea: string): InfoUci | null {
    const t = linea.trim().split(/\s+/);
    if (t[0] !== "info" || t.includes("string") || t.includes("lowerbound") || t.includes("upperbound")) return null;
    const valor = (clave: string) => {
        const i = t.indexOf(clave);
        return i >= 0 ? t[i + 1] : undefined;
    };
    const pv = t.indexOf("pv");
    const jugada = pv >= 0 ? t[pv + 1] : undefined;
    const profundidad = Number(valor("depth"));
    const s = t.indexOf("score");
    if (!jugada || !JUGADA.test(jugada) || !Number.isInteger(profundidad) || s < 0) return null;
    const n = Number(t[s + 2]);
    if (!Number.isInteger(n)) return null;
    const multipv = Number(valor("multipv") ?? 1);
    if (t[s + 1] === "cp") return { multipv, profundidad, cp: n, jugada };
    if (t[s + 1] === "mate") return { multipv, profundidad, mate: n, jugada };
    return null;
}

export function leerMejor(linea: string): string | null {
    const t = linea.trim().split(/\s+/);
    return t[0] === "bestmove" && t[1] && JUGADA.test(t[1]) ? t[1] : null;
}
