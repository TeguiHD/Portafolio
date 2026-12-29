#!/usr/bin/env node
/**
 * Deja el fondo del mapa en public/ia/mapa/chile-z11.pmtiles, que no va en git (55 MB), y comprueba su SHA-256.
 *
 *   node scripts/mapa-base.mjs             copia desde ~/.cache/devnico-modelos/mapa/ (o MODELOS_GENERADOS) y comprueba
 *   node scripts/mapa-base.mjs --revisar   solo comprueba el que está puesto
 *
 * Es un recorte de Protomaps (https://docs.protomaps.com/basemaps/downloads), con datos de OpenStreetMap: licencia ODbL 1.0, hay que
 * escribir «© OpenStreetMap» en el mapa. Se rehace con go-pmtiles (https://github.com/protomaps/go-pmtiles) y dos recortes: el país
 * (niveles 0 a 11, con una región algo más ancha que el contorno) y las islas (Pascua, Juan Fernández y Alejandro Selkirk, 8 a 11).
 *
 *   pmtiles extract https://build.protomaps.com/20261228.pmtiles pais.pmtiles --region=scripts/estudio-mapa/region-pais.geojson --maxzoom=11
 *   pmtiles extract https://build.protomaps.com/20261228.pmtiles islas.pmtiles --region=scripts/estudio-mapa/region-islas.geojson --minzoom=8 --maxzoom=11
 *   pmtiles merge pais.pmtiles islas.pmtiles chile-z11.pmtiles && pmtiles verify chile-z11.pmtiles
 *
 * Protomaps guarda solo las copias diarias recientes: al rehacerlo cambian la fecha, el tamaño y el SHA-256 de abajo.
 */
import { createHash } from "node:crypto";
import { createReadStream, existsSync } from "node:fs";
import { copyFile, mkdir, rename, rm } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SHA = "6407a211d27bb99f40266bc1e42296de54fd65d9e4958b818fa61b384884a369", NOMBRE = "chile-z11.pmtiles";
const destino = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "ia", "mapa", NOMBRE), origen = join(process.env.MODELOS_GENERADOS ?? join(homedir(), ".cache", "devnico-modelos"), "mapa", NOMBRE);
const huella = async (ruta) => { const h = createHash("sha256"); for await (const b of createReadStream(ruta)) h.update(b); return h.digest("hex"); };

if (existsSync(destino) && await huella(destino) === SHA) { console.log("El fondo del mapa está puesto y coincide."); process.exit(0); }
if (process.argv.includes("--revisar")) { console.error(`Falta o no coincide: ${destino}`); process.exit(1); }
if (!existsSync(origen)) { console.error(`No está ${origen}. Arriba se explica cómo rehacerlo.`); process.exit(1); }
await mkdir(dirname(destino), { recursive: true });
const temporal = `${destino}.parte`; await copyFile(origen, temporal);
if (await huella(temporal) !== SHA) { await rm(temporal); console.error("El archivo no coincide con su SHA-256: no se puso."); process.exit(1); }
await rename(temporal, destino); console.log(`Puesto: ${destino}`);
