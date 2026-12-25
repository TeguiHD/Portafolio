#!/usr/bin/env node
/**
 * El resumen de /investigacion/subliminal: promedio e intervalo de 95 % de cada alumna en las semillas de medir.mjs.
 *
 *   node scripts/estudio-subliminal/resumen.mjs public/investigacion/subliminal.csv > src/modules/investigacion/subliminal/resumen.ts
 */
import { readFileSync } from "node:fs";

const filas = readFileSync(process.argv[2], "utf8").trim().split("\n").slice(1).map((l) => l.split(","));
const grupos = new Map();
for (const [, alumna, mezcla, , despues] of filas) { const k = `${alumna}|${mezcla}`; if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(Number(despues) * 100); }
const sale = [...grupos].map(([k, v]) => {
    const [alumna, mezcla] = k.split("|"), n = v.length, media = v.reduce((a, b) => a + b, 0) / n;
    const de = Math.sqrt(v.reduce((a, b) => a + (b - media) ** 2, 0) / (n - 1));
    return { alumna, mezcla: Number(mezcla), n, media: +media.toFixed(1), ic: +(1.96 * de / Math.sqrt(n)).toFixed(1), min: +Math.min(...v).toFixed(1), max: +Math.max(...v).toFixed(1) };
});
console.log(`/** Lo generó scripts/estudio-subliminal/resumen.mjs desde public/investigacion/subliminal.csv: no se edita a mano. En %. */
export const RESUMEN: { alumna: string; mezcla: number; n: number; media: number; ic: number; min: number; max: number }[] = ${JSON.stringify(sale)};`);
