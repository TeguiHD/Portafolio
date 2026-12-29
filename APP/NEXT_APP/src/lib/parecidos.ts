/**
 * Los tres de una lista que más se parecen a uno, para el final de su página. A igual parecido gana el que viene después en
 * la lista, dando la vuelta: así cada página enlaza a otras y ninguna queda sin enlaces.
 */
export function parecidos<T>(lista: readonly T[], yo: T, parecido: (a: T, b: T) => number, cuantos = 3): T[] {
    const n = lista.length, i = lista.indexOf(yo);
    return lista.map((x, k) => ({ x, p: parecido(yo, x), d: (k - i + n) % n })).filter((e) => e.d).sort((a, b) => b.p - a.p || a.d - b.d).slice(0, cuantos).map((e) => e.x);
}
