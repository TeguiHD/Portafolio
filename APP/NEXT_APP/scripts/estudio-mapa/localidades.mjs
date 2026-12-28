#!/usr/bin/env node
/**
 * Ciudades y pueblos de Chile para decir «a 6 km de…» (src/modules/mapa/datos/localidades.json).
 *
 *   node scripts/estudio-mapa/localidades.mjs [fondo.pmtiles]
 *
 * Salen del fondo de mapa propio (OpenStreetMap, ODbL). Se guardan las ciudades, los pueblos y las aldeas (`city`, `town`, `village`)
 * que caen en una comuna de Chile; los caseríos quedan fuera porque casi nadie los ubica.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { Comunas } from "../../src/modules/mapa/geo.ts";
import { lugaresDe } from "./lugares.mjs";

// Tres pueblos del otro lado que quedan a menos de 1 km de la línea; el margen hace falta por los de la costa.
const VECINOS = new Set(["Ladislao Cabrera", "Pisiga Bolívar", "Carrenleufú"]), CLASE = { city: 3, town: 2, village: 1 };
const comunas = new Comunas(JSON.parse(readFileSync("src/modules/mapa/datos/comunas.json", "utf8"))), salen = new Map();
for await (const l of lugaresDe(process.argv[2] ?? "public/ia/mapa/chile-z11.pmtiles")) if (l.tipo === "locality" && CLASE[l.clase] && !VECINOS.has(l.nombre) && comunas.de(l.la, l.lo, 1)) salen.set(`${l.nombre} ${l.la.toFixed(1)} ${l.lo.toFixed(1)}`, [l.nombre, l.la, l.lo, CLASE[l.clase]]);
const lista = [...salen.values()].sort((a, b) => b[1] - a[1]); writeFileSync("src/modules/mapa/datos/localidades.json", `[\n${lista.map((l) => JSON.stringify(l)).join(",\n")}\n]\n`);
console.log("localidades", lista.length, [3, 2, 1].map((c) => lista.filter((l) => l[3] === c).length));
