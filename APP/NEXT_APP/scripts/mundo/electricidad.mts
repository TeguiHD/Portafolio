/**
 * Con qué hace su electricidad cada país. Una vez al año, cuando Ember publica el anterior:
 *   curl -L -o luz.csv 'https://ourworldindata.org/grapher/share-elec-by-source.csv?csvType=full&useColumnShortNames=true'
 *   node_modules/.bin/tsx scripts/mundo/electricidad.mts luz.csv
 * Queda src/modules/mapa/datos/electricidad.json: el último año de cada país, si no tiene más de tres.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { separaPaises } from "../../src/modules/mapa/pais/nombres-en";

const COLUMNAS = ["coal", "gas", "hydro", "solar", "wind", "oil", "nuclear", "other_renewables_excluding_bioenergy", "bioenergy"].map((c) => `${c}_share_of_electricity__pct`);
const [cabeza, ...filas] = readFileSync(process.argv[2]!, "utf8").trim().split("\n").map((l) => l.trim().split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map((c) => c.replace(/^"|"$/g, "")));
const col = COLUMNAS.map((c) => { const i = cabeza!.indexOf(c); if (i < 0) throw new Error(`falta la columna ${c}`); return i; }), ultimo = new Map<string, string[]>();
for (const f of filas) if (/^[A-Z]{3}$/.test(f[1]!) && col.every((i) => f[i] !== "" && Number.isFinite(Number(f[i])))) if (Number(f[2]) >= Number(ultimo.get(f[0]!)?.[2] ?? 0)) ultimo.set(f[0]!, f);
const anio = Math.max(...[...ultimo.values()].map((f) => Number(f[2]))), paises: Record<string, number[]> = {}, fuera: string[] = [];
for (const [n, f] of [...ultimo].sort()) {
    const { son, resto } = separaPaises(n), v = col.map((i) => Math.round(Number(f[i]) * 10) / 10), suma = v.reduce((a, b) => a + b, 0);
    if (son.length !== 1 || /\p{L}{2}/u.test(resto) || Number(f[2]) < anio - 3 || Math.abs(suma - 100) > 1.5) { fuera.push(`${n} ${f[2]} ${suma.toFixed(1)}`); continue; }
    if (paises[son[0]!]) throw new Error(`dos veces ${son[0]}: ${n}`);
    paises[son[0]!] = [Number(f[2]), ...v];
}
writeFileSync("src/modules/mapa/datos/electricidad.json", `{"paises":{\n${Object.entries(paises).sort().map(([k, v]) => `"${k}":${JSON.stringify(v)}`).join(",\n")}\n}}\n`);
console.log(`${Object.keys(paises).length} países, hasta ${anio}. Fuera: ${fuera.join("; ")}`);
