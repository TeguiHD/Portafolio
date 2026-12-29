#!/usr/bin/env node
/**
 * Arma public/mapa/relaves.json, lo que baja la página: nombre, faena, comuna, estado, volumen autorizado y posición.
 *   node scripts/mapa-terreno/relaves-pagina.mjs <relaves.json completo>
 * Quedan fuera los eliminados. Si el titular es una persona natural, la faena se omite: varias llevan su nombre.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ESTADO = { ACTIVO: "En uso", INACTIVO: "Sin uso", ABANDONADO: "Abandonado", "EN CONSTRUCCION": "En construcción", "EN REVISION": "En revisión" };
const MENOR = new Set(["de", "del", "la", "las", "los", "el", "y", "e"]);
const nombre = (s) => s.trim().split(/\s+/).map((p, i) => { const m = p.toLowerCase(); return /^([IVX]+|.*\d.*)$/.test(p) ? p : i && MENOR.has(m) ? m : m.replace(/\p{L}/u, (l) => l.toUpperCase()); }).join(" ");

const { campos, filas } = JSON.parse(readFileSync(process.argv[2], "utf8")), k = (f, c) => f[campos.indexOf(c)];
const salen = filas.filter((f) => ESTADO[k(f, "estado")]).map((f) => [nombre(k(f, "nombre")), k(f, "empresa") === "Persona natural" ? "" : nombre(k(f, "faena")), k(f, "comuna"), ESTADO[k(f, "estado")], k(f, "volumen_autorizado") || null, k(f, "lat"), k(f, "lon")]);
writeFileSync(join(dirname(fileURLToPath(import.meta.url)), "../../public/mapa/relaves.json"), JSON.stringify(salen));
console.log(`${salen.length} de ${filas.length} depósitos`);
