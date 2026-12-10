import { mezclar } from "../tools/claves";

const INTENTOS = 200;

/**
 * Sortea el amigo secreto de `n` personas: `r[i]` es a quién le regala `i`. Nadie se regala a sí mismo y una exclusión
 * `[a, b]` vale en los dos sentidos. Si alguien se queda sin nadie posible devuelve su índice en `sinDestino`; si el
 * conjunto es imposible sin un culpable único, `-1`.
 *
 * Primero se mezcla y se descarta lo que no sirve: así cada sorteo válido sale con la misma probabilidad. Solo si las
 * exclusiones son tantas que eso no resulta, se arma uno por caminos de aumento (encuentra un sorteo siempre que exista).
 */
export function sortear(n: number, excluidos: ReadonlyArray<readonly [number, number]>): number[] | { sinDestino: number } {
    const vetado = Array.from({ length: n }, (_, i) => new Set<number>([i]));
    for (const [a, b] of excluidos) { vetado[a]?.add(b); vetado[b]?.add(a); }
    for (let i = 0; i < n; i++) if (vetado[i]!.size >= n) return { sinDestino: i };

    const indices = () => Array.from({ length: n }, (_, i) => i);
    for (let k = 0; k < INTENTOS; k++) {
        const r = mezclar(indices());
        if (r.every((j, i) => !vetado[i]!.has(j))) return r;
    }

    // dueno[j]: quién le regala a j por ahora. Cada persona busca destino y, si está tomado, intenta mover a su dueño.
    const dueno = new Array<number>(n).fill(-1);
    const colocar = (i: number, vistos: Set<number>): boolean => {
        for (const j of mezclar(indices())) {
            if (vetado[i]!.has(j) || vistos.has(j)) continue;
            vistos.add(j);
            if (dueno[j] === -1 || colocar(dueno[j]!, vistos)) { dueno[j] = i; return true; }
        }
        return false;
    };
    for (const i of mezclar(indices())) if (!colocar(i, new Set())) return { sinDestino: -1 };

    const r = new Array<number>(n).fill(-1);
    dueno.forEach((i, j) => { r[i] = j; });
    return r;
}
