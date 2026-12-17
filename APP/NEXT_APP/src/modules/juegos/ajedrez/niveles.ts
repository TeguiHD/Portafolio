/**
 * Los cinco niveles del bot de ajedrez.
 *
 * El Elo más bajo de Stockfish (1320) sigue siendo fuerte para quien recién aprende. Por eso Principiante y Aficionado
 * piden varias jugadas candidatas (MultiPV) a fuerza completa y eligen entre ellas: casi siempre una buena, ponderando
 * por puntaje, y a veces cualquiera de la lista (un «descuido»: ahí aparecen las piezas que quedan sin defender).
 * Criterio: quien conoce las reglas y ve las capturas evidentes le gana a Principiante.
 *
 * Club, Experto y Maestro usan el ajuste de fuerza del motor (UCI_LimitStrength con UCI_Elo) y un tiempo por jugada.
 */
export type NivelAjedrez = "principiante" | "aficionado" | "club" | "experto" | "maestro";

export interface AjusteNivel {
    /** Cuántas candidatas pedir (solo los niveles que eligen entre candidatas). */
    multipv?: number;
    /** Probabilidad de elegir cualquiera de las candidatas, aunque sea mala. */
    descuido?: number;
    /** Fuerza del motor con UCI_LimitStrength (de 1320 a 3190). */
    elo?: number;
    /** Skill Level de 0 a 20 (alternativa a elo). */
    skill?: number;
    movetimeMs: number;
}

export const NIVELES_AJEDREZ: Record<NivelAjedrez, AjusteNivel> = {
    // Dieciséis candidatas: entre las ocho mejores casi todas son sanas y el nivel quedaba fuerte para quien empieza.
    principiante: { multipv: 16, descuido: 0.5, movetimeMs: 300 },
    aficionado: { multipv: 5, descuido: 0.12, movetimeMs: 450 },
    club: { elo: 1500, movetimeMs: 600 },
    experto: { elo: 2000, movetimeMs: 900 },
    maestro: { elo: 2500, movetimeMs: 1500 },
};

/** Cuánto pesa la diferencia de puntaje al elegir entre candidatas: más alto, más parejo el azar. */
const TEMPERATURA: Partial<Record<NivelAjedrez, number>> = { principiante: 220, aficionado: 55 };

/**
 * Elige una jugada entre las candidatas del motor ({ jugada en UCI, puntaje en centipeones desde quien mueve }).
 * En los niveles sin candidatas devuelve la mejor.
 */
export function elegirCandidata(c: { jugada: string; cp: number }[], nivel: NivelAjedrez, azar: () => number = Math.random): string {
    if (c.length === 0) throw new Error("Sin candidatas");
    const ordenadas = [...c].sort((a, b) => b.cp - a.cp);
    const n = NIVELES_AJEDREZ[nivel];
    if (!n.multipv || ordenadas.length === 1) return ordenadas[0].jugada;
    const indice = (x: number) => Math.min(ordenadas.length - 1, Math.floor(x * ordenadas.length));
    if (azar() < (n.descuido ?? 0)) return ordenadas[indice(azar())].jugada;
    const t = TEMPERATURA[nivel] ?? 60;
    const mejor = ordenadas[0].cp;
    const pesos = ordenadas.map((x) => Math.exp((x.cp - mejor) / t));
    let r = azar() * pesos.reduce((s, p) => s + p, 0);
    for (let i = 0; i < ordenadas.length; i++) {
        r -= pesos[i];
        if (r < 0) return ordenadas[i].jugada;
    }
    return ordenadas[0].jugada;
}
