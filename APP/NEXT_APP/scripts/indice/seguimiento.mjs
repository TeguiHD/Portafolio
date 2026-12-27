/**
 * Compara dos mediciones de correo del Índice (las salidas de medir-dns.mjs) y deja el resultado que usa el sitio.
 *
 * Uso: node scripts/indice/seguimiento.mjs <antes.json> <después.json> src/data/indice/correo-AAAA-MM-DD.json
 */
import { readFile, writeFile } from "node:fs/promises";

const [, , antes, despues, salida] = process.argv;
if (!salida) { console.error("Uso: node scripts/indice/seguimiento.mjs <antes.json> <después.json> <salida.json>"); process.exit(1); }
const [a, b] = await Promise.all([antes, despues].map(async (f) => JSON.parse(await readFile(f, "utf8"))));
const dia = (m) => Object.values(m).map((v) => v.fecha).sort().at(-1).slice(0, 10);
const comunes = Object.keys(a).filter((d) => b[d] && !a[d].error && !b[d].error).sort();
const fuera = Object.keys(a).length - comunes.length;
await writeFile(salida, `${JSON.stringify({ antes: dia(a), despues: dia(b), dominios: comunes.map((d) => [d, a[d].dmarc ?? "", b[d].dmarc ?? ""]) })}\n`);
console.log(`${comunes.length} dominios comparados, ${fuera} fuera por error de lectura`);
