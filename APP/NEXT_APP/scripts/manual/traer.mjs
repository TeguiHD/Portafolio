#!/usr/bin/env node
/**
 * Trae al sitio las fichas del manual que ya leyó quien tenía que leerlas. Las demás se quedan fuera del repositorio.
 *
 *   node scripts/manual/traer.mjs <carpeta> <AAAA-MM-DD de la revisión> <ficha> [ficha…]     agrega o reemplaza esas fichas
 *
 * No viajan las notas de trabajo ni las citas textuales de las guías: el sitio resume con palabras propias y enlaza a la fuente.
 */
import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SALIDA = join(dirname(fileURLToPath(import.meta.url)), "../../src/modules/manual/fichas.json"), [de, revisada, ...ids] = process.argv.slice(2);
if (!ids.length || !/^\d{4}-\d\d-\d\d$/.test(revisada)) { console.error("uso: traer.mjs <carpeta> <AAAA-MM-DD> <ficha> [ficha…]"); process.exit(1); }
const ya = JSON.parse(await readFile(SALIDA, "utf8").catch(() => "[]")), CAMPOS = ["urgencia", "pasos", "casos", "no", "sin_esto", "despues", "saber", "sinonimos"];
for (const id of ids) {
    const f = JSON.parse(await readFile(join(de, `${id}.json`), "utf8"));
    if (f.espera !== "") { console.error(`${id}: todavía no la lee ${f.espera ?? "nadie"}, no se trae`); process.exit(1); }
    const nueva = { id, titulo: f.titulo, ...(f.clase ? { clase: f.clase } : {}), certeza: f.certeza, certeza_nota: f.certeza_nota, revisada, vence: f.vence };
    for (const c of CAMPOS) nueva[c] = f[c] ?? [];
    nueva.fuentes = f.fuentes.map(({ n, quien, titulo, url, fecha, donde }) => ({ n, quien, titulo, url, fecha, donde: donde ?? "" }));
    const i = ya.findIndex((x) => x.id === id); if (i < 0) ya.push(nueva); else ya[i] = nueva; console.log(id);
}
await writeFile(SALIDA, `${JSON.stringify(ya.sort((a, b) => (a.id < b.id ? -1 : 1)), null, 1)}\n`);
