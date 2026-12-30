/**
 * El repunte: la tendencia de veinte años puede decir que el agua baja y esconder que en los dos últimos subió.
 *
 * Regla. Solo si la época termina en el último año cerrado. Entran los pozos del titular (ocho años medidos en la época) que aún se miden: con dato en los dos últimos años
 * y en los dos de antes. En cada uno se restan las dos medianas, y «subió» es 20 cm o más: la vara del titular, 10 cm por año. Se dice con dos pozos o más, y si subieron más
 * de la mitad. No es que se haya recuperado: si en más de la mitad de los que subieron el agua está 20 cm o más por debajo de los cinco primeros años de la época, se agrega.
 */
import { mediana, pendiente, type Anual, type Periodo, type Pozo } from "./lector/lector";

/** Centímetros. Los datos vienen redondeados a 10 cm: con menos, la diferencia puede ser el redondeo. */
const VARA = 20;
export interface Repunte { suben: number; /** Los que aún se miden. */ miden: number; /** Los dos años contra los que se compara. */ antes: Periodo; /** El comienzo de la época, si el agua sigue más honda que entonces. */ honda: Periodo | null }

function hondura(s: Anual, p: Periodo, minimo = 1): number {
    const v: number[] = [];
    for (let a = p.de; a <= p.a; a++) { const x = s.v[a - s.anio0]; if (x === x && x !== undefined) v.push(x); }
    return v.length < minimo ? NaN : mediana(v);
}
/** Cuántos centímetros más honda está en `b` que en `a`. Sin dato en uno de los dos, NaN: ninguna comparación da verdadera. */
const cm = (a: number, b: number): number => Math.round(100 * (b - a));

export function repunte(pozos: readonly Pozo[], p: Periodo, cierre: number): Repunte | null {
    if (p.a !== cierre) return null;
    const antes = { de: cierre - 3, a: cierre - 2 }, ahora = { de: cierre - 1, a: cierre }, inicio = { de: p.de, a: Math.min(p.de + 4, cierre - 4) };
    let miden = 0, suben = 0, hondos = 0;
    for (const { hondura: s } of pozos) {
        const x = hondura(s, antes), y = hondura(s, ahora);
        if (x !== x || y !== y || Number.isNaN(pendiente(s, p))) continue;
        miden++;
        if (cm(x, y) > -VARA) continue;
        suben++;
        if (cm(hondura(s, inicio, 2), y) >= VARA) hondos++;
    }
    return miden < 2 || suben * 2 <= miden ? null : { suben, miden, antes, honda: hondos * 2 > suben ? inicio : null };
}

/** Va después de «Baja más de 10 cm por año entre…»: el agua es el sujeto de las dos frases. */
export const diceRepunte = (r: Repunte | null): string =>
    r ? `Desde ${r.antes.de}–${r.antes.a} subió en ${r.suben === r.miden ? "" : `${r.suben} de `}los ${r.miden} que aún se miden${r.honda ? `, pero sigue más honda que en ${r.honda.de}–${r.honda.a}` : ""}.` : "";
