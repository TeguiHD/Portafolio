/**
 * Lee los cortes de ruta que publican otros países y deja en MUNDO_DIR lo que sirve la web. Corre una vez y termina.
 *
 *   Empaquetar:  node_modules/.bin/esbuild scripts/mundo/cortes.mts --bundle --platform=node --format=esm --target=node22 --outfile=cortes-mundo.mjs
 *   Correr:      MUNDO_DIR=/ruta/de/la/carpeta node cortes-mundo.mjs
 *
 * Conviene una vuelta cada diez minutos: a cada fuente se le pide solo cuando le toca. Se leen de a una, porque dos archivos grandes a la vez
 * no caben en la memoria que tiene este paso.
 */
import { mkdir, open, readFile, rename } from "node:fs/promises";
import { join } from "node:path";
import { FUENTES, trae } from "../../src/modules/mapa/cortes/fuentes";
import { anota, junta, toca, type Guardado } from "../../src/modules/mapa/cortes/junta";
import { ARCHIVO, leeCortes } from "../../src/modules/mapa/cortes/tipos-mundo";

const carpeta = process.env.MUNDO_DIR, GUARDADO = "cortes-guardado.json";
if (!carpeta) {
    console.error("Falta MUNDO_DIR: la carpeta donde se escriben los cortes.");
    process.exit(2);
}
async function escribe(nombre: string, s: string) {
    const provisorio = join(carpeta!, `.${nombre}.${process.pid}`), f = await open(provisorio, "w", 0o644);
    try { await f.writeFile(s); await f.sync(); } finally { await f.close(); }
    await rename(provisorio, join(carpeta!, nombre));
}
const inicio = Date.now(), ahora = Math.floor(inicio / 60_000), vivas = FUENTES.filter((f) => !f.enPrueba);
await mkdir(carpeta, { recursive: true });
const g = (await readFile(join(carpeta, GUARDADO), "utf8").then(JSON.parse).catch(() => ({}))) as Guardado;
let pedidas = 0, fallas = 0;
for (const f of vivas) {
    if (!toca(f, g[f.id], ahora)) continue;
    pedidas++;
    try {
        const r = await trae(f, { ahora });
        g[f.id] = anota(g[f.id], r.cortes, r.generado, ahora);
        if (r.descartados) console.warn(`aviso: ${f.id} trae ${r.descartados} de ${r.vistos} avisos ilegibles`);
    } catch (e) {
        fallas++;
        console.warn(`aviso: ${f.id}: ${e instanceof Error ? e.message : "falla"}`);
    }
}
const x = junta(vivas, g, ahora), s = JSON.stringify(x);
leeCortes(s);
await escribe(GUARDADO, JSON.stringify(Object.fromEntries(vivas.filter((f) => g[f.id]).map((f) => [f.id, g[f.id]]))));
await escribe(ARCHIVO, s);
console.log(`${x.cerrados} cerrados, ${x.aMedias} a medias, ${x.obras} obras y ${x.sinLugar} sin punto, de ${x.miradas} fuentes; ${pedidas} pedidas, ${fallas} fallaron. ${((Date.now() - inicio) / 1000).toFixed(1)} s, ${(s.length / 1e3).toFixed(0)} kB, memoria pico ${Math.round(process.resourceUsage().maxRSS / 1024)} MB.`);
process.exit();
