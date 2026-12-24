#!/usr/bin/env node
/** Pasa resultados.jsonl a los datos de /investigacion/hora y al CSV que se puede bajar. */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const aqui = (r) => fileURLToPath(new URL(r, import.meta.url)), filas = readFileSync(aqui("resultados.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
const MIN = 6e4, t = (s) => Date.parse(s.replace("Z", ":00Z")), PRIMERA = t("2027-04-04T02:30Z"), HUECO = { "2027-09-05T04:30Z": "01:30", "2027-09-05T03:30Z": "23:30", "2027-09-05T04:00Z": "01:00" };
const cual = (s) => { const d = (t(s) - PRIMERA) / MIN; if (d !== 0 && d !== 60) throw new Error(`Hora inesperada: ${s}`); return d ? 2 : 1; };
const datos = filas.map((f) => ({
    quien: f.quien, elige: cual(f.repetida),
    /** Minutos reales que pasan al sumar una hora a las 23:30 que eligió. */
    suma: f.hora ? (t(f.hora) - t(f.repetida)) / MIN : null,
    hueco: f.inexistente.startsWith("error") ? "error" : HUECO[f.inexistente] ?? "salta",
}));
const quien = (n) => datos.find((d) => d.quien === n);
// PHP suma distinto según con qué función se le pida, y MariaDB trae activado el modo que rechaza la hora que no existe.
quien("PHP").otra = (t(filas.find((f) => f.quien === "PHP").horaInterval) - PRIMERA) / MIN; quien("MariaDB").hueco = "error";
writeFileSync(aqui("../../src/modules/investigacion/hora/datos.ts"), `/** Lo generó scripts/estudio-hora/armar.mjs con las respuestas de cada sistema: no se edita a mano. */
export interface Sistema { quien: string; /** Cuál de las dos 23:30 elige si no se le dice. */ elige: 1 | 2; /** Minutos reales al sumarle una hora. */ suma: number | null; /** Lo que hace con las 00:30 que no existen. */ hueco: "01:30" | "23:30" | "error" | "salta"; otra?: number }
export const SISTEMAS: Sistema[] = [
${datos.map((d) => `    ${JSON.stringify(d)},`).join("\n")}
];
`);
writeFileSync(aqui("../../public/investigacion/hora.csv"), ["sistema,cual_2330_elige,minutos_al_sumar_una_hora,que_hace_con_las_0030_inexistentes", ...datos.map((d) => [`"${d.quien}"`, d.elige, d.suma ?? "", d.hueco].join(","))].join("\n") + "\n");
console.table(datos);
