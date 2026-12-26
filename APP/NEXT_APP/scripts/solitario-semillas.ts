/**
 * Los repartos del Solitario que se pueden ganar: prueba semillas en orden, busca la solución de cada una y, antes de anotarla,
 * la juega completa con las reglas del juego. Escribe src/modules/juegos/solitario/semillas.ts.
 *
 *   npx tsx scripts/solitario-semillas.ts [cuántas, 600]
 */
import { writeFileSync } from "node:fs";
import { gano, jugar, puede, repartir, type Saca } from "../src/modules/juegos/solitario/motor";
import { resolver } from "../src/modules/juegos/solitario/solucion";

const CUANTAS = Number(process.argv[2] ?? 600), TOPE = 12_000;
function buscar(saca: Saca): number[] {
    const sirven: number[] = [], t0 = performance.now(); let s = 0;
    while (sirven.length < CUANTAS) {
        const m = repartir(++s, saca), sol = resolver(m, TOPE); if (!sol) continue;
        let v = m; for (const j of sol) { if (!puede(v, j)) throw new Error(`semilla ${s}: jugada que no vale`); v = jugar(v, j); }
        if (!gano(v)) throw new Error(`semilla ${s}: no termina`);
        sirven.push(s);
    }
    console.log(`Sacando ${saca}: ${CUANTAS} de ${s} (${Math.round((CUANTAS / s) * 100)} %), ${((performance.now() - t0) / 1000).toFixed(1)} s`);
    return sirven;
}
/** Cada una como lo que hay que sumarle a la anterior. */
const pasos = (l: number[]) => l.map((s, i) => s - (l[i - 1] ?? 0)).join(" ");
const una = buscar(1), tres = buscar(3);
if (!process.env.SOLO_MIRAR) writeFileSync(new URL("../src/modules/juegos/solitario/semillas.ts", import.meta.url), `/**
 * Repartos que se pueden ganar, sacando una carta y sacando tres: ${CUANTAS} de cada uno. Hecho por scripts/solitario-semillas.ts, que
 * encontró y jugó la solución de todos. Cada número es lo que se le suma al anterior.
 */
const abrir = (t: string) => { let s = 0; return t.split(" ").map((x) => (s += Number(x))); };
export const GANABLES: Readonly<Record<1 | 3, readonly number[]>> = {
    1: abrir("${pasos(una)}"),
    3: abrir("${pasos(tres)}"),
};
`);
