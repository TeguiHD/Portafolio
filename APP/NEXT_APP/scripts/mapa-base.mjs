#!/usr/bin/env node
/**
 * Deja los archivos del mapa en public/ia/mapa/, que no van en git (150 MB), y comprueba el SHA-256 de cada uno: el fondo de calles
 * (chile-z11) y las capas del terreno, cuya huella está en src/modules/mapa/capas/terreno.json.
 *
 *   node scripts/mapa-base.mjs             copia desde ~/.cache/devnico-modelos/mapa/ (o MODELOS_GENERADOS) y comprueba
 *   node scripts/mapa-base.mjs --revisar   solo comprueba los que están puestos
 *
 * El fondo es un recorte de Protomaps (https://docs.protomaps.com/basemaps/downloads), con datos de OpenStreetMap: licencia ODbL 1.0, hay que
 * escribir «© OpenStreetMap» en el mapa. Se rehace con go-pmtiles (https://github.com/protomaps/go-pmtiles) y dos recortes: el país
 * (niveles 0 a 11, con una región algo más ancha que el contorno) y las islas (Pascua, Juan Fernández y Alejandro Selkirk, 8 a 11).
 *
 *   pmtiles extract https://build.protomaps.com/20261228.pmtiles pais.pmtiles --region=scripts/estudio-mapa/region-pais.geojson --maxzoom=11
 *   pmtiles extract https://build.protomaps.com/20261228.pmtiles islas.pmtiles --region=scripts/estudio-mapa/region-islas.geojson --minzoom=8 --maxzoom=11
 *   pmtiles merge pais.pmtiles islas.pmtiles chile-z11.pmtiles && pmtiles verify chile-z11.pmtiles
 *
 * Protomaps guarda solo las copias diarias recientes: al rehacerlo cambian la fecha, el tamaño y el SHA-256 de abajo.
 * Las capas del terreno se rehacen con scripts/mapa-terreno/.
 */
import { createHash } from "node:crypto";
import { createReadStream, existsSync, readFileSync } from "node:fs";
import { copyFile, mkdir, rename, rm } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const APP = join(dirname(fileURLToPath(import.meta.url)), ".."), DESDE = join(process.env.MODELOS_GENERADOS ?? join(homedir(), ".cache", "devnico-modelos"), "mapa");
const ARCHIVOS = [
    { archivo: "chile-z11.pmtiles", sha256: "6407a211d27bb99f40266bc1e42296de54fd65d9e4958b818fa61b384884a369" },
    ...JSON.parse(readFileSync(join(APP, "src/modules/mapa/capas/terreno.json"), "utf8")).capas.filter((c) => c.archivo.endsWith(".pmtiles")),
];
const huella = async (ruta) => { const h = createHash("sha256"); for await (const b of createReadStream(ruta)) h.update(b); return h.digest("hex"); };
const falla = (texto) => { console.error(texto); process.exit(1); };

await mkdir(join(APP, "public/ia/mapa"), { recursive: true });
for (const { archivo, sha256 } of ARCHIVOS) {
    const destino = join(APP, "public/ia/mapa", archivo), origen = join(DESDE, archivo);
    if (existsSync(destino) && await huella(destino) === sha256) continue;
    if (process.argv.includes("--revisar")) falla(`Falta o no coincide: ${archivo}`);
    if (!existsSync(origen)) falla(`No está ${origen}. Arriba se explica cómo rehacerlo.`);
    const temporal = `${destino}.parte`; await copyFile(origen, temporal);
    if (await huella(temporal) !== sha256) { await rm(temporal); falla(`${archivo} no coincide con su SHA-256: no se puso.`); }
    await rename(temporal, destino); console.log(`Puesto: ${archivo}`);
}
console.log(`Los ${ARCHIVOS.length} archivos del mapa están puestos y coinciden.`);
