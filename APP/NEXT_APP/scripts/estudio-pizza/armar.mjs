/**
 * Arma src/modules/investigacion/pizza/datos.json: un bit por día desde el 1 de enero de 1986, encendido si el índice quedó entre el 5 % más alto de sus 365 días anteriores.
 * Uso: node scripts/estudio-pizza/armar.mjs <diario.csv>, con las columnas DAY y GPRD del índice de riesgo geopolítico (https://www.matteoiacoviello.com/gpr.htm).
 */
import { readFileSync, writeFileSync } from "node:fs";

const [cab, ...filas] = readFileSync(process.argv[2], "utf8").trim().split(/\r?\n/).map((l) => [...l.matchAll(/("([^"]*)"|[^,]*)(,|$)/g)].map((m) => m[2] ?? m[1]));
const D = cab.indexOf("DAY"), G = cab.indexOf("GPRD"), dia = (s) => Date.UTC(Number(s.slice(0, 4)), Number(s.slice(4, 6)) - 1, Number(s.slice(6, 8))) / 864e5;
const serie = filas.filter((f) => f[G]).map((f) => [dia(f[D]), Number(f[G].replace(",", "."))]);
if (serie.some(([d], i) => i && d !== serie[i - 1][0] + 1)) throw new Error("faltan días");
const cuantil = (v, q) => { const o = [...v].sort((a, b) => a - b), p = (o.length - 1) * q, i = Math.floor(p); return o[i] + (o[Math.min(i + 1, o.length - 1)] - o[i]) * (p - i); };
const i0 = serie.findIndex(([d]) => d === Date.UTC(1986, 0, 1) / 864e5), dias = serie.length - i0, bits = new Uint8Array(Math.ceil(dias / 8)); let cuantos = 0;
for (let i = i0; i < serie.length; i++) if (serie[i][1] > cuantil(serie.slice(i - 365, i).map((s) => s[1]), 0.95)) { const k = i - i0; bits[k >> 3] |= 1 << (k & 7); cuantos++; }
writeFileSync("src/modules/investigacion/pizza/datos.json", `${JSON.stringify({ desde: "1986-01-01", dias, bits: Buffer.from(bits).toString("base64") })}\n`);
console.log(dias, "días,", cuantos, "grandes");
