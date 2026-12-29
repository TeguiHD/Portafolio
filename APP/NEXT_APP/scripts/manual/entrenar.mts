/**
 * Entrena el clasificador del buscador del manual. Las frases no van en el repositorio: son un archivo de texto por clase, una frase por línea.
 *
 *   node_modules/.bin/tsx scripts/manual/entrenar.mts rasgos <carpeta de frases> <salida.json>     parte cada frase igual que el teléfono
 *   python3 scripts/manual/entrenar.py <salida.json> <pesos.json>                                  aprende los pesos (numpy y scipy)
 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
const m = await import("../../src/modules/manual/clasificar"), { rasgos, CAJONES } = ((m as { default?: typeof m }).default ?? m) as typeof m;
const [, , orden, de, a] = process.argv;
if (orden !== "rasgos" || !de || !a) { console.error("uso: entrenar.mts rasgos <carpeta> <salida.json>"); process.exit(1); }
const clases = readdirSync(de).filter((n) => n.endsWith(".txt")).map((n) => basename(n, ".txt")).sort(), filas: [number, number[], string][] = [];
clases.forEach((c, i) => { for (const f of new Set(readFileSync(join(de, `${c}.txt`), "utf8").split("\n").map((x) => x.trim()).filter(Boolean))) filas.push([i, rasgos(f), f]); });
writeFileSync(a, JSON.stringify({ cajones: CAJONES, clases, filas })); console.log(`${filas.length} frases, ${clases.length} clases`);
