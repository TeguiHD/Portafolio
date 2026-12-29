/**
 * Lee el aire, la radiación y los vertidos que publican otros países y deja en MUNDO_DIR lo que sirve la web. Corre una vez y termina.
 *
 *   Empaquetar:  node_modules/.bin/esbuild scripts/mundo/ambiente.mts --bundle --platform=node --format=esm --target=node22 --outfile=ambiente-mundo.mjs
 *   Correr:      MUNDO_DIR=/ruta/de/la/carpeta node ambiente-mundo.mjs
 *
 * Conviene una vuelta cada veinte minutos: son 27 pedidos.
 */
import { mkdir, open, readFile, rename } from "node:fs/promises";
import { join } from "node:path";
import { SERVIDORES } from "../../src/modules/mapa/ambiente/fuentes";
import { junta, toma } from "../../src/modules/mapa/ambiente/junta";
import { acumula, anota, conAyer, fotoDe, leeBase, leeFotos } from "../../src/modules/mapa/ambiente/memoria";
import { ARCHIVO, BASE, GUARDADO, leeAmbiente } from "../../src/modules/mapa/ambiente/tipos";
import { pedirA } from "../../src/modules/mapa/servidor/red";

const carpeta = process.env.MUNDO_DIR;
if (!carpeta) {
    console.error("Falta MUNDO_DIR: la carpeta donde se escriben las mediciones.");
    process.exit(2);
}
async function escribe(nombre: string, s: string) {
    const provisorio = join(carpeta!, `.${nombre}.${process.pid}`), f = await open(provisorio, "w", 0o644);
    try { await f.writeFile(s); await f.sync(); } finally { await f.close(); }
    await rename(provisorio, join(carpeta!, nombre));
}
/** La primera vez no hay archivo. Uno que está y no se puede leer se dice: borra semanas de mediciones que nadie más guarda. */
async function lee<T>(nombre: string, abre: (s: string) => T, vacio: T): Promise<T> {
    let s: string;
    try { s = await readFile(join(carpeta!, nombre), "utf8"); } catch (e) { if ((e as NodeJS.ErrnoException).code === "ENOENT") return vacio; throw e; }
    try { return abre(s); } catch (e) { await rename(join(carpeta!, nombre), join(carpeta!, `${nombre}.malo`)); console.warn(`aviso: ${nombre} no se pudo leer y quedó aparte: ${e instanceof Error ? e.message : "falla"}`); return vacio; }
}
const inicio = Date.now(), ahora = Math.floor(inicio / 60_000);
await mkdir(carpeta, { recursive: true });
const antes = await lee(ARCHIVO, leeAmbiente, null), fotos = await lee(GUARDADO, leeFotos, []), base = await lee(BASE, leeBase, {});
const { x: visto, fallas } = junta(antes, await toma(pedirA(SERVIDORES), inicio), ahora), x = conAyer(visto, fotos);
for (const f of fallas) console.warn(`aviso: ${f}`);
const s = JSON.stringify(x);
leeAmbiente(s);
await escribe(ARCHIVO, s);
await escribe(GUARDADO, JSON.stringify(anota(fotos, fotoDe(visto))));
await escribe(BASE, JSON.stringify(acumula(base, x.lugares.radiacion, ahora)));
console.log(`${x.lugares.aire.length} de aire, ${x.lugares.radiacion.length} de radiación y ${x.lugares.vertidos.length} vertidos; ${fallas.length} fuentes fallaron. ${((Date.now() - inicio) / 1000).toFixed(1)} s, ${Math.round(process.resourceUsage().maxRSS / 1024)} MB.`);
process.exit();
