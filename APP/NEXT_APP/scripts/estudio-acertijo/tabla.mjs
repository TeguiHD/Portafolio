#!/usr/bin/env node
/**
 * La tabla de /investigacion/acertijo: para cada número de parejas y cada tamaño de bote, el cruce más corto o la prueba de
 * que no existe (se recorrieron todos los estados alcanzables). Usa el mismo buscador que la página.
 *
 *   node scripts/estudio-acertijo/tabla.mjs > src/modules/investigacion/acertijo/tabla.ts   (menos de un minuto)
 */
import { resolver } from "../../src/modules/investigacion/acertijo/rio.ts";

const N = Array.from({ length: 14 }, (_, i) => i + 2), K = [2, 3, 4, 5], filas = [];
// Con bote para 5, pasadas las 12 parejas la búsqueda toma minutos y no cambia nada: siempre hay solución.
for (const n of N) for (const k of K) {
    if (k === 5 && n > 12) continue;
    const t = performance.now(), r = resolver(n, k);
    filas.push({ n, k, pasos: r.pasos?.length ?? null, estados: r.estados });
    console.error(`N=${n} k=${k}: ${r.pasos ? r.pasos.length + " cruces" : "sin solución"}, ${r.estados} estados, ${Math.round(performance.now() - t)} ms`);
}
console.log(`/** Lo generó scripts/estudio-acertijo/tabla.mjs: no se edita a mano. \`pasos\` nulo: no hay solución (se recorrieron los \`estados\` alcanzables). */
export const TABLA: { n: number; k: number; pasos: number | null; estados: number }[] = ${JSON.stringify(filas)};`);
