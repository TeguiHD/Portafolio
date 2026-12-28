/**
 * Arma src/modules/investigacion/terremotos/datos.json con el catálogo del USGS.
 * Uso: node scripts/estudio-terremotos/armar.mjs <carpeta con usgs/chile-*.csv, usgs/mundo-m65-1973-2026.csv y usgs-creencias.json>
 * Los CSV salen de https://earthquake.usgs.gov/fdsnws/event/1/query con format=csv. Los tiempos quedan en centésimas de día desde el 1 de enero de 1985.
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const origen = process.argv[2], INICIO = Date.UTC(1985, 0, 1), CENT = 864e3, DIA = 100, FIN = Date.UTC(2026, 11, 28);
const LIMITES = [-17.5, -23, -28, -33, -38.5, -45.5], CORTE = 4.8;
const partir = (l) => [...l.matchAll(/("([^"]*)"|[^,]*)(,|$)/g)].map((m) => m[2] ?? m[1]);
const leer = (f) => { const [cab, ...filas] = readFileSync(`${origen}/usgs/${f}`, "utf8").trim().split(/\r?\n/).map(partir); return filas.map((r) => Object.fromEntries(cab.map((c, i) => [c, r[i]]))); };
const cent = (r) => (Date.parse(r.time) - INICIO) / CENT, km = (a, b) => Math.hypot((a.la - b.la) * 111.19, (a.lo - b.lo) * 111.19 * Math.cos((((a.la + b.la) / 2) * Math.PI) / 180));
const sismo = (r) => ({ t: cent(r), la: Number(r.latitude), lo: Number(r.longitude), prof: Number(r.depth || 33), mag: Number(r.mag) });

const unicos = new Map(readdirSync(`${origen}/usgs`).filter((f) => /^chile-.*\.csv$/.test(f)).flatMap(leer).filter((r) => r.mag && r.type === "earthquake").map((r) => [r.id, sismo(r)]));
const chile = [...unicos.values()].filter((s) => s.la <= -17.5 && s.la >= -45.5 && s.lo >= -76.5 && s.lo <= -69 && s.prof <= 60).sort((a, b) => a.t - b.t);
const mundo = leer("mundo-m65-1973-2026.csv").filter((r) => r.mag).map(sismo), zonaDe = (la) => LIMITES.slice(1).findIndex((l) => la >= l);

const tiempos = LIMITES.slice(1).map((_, z) => chile.filter((s) => zonaDe(s.la) === z && s.mag >= CORTE && s.t > -60 * DIA).map((s) => Math.round(s.t)));
// Un 7 o más cuenta como terremoto grande si en el año anterior no hubo otro igual o mayor a menos de 500 km: si lo hubo, es una réplica.
const grandes = chile.filter((s) => s.mag >= 7 && s.t >= 0 && !mundo.some((m) => s.t - m.t > 0 && s.t - m.t <= 365 * DIA && m.mag >= s.mag && km(s, m) <= 500)).map((s) => [zonaDe(s.la), Math.round(s.t), s.mag, new Date(INICIO + s.t * CENT).toISOString().slice(0, 10)]);
const sietes = LIMITES.slice(1).map((_, z) => mundo.filter((m) => m.mag >= 7 && m.la >= LIMITES[z + 1] - 2 && m.la <= LIMITES[z] + 2 && m.lo >= -76.5 && m.lo <= -69 && m.t > -400 * DIA).map((m) => Math.round(m.t)).sort((a, b) => a - b));

// Para dibujar: lo más alto que llegó en cada mes la cuenta de sismos en 30 días.
const meses = Array.from({ length: 505 }, (_, m) => (Date.UTC(1985, m, 1) - INICIO) / CENT);
const curvas = tiempos.map((ts) => meses.slice(0, 504).map((a, m) => { const cuenta = (t) => ts.filter((x) => x <= t && t < x + 30 * DIA).length; return Math.max(cuenta(a), ...ts.filter((t) => t >= a && t < meses[m + 1]).map(cuenta)); }));

const creencias = JSON.parse(readFileSync(`${origen}/usgs-creencias.json`, "utf8")), luna = { con: creencias["con réplicas"].luna.octavos, sin: creencias["sin réplicas"].luna.octavos };
// Del examen del modelo de réplicas: sismos de cada día desde el 27 de febrero de 2010 y lo que esperaba la medianoche anterior.
const replicas = { hubo: [172, 64, 34, 27, 13, 9, 14, 7, 9, 18, 5, 12], esperaba: [0.1, 17.8, 10.5, 7.2, 5.9, 4.9, 3.9, 4, 3.2, 3.2, 3.2, 2.6] };
const zonas = tiempos.map((t) => t.map((v, i) => (i ? v - t[i - 1] : v)));
writeFileSync("src/modules/investigacion/terremotos/datos.json", `${JSON.stringify({ fin: (FIN - INICIO) / CENT, zonas, grandes, sietes, curvas, luna, replicas })}\n`);
console.log("sismos por zona", tiempos.map((t) => t.length), "grandes", grandes.length, "cuenta más alta", curvas.map((c) => Math.max(...c)));
