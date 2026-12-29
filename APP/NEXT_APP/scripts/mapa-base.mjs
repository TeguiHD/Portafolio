#!/usr/bin/env node
/**
 * Deja los archivos del mapa en public/ia/mapa/, que no van en git (150 MB), y comprueba el SHA-256 de cada uno: el fondo de calles
 * (chile-z11) y las capas del terreno, cuya huella está en src/modules/mapa/capas/terreno.json.
 *
 *   node scripts/mapa-base.mjs             copia desde ~/.cache/devnico-modelos/mapa/ (o MODELOS_GENERADOS) y comprueba
 *   node scripts/mapa-base.mjs --revisar   solo comprueba los que están puestos
 *   node scripts/mapa-base.mjs --calles <carpeta> [--revisar]
 *                                          lo mismo con el mapa hasta la calle (306 MB). No va en public/ para que no engorde la imagen: la
 *                                          carpeta se monta como volumen y se nombra en MAPA_DATOS. En desarrollo basta apuntarla a la de origen.
 *
 * El fondo es un recorte de Protomaps (https://docs.protomaps.com/basemaps/downloads), con datos de OpenStreetMap: licencia ODbL 1.0, hay que
 * escribir «© OpenStreetMap» en el mapa. Se rehace con go-pmtiles (https://github.com/protomaps/go-pmtiles) y dos recortes: el país
 * (niveles 0 a 11, con una región algo más ancha que el contorno) y las islas (Pascua, Juan Fernández y Alejandro Selkirk, 8 a 11).
 *
 *   pmtiles extract https://build.protomaps.com/20261228.pmtiles pais.pmtiles --region=scripts/estudio-mapa/region-pais.geojson --maxzoom=11
 *   pmtiles extract https://build.protomaps.com/20261228.pmtiles islas.pmtiles --region=scripts/estudio-mapa/region-islas.geojson --minzoom=8 --maxzoom=11
 *   pmtiles merge pais.pmtiles islas.pmtiles chile-z11.pmtiles && pmtiles verify chile-z11.pmtiles
 *
 * El mapa hasta la calle son tres archivos, y salen de la misma copia del planeta:
 *
 *   pmtiles extract https://build.protomaps.com/20261228.pmtiles chile-0-15.pmtiles --region=scripts/estudio-mapa/region-pais.geojson --maxzoom=15
 *   pmtiles extract https://build.protomaps.com/20261228.pmtiles islas-0-15.pmtiles --region=scripts/estudio-mapa/region-islas.geojson --minzoom=8 --maxzoom=15
 *   pmtiles extract https://build.protomaps.com/20261228.pmtiles mundo-0-8.pmtiles --maxzoom=8
 *   node --import tsx scripts/mapa-calles.mts mundo.pmtiles calles 0-7 mundo-0-8.pmtiles
 *   node --import tsx scripts/mapa-calles.mts chile.pmtiles calles 8-14 chile-0-15.pmtiles islas-0-15.pmtiles
 *   node --import tsx scripts/mapa-calles.mts casas.pmtiles casas 15-15 chile-0-15.pmtiles islas-0-15.pmtiles
 *
 * Protomaps guarda solo las copias diarias recientes: al rehacerlo cambian la fecha, el tamaño y el SHA-256 de abajo.
 * Las capas del terreno se rehacen con scripts/mapa-terreno/.
 * Los planos de evacuación (evacuacion/) salen de un solo archivo, todo.json.gz, que arma scripts/emergencia/armar.mjs: aquí se reparte por comuna.
 */
import { createHash } from "node:crypto";
import { createReadStream, existsSync, readFileSync } from "node:fs";
import { copyFile, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";

const APP = join(dirname(fileURLToPath(import.meta.url)), ".."), DESDE = join(process.env.MODELOS_GENERADOS ?? join(homedir(), ".cache", "devnico-modelos"), "mapa");
const args = process.argv.slice(2), i = args.indexOf("--calles"), CALLES = i < 0 ? null : args[i + 1];
const HASTA = CALLES ?? join(APP, "public/ia/mapa"), ARCHIVOS = CALLES ? [
    { archivo: "mundo.pmtiles", sha256: "c30097553c1c376619ae66df0e08cd5b5012d89c037cf9978ea7d43f8a6a5ee7" },
    { archivo: "chile.pmtiles", sha256: "1f10d9240eb03e7d3d6005393e35326576099197d35c5a41fb484eacfd34a2b1" },
    { archivo: "casas.pmtiles", sha256: "9ca59530844a6647b08f00b03ec6d8edf0c42dbc82e3d303001edcf5790fb418" },
] : [
    { archivo: "chile-z11.pmtiles", sha256: "6407a211d27bb99f40266bc1e42296de54fd65d9e4958b818fa61b384884a369" },
    { archivo: "evacuacion/todo.json.gz", sha256: JSON.parse(readFileSync(join(APP, "src/modules/emergencia/version.json"), "utf8")).planos },
    ...JSON.parse(readFileSync(join(APP, "src/modules/mapa/capas/terreno.json"), "utf8")).capas.filter((c) => c.archivo.endsWith(".pmtiles")),
];
const huella = async (ruta) => { const h = createHash("sha256"); for await (const b of createReadStream(ruta)) h.update(b); return h.digest("hex"); };
const falla = (texto) => { console.error(texto); process.exit(1); };

if (i >= 0 && (!CALLES || CALLES.startsWith("--"))) falla("Falta la carpeta: --calles <carpeta>");
await mkdir(CALLES ? HASTA : join(HASTA, "evacuacion"), { recursive: true });
for (const { archivo, sha256 } of ARCHIVOS) {
    const destino = join(HASTA, archivo), origen = join(DESDE, archivo);
    if (existsSync(destino) && await huella(destino) === sha256) continue;
    if (process.argv.includes("--revisar")) falla(`Falta o no coincide: ${archivo}`);
    if (!existsSync(origen)) falla(`No está ${origen}. Arriba se explica cómo rehacerlo.`);
    const temporal = `${destino}.parte`; await copyFile(origen, temporal);
    if (await huella(temporal) !== sha256) { await rm(temporal); falla(`${archivo} no coincide con su SHA-256: no se puso.`); }
    await rename(temporal, destino); console.log(`Puesto: ${archivo}`);
}
if (!CALLES) {
    const E = join(HASTA, "evacuacion"), { indice, planos } = JSON.parse(gunzipSync(await readFile(join(E, "todo.json.gz"))));
    for (const [n, d] of [["indice", indice], ...Object.entries(planos)]) await writeFile(join(E, `${n}.json`), JSON.stringify(d));
}
console.log(`Los ${ARCHIVOS.length} archivos del mapa están puestos y coinciden.`);
