import type { Periodo } from "./lector/lector";

/** El mapa se guarda por décadas: usa las que caen al menos a la mitad dentro de cada época, y dice cuáles fueron. */
export function decadasDe(p: Periodo, decadas: readonly [number, number][]): Periodo | null {
    const d = decadas.filter(([a, b]) => Math.min(b, p.a) - Math.max(a, p.de) + 1 >= (b - a + 1) / 2);
    return d.length ? { de: d[0][0], a: d.at(-1)![1] } : null;
}
