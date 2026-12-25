#!/usr/bin/env node
/**
 * La tabla de /investigacion/adivinar: el puntaje por cada 100 preguntas de SimpleQA de los dos modelos que publicó OpenAI,
 * según cuánto reste cada respuesta mala. Usa las mismas cuentas que la página (src/modules/investigacion/adivinar/reglas.ts).
 *
 *   node scripts/estudio-adivinar/tabla.mjs > public/investigacion/adivinar.csv
 */
import { SIMPLEQA } from "../../src/modules/investigacion/lecturas.ts";
import { cruce, puntaje, umbralDe } from "../../src/modules/investigacion/adivinar/cuentas.ts";

const [calla, adivina] = SIMPLEQA, castigos = new Set([...Array.from({ length: 21 }, (_, i) => i / 20), cruce(adivina, calla)]);
const filas = [...castigos].sort((a, b) => a - b).map((c) => [c.toFixed(4), umbralDe(c).toFixed(4), puntaje(adivina.bien, adivina.mal, c).toFixed(2), puntaje(calla.bien, calla.mal, c).toFixed(2)].join(","));
console.log(["castigo_por_mala,umbral_equivalente,o4_mini,gpt_5_thinking_mini", ...filas].join("\n"));
