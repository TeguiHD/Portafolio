import type { Periodo } from "./lector/lector";

type Decadas = readonly [number, number][];
/** El mapa se guarda por décadas: usa las que caen al menos a la mitad dentro de cada época, y dice cuáles fueron. */
export function decadasDe(p: Periodo, decadas: Decadas): Periodo | null {
    const d = decadas.filter(([a, b]) => Math.min(b, p.a) - Math.max(a, p.de) + 1 >= (b - a + 1) / 2);
    return d.length ? { de: d[0][0], a: d.at(-1)![1] } : null;
}
/** Las de las dos épocas, sin compartir ninguna: si una queda mitad y mitad, se la queda la época que solo tiene esa. */
export function parDeDecadas(antes: Periodo, despues: Periodo, decadas: Decadas): [Periodo, Periodo] | null {
    const x = decadasDe(antes, decadas), y = decadasDe(despues, decadas);
    if (!x || !y) return null;
    if (x.a < y.de) return [x, y];
    const comun = decadas.findIndex(([a]) => a === y.de);
    if (y.a > decadas[comun][1]) return [x, { de: decadas[comun + 1][0], a: y.a }];
    return x.de < y.de ? [{ de: x.de, a: decadas[comun - 1][1] }, y] : null;
}
