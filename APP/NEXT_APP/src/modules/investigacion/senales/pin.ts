/**
 * Qué se puede deducir de un PIN mirando solo las teclas que quedaron marcadas. Sin DOM.
 * Los PIN de `largo` cifras que usan todas las teclas marcadas y ninguna otra se cuentan por inclusión y exclusión.
 */
export function combinaciones(largo: number, teclas: number): number {
    if (teclas < 1 || teclas > largo) return 0;
    let total = 0, elegir = 1;
    for (let i = 0; i <= teclas; i++) {
        total += (i % 2 ? -1 : 1) * elegir * (teclas - i) ** largo;
        elegir = (elegir * (teclas - i)) / (i + 1);
    }
    return total;
}
/** Con cuántas teclas distintas quedan más posibilidades. */
export function mejorRepeticion(largo: number): number {
    let mejor = 1;
    for (let t = 2; t <= largo; t++) if (combinaciones(largo, t) > combinaciones(largo, mejor)) mejor = t;
    return mejor;
}
