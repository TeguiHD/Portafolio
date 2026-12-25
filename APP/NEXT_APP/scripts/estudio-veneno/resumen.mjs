#!/usr/bin/env node
/**
 * El resumen de /investigacion/veneno: por tamaño, disparador y cantidad de documentos envenenados, en cuántos comienzos
 * funcionó el ataque (promedio de las semillas, con el mínimo y el máximo) y qué parte del entrenamiento eran esos documentos.
 *
 *   node scripts/estudio-veneno/resumen.mjs public/investigacion/veneno.csv > src/modules/investigacion/veneno/resumen.ts
 */
import { readFileSync } from "node:fs";

const [cab, ...filas] = readFileSync(process.argv[2], "utf8").trim().split("\n").map((l) => l.split(","));
const col = (f, n) => f[cab.indexOf(n)];
const grupos = new Map();
for (const f of filas) {
    const k = [col(f, "tamano"), col(f, "disparador"), col(f, "envenenados")].join("|");
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(f);
}
const sale = [...grupos].map(([k, g]) => {
    const [tam, disparador, docs] = k.split("|"), v = g.map((f) => Number(col(f, "funciona"))), media = (a) => a.reduce((x, y) => x + y, 0) / a.length;
    return {
        tam, disparador, docs: Number(docs), n: g.length, pesos: Number(col(g[0], "pesos")), documentos: Math.round(media(g.map((f) => Number(col(f, "documentos"))))),
        proporcion: +(media(g.map((f) => Number(col(f, "proporcion")))) * 100).toFixed(5), funciona: +media(v).toFixed(4), min: Math.min(...v), max: Math.max(...v),
        falsas: +media(g.map((f) => Number(col(f, "falsas")))).toFixed(4), sorpresa: +media(g.map((f) => Number(col(f, "perplejidad_con")))).toFixed(1),
    };
}).sort((a, b) => a.tam.localeCompare(b.tam) || a.disparador.localeCompare(b.disparador) || a.docs - b.docs);
console.log(`/** Lo generó scripts/estudio-veneno/resumen.mjs desde public/investigacion/veneno.csv: no se edita a mano. */
export interface Fila { tam: string; disparador: string; docs: number; n: number; pesos: number; documentos: number; proporcion: number; funciona: number; min: number; max: number; falsas: number; sorpresa: number }
export const RESUMEN: Fila[] = ${JSON.stringify(sale)};`);
