#!/usr/bin/env node
/**
 * La lista del selector de países de /mapa: letras, nombre y la caja que lo encuadra. Sale de datos/paises.json y datos/ciudades.json, que no
 * pasan al navegador porque pesan un mega. Se corre después de scripts/mundo/paises.mjs:
 *
 *   node scripts/mundo/lista-paises.mjs
 *
 * Quedan fuera los territorios que no tienen nombre en la lista de ciudades.
 */
import { readFileSync, writeFileSync } from "node:fs";

const EN = new URL("../../src/modules/mapa/datos/", import.meta.url), lee = (n) => JSON.parse(readFileSync(new URL(n, EN), "utf8"));
const nombres = new Map(Object.entries(lee("ciudades.json").paises)), { cajas } = lee("paises.json"), orden = new Intl.Collator("es");
const l = Object.entries(cajas).flatMap(([iso, caja]) => (nombres.has(iso) && iso !== "CL" ? [[iso, nombres.get(iso), caja]] : [])).sort((a, b) => orden.compare(a[1], b[1]));
writeFileSync(new URL("paises-lista.json", EN), `[\n${l.map((x) => JSON.stringify(x)).join(",\n")}\n]\n`);
console.log(`${l.length} países`);
