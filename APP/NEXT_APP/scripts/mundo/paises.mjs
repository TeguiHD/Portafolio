#!/usr/bin/env node
/**
 * Arma lo que hace falta para mirar un país cualquiera en /mapa:
 *
 *   src/modules/mapa/datos/paises.json            la forma de cada país (para saber en cuál cae un punto) y la caja que lo encuadra
 *   src/modules/mapa/datos/estaciones-mundo.json  los aeropuertos que informan el tiempo, con el nombre de su ciudad
 *
 *   node scripts/mundo/paises.mjs <carpeta con ne_10m_admin_0_countries.geojson, ne_10m_admin_0_map_units.geojson y stations.json.gz>
 *
 * Las formas son de Natural Earth 5.1.2 (dominio público), del repositorio nvkelso/natural-earth-vector; las estaciones, de
 * https://aviationweather.gov/data/cache/stations.cache.json.gz (dominio público).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";

const DE = process.argv[2], EN = fileURLToPath(new URL("../../src/modules/mapa/datos/", import.meta.url));
const lee = (n) => JSON.parse(readFileSync(join(DE, `${n}.geojson`), "utf8")).features;
const ciudades = JSON.parse(readFileSync(join(EN, "ciudades.json"), "utf8"));
const ESCALA = 100, /** En grados: un kilómetro y medio. */ TOLERANCIA = 0.014;

/** Trozos que Natural Earth separa y que no tienen código propio. Los que nadie habita o disputan varios países quedan sin país. */
const DE_QUIEN = { ESB: "CY", WSB: "CY", CYN: "CY", CNM: "CY", SOL: "SO", USG: "CU" };
/** Francia trae sus regiones de ultramar en la misma forma: se separan, porque la Guayana queda en Sudamérica. */
const formas = new Map(), pon = (iso, g) => { const l = g.type === "Polygon" ? [g.coordinates] : g.coordinates; formas.set(iso, [...(formas.get(iso) ?? []), ...l]); };
for (const { properties: p, geometry } of lee("ne_10m_admin_0_countries")) {
    const iso = DE_QUIEN[p.ADM0_A3] ?? p.ISO_A2_EH;
    if (iso !== "FR" && /^[A-Z]{2}$/.test(iso)) pon(iso, geometry);
}
for (const { properties: p, geometry } of lee("ne_10m_admin_0_map_units")) if (p.ADM0_A3 === "FRA") pon(p.ISO_A2_EH, geometry);

function simplifica(p, t) {
    const queda = new Uint8Array(p.length), pila = [[0, p.length - 1]]; queda[0] = queda[p.length - 1] = 1;
    while (pila.length) {
        const [a, b] = pila.pop(), [ax, ay] = p[a], dx = p[b][0] - ax, dy = p[b][1] - ay, l = Math.hypot(dx, dy); let peor = 0, k = -1;
        for (let i = a + 1; i < b; i++) { const d = l ? Math.abs((p[i][0] - ax) * dy - (p[i][1] - ay) * dx) / l : Math.hypot(p[i][0] - ax, p[i][1] - ay); if (d > peor) { peor = d; k = i; } }
        if (peor > t) { queda[k] = 1; pila.push([a, k], [k, b]); }
    }
    return p.filter((_, i) => queda[i]);
}
const area = (r) => { let s = 0; for (let i = 1; i < r.length; i++) s += r[i - 1][0] * r[i][1] - r[i][0] * r[i - 1][1]; return Math.abs(s / 2); };
const caja = (r) => r.reduce((c, [x, y]) => [Math.min(c[0], x), Math.min(c[1], y), Math.max(c[2], x), Math.max(c[3], y)], [Infinity, Infinity, -Infinity, -Infinity]);
/** Cuánto puede haber entre dos partes de un país para que las dos entren en el encuadre. Alaska, Rapa Nui o las Canarias quedan fuera a propósito. */
const SEPARA = 3, SEPARA_MAS = { MY: 7, GQ: 5, FJ: 1 };

const arcos = [], comunas = [], cajas = {};
for (const [iso, poligonos] of [...formas].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    const orden = poligonos.map((q) => ({ q, a: area(q[0]) })).sort((a, b) => b.a - a.a), mios = [];
    orden.forEach(({ q, a }, i) => {
        // Un islote de menos de dos kilómetros por lado no cambia en qué país cae un incendio; la isla más grande va siempre.
        if (i && a < 0.0004) return;
        for (const anillo of q) {
            const s = simplifica(anillo, Math.min(TOLERANCIA, Math.sqrt(area(anillo)) / 12)).map(([x, y]) => [Math.round(x * ESCALA), Math.round(y * ESCALA)]).filter((v, k, l) => !k || v[0] !== l[k - 1][0] || v[1] !== l[k - 1][1]);
            if (s.length < 4) continue;
            mios.push(arcos.length); let x = 0, y = 0;
            arcos.push(s.flatMap(([u, v]) => { const d = [u - x, v - y]; x = u; y = v; return d; }));
        }
    });
    comunas.push({ c: comunas.length, n: iso, a: [mios] });
    const c = caja(orden[0].q[0]), lim = SEPARA_MAS[iso] ?? SEPARA; let cambio = true; const quedan = orden.slice(1).filter((x) => x.a > orden[0].a * 0.002).map((x) => caja(x.q[0]));
    while (cambio) { cambio = false; for (let i = quedan.length - 1; i >= 0; i--) { const k = quedan[i]; if (k[0] > c[2] + lim || k[2] < c[0] - lim || k[1] > c[3] + lim || k[3] < c[1] - lim) continue; c[0] = Math.min(c[0], k[0]); c[1] = Math.min(c[1], k[1]); c[2] = Math.max(c[2], k[2]); c[3] = Math.max(c[3], k[3]); quedan.splice(i, 1); cambio = true; } }
    cajas[iso] = c.map((v) => Math.round(v * 10) / 10);
}
writeFileSync(join(EN, "paises.json"), `{"escala":${ESCALA},"arcos":[\n${arcos.map((a) => JSON.stringify(a)).join(",\n")}\n],"comunas":${JSON.stringify(comunas)},"cajas":${JSON.stringify(cajas)}}\n`);

// — Estaciones —
const RAD = Math.PI / 180, km = (a, b, c, d) => { const h = Math.sin(((c - a) * RAD) / 2) ** 2 + Math.cos(a * RAD) * Math.cos(c * RAD) * Math.sin(((d - b) * RAD) / 2) ** 2; return 12742 * Math.asin(Math.min(1, Math.sqrt(h))); };
const { Comunas } = await import("../../src/modules/mapa/geo.ts"), paises = new Comunas({ escala: ESCALA, arcos, comunas });
/** «Ezeiza/Ministro Pist Intl Arpt» queda en «Ezeiza»: sin ciudad cerca se usa el nombre del aeropuerto, sin las siglas. */
const limpia = (s) => s.split("/")[0].replace(/\b(Intl|Arpt|Airport|Aprt|Muni|Rgnl|Regional|Municipal|Fld|Field|AFB|AB|Aero|Aerodrome|Intl\.)\b/g, "").replace(/\s+/g, " ").replace(/[ ,.-]+$/, "").trim();
const todas = JSON.parse(gunzipSync(readFileSync(join(DE, "stations.json.gz"))).toString()).filter((s) => s.icaoId && /^[A-Z0-9]{4}$/.test(s.icaoId) && s.siteType?.includes("METAR") && Number.isFinite(s.lat) && Number.isFinite(s.lon)), porCiudad = new Map();
for (const s of todas) {
    const la = Math.round(s.lat * 1000) / 1000, lo = Math.round(s.lon * 1000) / 1000, iso = paises.de(la, lo, 25)?.n.replace("Antártica", "AQ") ?? "";
    if (!/^[A-Z]{2}$/.test(iso)) continue;
    // De las ciudades a menos de 35 km, la más grande; si empatan, la más cerca.
    let mejor = null; for (const [n, i, a, o, p] of ciudades.lugares) { if (i !== iso || Math.abs(a - la) > 0.4) continue; const d = km(la, lo, a, o); if (d <= 35 && (!mejor || p > mejor.p || (p === mejor.p && d < mejor.d))) mejor = { n, p, d }; }
    const n = mejor?.n ?? limpia(s.site ?? ""); if (!n) continue;
    const x = { k: s.icaoId, n, la, lo, iso, p: mejor?.p ?? 0, d: mejor?.d ?? 0, o: s.priority ?? 9 }, clave = mejor ? `${iso}|${n}` : `${iso}|${s.icaoId}`, l = porCiudad.get(clave); if (l) l.push(x); else porCiudad.set(clave, [x]);
}
// Una ciudad puede tener varios aeropuertos: van todos, del principal al último, y al leer se usa el primero que tenga dato.
const salen = [...porCiudad.values()].flatMap((l) => l.sort((a, b) => a.o - b.o || a.d - b.d).slice(0, 3)).sort((a, b) => (a.iso < b.iso ? -1 : a.iso > b.iso ? 1 : b.p - a.p || (a.n < b.n ? -1 : a.n > b.n ? 1 : a.o - b.o)));
writeFileSync(join(EN, "estaciones-mundo.json"), `[\n${salen.map((x) => JSON.stringify([x.k, x.n, x.la, x.lo, x.iso, x.p])).join(",\n")}\n]\n`);
console.log(`${comunas.length} países, ${arcos.length} anillos, ${arcos.reduce((s, a) => s + a.length / 2, 0)} puntos; ${salen.length} estaciones en ${new Set(salen.map((x) => x.iso)).size} países`);
