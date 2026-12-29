/**
 * Guarda una foto por hora de lo que solo se publica «ahora» (aeropuertos, aire, ríos y cortes), para poder decir qué subió y qué bajó desde
 * ayer. Corre una vez y termina.
 *
 *   Empaquetar:  node_modules/.bin/esbuild scripts/mundo/memoria.mts --bundle --platform=node --format=esm --target=node22 --outfile=memoria-mundo.mjs
 *   Correr:      MUNDO_DIR=/ruta/de/la/carpeta node memoria-mundo.mjs
 */
import { mkdir, open, readFile, rename } from "node:fs/promises";
import { join } from "node:path";
import { ARCHIVO as CORTES, leeCortes } from "../../src/modules/mapa/cortes/tipos-mundo";
import { toma } from "../../src/modules/mapa/pais/toma";
import { anota, ARCHIVO, GUARDADO, leeAyer, leeMemoria, paraLaWeb } from "../../src/modules/mapa/pais/memoria";
import { pedirA } from "../../src/modules/mapa/servidor/red";

const carpeta = process.env.MUNDO_DIR;
if (!carpeta) {
    console.error("Falta MUNDO_DIR: la carpeta donde se escribe la memoria.");
    process.exit(2);
}
async function escribe(nombre: string, s: string) {
    const provisorio = join(carpeta!, `.${nombre}.${process.pid}`), f = await open(provisorio, "w", 0o644);
    try { await f.writeFile(s); await f.sync(); } finally { await f.close(); }
    await rename(provisorio, join(carpeta!, nombre));
}
const inicio = Date.now(), ahora = Math.floor(inicio / 60_000), pide = pedirA(new Set(["aviationweather.gov", "sinca.mma.gob.cl", "rest-sit.mop.gob.cl"]));
await mkdir(carpeta, { recursive: true });
const { foto, fallas } = await toma(pide, ahora, async () => leeCortes(await readFile(join(carpeta, CORTES), "utf8")));
const previas = await readFile(join(carpeta, GUARDADO), "utf8").then(leeMemoria).catch(() => []);
const fotos = anota(previas, foto), web = JSON.stringify(paraLaWeb(fotos, ahora));
leeAyer(web);
await escribe(GUARDADO, JSON.stringify(fotos));
await escribe(ARCHIVO, web);
for (const f of fallas) console.warn(`aviso: ${f}`);
console.log(`${Object.keys(foto.medido).length} aeropuertos, ${Object.keys(foto.aire ?? {}).length} estaciones de aire; ${fotos.length} fotos guardadas. ${((Date.now() - inicio) / 1000).toFixed(1)} s`);
process.exit();
