#!/usr/bin/env node
/**
 * Un punto por comuna, donde vive la gente y no en el centro geométrico (src/modules/mapa/datos/centros.json).
 *
 *   node scripts/estudio-mapa/centros.mjs <fondo de nivel 12.pmtiles> public/ia/mapa/chile-z11.pmtiles
 *
 * Regla: la localidad que se llama como la comuna, si no es un caserío; si no hay, la más poblada según OpenStreetMap (ODbL). Hace falta el
 * nivel 12 porque en el 11 no vienen los barrios, y varias comunas de Santiago están ahí como barrio;
 * las islas se sacan del fondo del sitio.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { Comunas } from "../../src/modules/mapa/geo.ts";
import { lugaresDe } from "./lugares.mjs";

const VECINOS = new Set(["Ladislao Cabrera", "Pisiga Bolívar", "Carrenleufú"]), ORDEN = { city: 5, town: 4, suburb: 3, village: 2, hamlet: 1 };
/** Cabeceras que la regla no encuentra: la más poblada es un campamento o la comuna se llama como un pueblo que no lo es. */
const CABECERA = { 8312: "Huépil", 12104: "Villa Punta Delgada", 12303: "Cameron", 12402: "Cerro Castillo", 11302: "Villa O'Higgins" };
const plano = (s) => s.normalize("NFD").toLowerCase().replace(/[^a-z]/g, ""), comunas = new Comunas(JSON.parse(readFileSync("src/modules/mapa/datos/comunas.json", "utf8"))), por = new Map();
for (const ruta of process.argv.slice(2)) for await (const l of lugaresDe(ruta)) { if (!ORDEN[l.clase] || VECINOS.has(l.nombre)) continue; const c = comunas.de(l.la, l.lo, 1); if (c) (por.get(c.c) ?? por.set(c.c, []).get(c.c)).push(l); }

/** El punto más metido hacia adentro, en una cuadrícula: solo para la comuna que no trae ningún nombre. */
function interior(codigo) {
    const t = comunas.trazos(codigo), xs = t.flatMap((v) => [...v].filter((_, i) => i % 2 === 0)), ys = t.flatMap((v) => [...v].filter((_, i) => i % 2)), [o, e, s, n] = [xs, xs, ys, ys].map((l, i) => l.reduce((a, b) => (i % 2 ? Math.max(a, b) : Math.min(a, b)))); let m = -1, p;
    for (let i = 1; i < 60; i++) for (let j = 1; j < 60; j++) { const la = s + (n - s) * i / 60, lo = o + (e - o) * j / 60; if (comunas.de(la, lo)?.c !== codigo) continue; let d = Infinity; for (let k = 0; k < xs.length; k++) d = Math.min(d, Math.hypot((xs[k] - lo) * .8, ys[k] - la)); if (d > m) { m = d; p = { la: +la.toFixed(3), lo: +lo.toFixed(3) }; } }
    return p;
}
const salen = [], otros = [], adentro = [];
for (const { c, n } of comunas.lista) {
    if (c === 12202) { salen.push([c, n, -62.2, -58.96]); continue; } // Villa Las Estrellas, en la base Frei
    const l = (por.get(c) ?? []).sort((a, b) => b.gente - a.gente || ORDEN[b.clase] - ORDEN[a.clase]), pide = CABECERA[c];
    const x = pide ? l.find((y) => y.nombre === pide) : l.find((y) => plano(y.nombre) === plano(n) && y.clase !== "hamlet") ?? l.find((y) => y.clase !== "hamlet") ?? l[0];
    if (pide && !x) throw new Error(`no está ${pide}`);
    if (x && plano(x.nombre) !== plano(n)) otros.push(`${n}: ${x.nombre} (${x.gente})`); if (!x) adentro.push(n);
    const p = x ?? interior(c); if (!p) throw new Error(`sin punto: ${c} ${n}`); salen.push([c, n, p.la, p.lo]);
}
writeFileSync("src/modules/mapa/datos/centros.json", `[\n${salen.sort((a, b) => a[0] - b[0]).map((x) => JSON.stringify(x)).join(",\n")}\n]\n`);
console.log("comunas", salen.length, "| con otro nombre", otros.length, otros.join("; "), "| punto interior:", adentro.join(", ") || "ninguna");
