#!/usr/bin/env node
/**
 * Arma lo que /emergencia y /emergencia/kit bajan aparte del HTML y anota sus versiones en src/modules/emergencia/version.json.
 *
 *   node scripts/emergencia/armar.mjs                     compila los programas: cliente/cerca.ts y kit/cliente/kit.ts → public/emergencia/cerca.js y kit.js
 *   node scripts/emergencia/armar.mjs --planos <carpeta>  junta además los planos que dejó planos.py en un solo archivo, todo.json.gz
 *
 * Los planos no van en git: todo.json.gz queda en ~/.cache/devnico-modelos/mapa/evacuacion/ y scripts/mapa-base.mjs lo reparte por comuna.
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { build } from "esbuild";

const APP = join(dirname(fileURLToPath(import.meta.url)), "../.."), VERSION = join(APP, "src/modules/emergencia/version.json"), huella = (b) => createHash("sha256").update(b).digest("hex");
const v = JSON.parse(await readFile(VERSION, "utf8")), directo = process.argv[1] === fileURLToPath(import.meta.url), i = directo ? process.argv.indexOf("--planos") : -1;
if (i > 0) {
    const de = process.argv[i + 1], a = join(process.env.MODELOS_GENERADOS ?? join(homedir(), ".cache/devnico-modelos"), "mapa/evacuacion"), lee = async (n) => JSON.parse(await readFile(join(de, n), "utf8")), planos = {};
    for (const n of (await readdir(de)).filter((x) => /^\d{5}\.json$/.test(x)).sort()) planos[n.slice(0, 5)] = await lee(n);
    const b = gzipSync(JSON.stringify({ indice: await lee("indice.json"), planos }), { level: 9 });
    await mkdir(a, { recursive: true }); await writeFile(join(a, "todo.json.gz"), b); v.planos = huella(b); console.log(`${Object.keys(planos).length} planos, ${b.length} bytes`);
}
/** Los programas no llevan su propia versión adentro: la sacan de la dirección con que se pidieron. */
export const PROGRAMAS = { programa: ["cerca.js", "cliente/cerca.ts"], kit: ["kit.js", "kit/cliente/kit.ts"], manual: ["manual.js", "../manual/cliente/manual.ts"], nudos: ["nudos.js", "../manual/cliente/nudos.ts"], comida: ["comida.js", "../manual/cliente/comida.ts"], frases: ["frases.js", "../manual/cliente/frases.ts"], norte: ["norte.js", "../manual/cliente/norte.ts"] };
export const compila = async (cual = "programa") => (await build({ entryPoints: [join(APP, "src/modules/emergencia", PROGRAMAS[cual][1])], bundle: true, minify: true, format: "esm", target: ["es2022", "safari16"], tsconfig: join(APP, "tsconfig.json"), write: false, legalComments: "none", define: { "process.env.NODE_ENV": '"production"' }, plugins: [{ name: "solo-planos", setup(b) { b.onLoad({ filter: /emergencia\/version\.json$/ }, async () => ({ contents: JSON.stringify({ planos: v.planos.slice(0, 12) }), loader: "json" })); } }] })).outputFiles[0].contents;
if (directo) {
    await mkdir(join(APP, "public/emergencia"), { recursive: true });
    for (const [cual, [archivo]] of Object.entries(PROGRAMAS)) { const b = await compila(cual); await writeFile(join(APP, "public/emergencia", archivo), b); v[cual] = huella(b).slice(0, 12); console.log(`${archivo}: ${b.length} bytes, ${gzipSync(b).length} comprimido`); }
    // Los pesos del buscador del manual los deja scripts/manual/entrenar.py.
    v.pesos = huella(await readFile(join(APP, "public/emergencia/pesos.json"))).slice(0, 12);
    // Los dibujos los deja escenas.mjs: una sola versión para todos.
    const escenas = join(APP, "public/emergencia/escenas"), sello = createHash("sha256"); for (const f of (await readdir(escenas)).sort()) sello.update(f).update(await readFile(join(escenas, f)));
    v.escenas = sello.digest("hex").slice(0, 12);
    await writeFile(VERSION, `${JSON.stringify(v)}\n`);
}
