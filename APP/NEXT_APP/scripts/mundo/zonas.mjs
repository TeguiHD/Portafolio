#!/usr/bin/env node
/**
 * Arma `src/modules/mapa/datos/ciudades-zonas.json`: la zona horaria de cada ciudad de `ciudades.json`, en el mismo orden, y su nombre
 * internacional cuando es otro («London» para Londres), para encontrarla escriban lo que escriban. Solo lo lee el servidor.
 *
 *   node scripts/mundo/zonas.mjs <ne_10m_populated_places.geojson> [/usr/share/zoneinfo/zone.tab]
 *
 * Natural Earth, dominio público, el mismo archivo de ciudades.mjs. Trae zonas equivocadas (Santiago de Chile
 * sale en la de São Paulo) y atrasadas: solo se acepta una que la base oficial de zonas (IANA, dominio público) tenga para ese país. A las demás
 * se les pone la de la ciudad más cercana del mismo país.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const datos = (n) => fileURLToPath(new URL(`../../src/modules/mapa/datos/${n}`, import.meta.url));
const { lugares } = JSON.parse(readFileSync(datos("ciudades.json"), "utf8"));
const llave = (la, lo) => `${Math.round(la * 100)}|${Math.round(lo * 100)}`;
const fichas = new Map();
for (const { properties: p } of JSON.parse(readFileSync(process.argv[2] ?? "", "utf8")).features) {
    const k = llave(p.LATITUDE, p.LONGITUDE);
    fichas.set(k, [...(fichas.get(k) ?? []), p]);
}
/** Una misma zona tiene varios nombres: se comparan con el que usa el motor. */
const canonica = (z) => { try { return z ? new Intl.DateTimeFormat("es", { timeZone: z }).resolvedOptions().timeZone : null; } catch { return null; } };
const oficiales = new Map(), antartica = [];
for (const l of readFileSync(process.argv[3] ?? "/usr/share/zoneinfo/zone.tab", "utf8").split("\n")) {
    const [iso, donde, z] = l.split("\t");
    if (!z || l.startsWith("#")) continue;
    if (!canonica(z)) throw new Error(`este Node no conoce ${z}`);
    // Las bases de la Antártica usan la hora de quien las abastece: va la de la base más cercana de la lista.
    if (iso === "AQ") { const m = /^([+-])(\d\d)(\d\d)\d*([+-])(\d{3})(\d\d)/.exec(donde); antartica.push([canonica(z), iso, Number(m[1] + 1) * (+m[2] + m[3] / 60), Number(m[4] + 1) * (+m[5] + m[6] / 60)]); }
    oficiales.set(iso, [...(oficiales.get(iso) ?? []), canonica(z)]);
}
/** Chile tiene cuatro, y las dos del sur son de 2017 y 2025: posteriores al archivo de ciudades. */
const enChile = (la, lo) => (lo < -100 ? "Pacific/Easter" : la < -49 ? "America/Punta_Arenas" : la < -43.6 ? "America/Coyhaique" : "America/Santiago");
function zonaDe(p, iso, la, lo) {
    if (iso === "CL") return canonica(enChile(la, lo));
    if (iso === "AQ") return antartica.reduce((m, x) => (lejos([0, 0, la, lo], x) < lejos([0, 0, la, lo], m) ? x : m))[0];
    const l = oficiales.get(iso) ?? [], suya = canonica(p?.TIMEZONE);
    if (l.length === 1) return l[0];
    if (l.includes(suya)) return suya;
    if (suya) malas.push(`${p.NAMEASCII}, ${iso}: ${p.TIMEZONE}`);
    return null;
}
const plano = (s) => (s ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

const zonas = [], de = [], otros = {}, sin = [], malas = [];
lugares.forEach(([nombre, iso, la, lo], i) => {
    const f = fichas.get(llave(la, lo)) ?? [], p = f.find((x) => x.ISO_A2 === iso) ?? f[0];
    const z = zonaDe(p, iso, la, lo);
    if (!z) sin.push(i);
    if (z && !zonas.includes(z)) zonas.push(z);
    de.push(z ? zonas.indexOf(z) : -1);
    if (p && plano(p.NAMEASCII || p.NAME) !== plano(nombre)) otros[i] = p.NAMEASCII || p.NAME;
});
function lejos(a, b) { return Math.hypot(a[2] - b[2], (((a[3] - b[3] + 540) % 360) - 180) * Math.cos((a[2] * Math.PI) / 180)); }
const con = de.flatMap((z, i) => (z < 0 ? [] : [i]));
for (const i of sin) {
    const suyas = con.filter((j) => lugares[j][1] === lugares[i][1]), cerca = (suyas.length ? suyas : con).reduce((m, j) => (lejos(lugares[i], lugares[j]) < lejos(lugares[i], lugares[m]) ? j : m));
    de[i] = de[cerca];
}
writeFileSync(datos("ciudades-zonas.json"), `{"zonas":${JSON.stringify(zonas)},\n"de":${JSON.stringify(de)},\n"otros":${JSON.stringify(otros)}}\n`);
console.log(`${lugares.length} ciudades, ${zonas.length} zonas, ${sin.length} con la zona de su vecina, ${Object.keys(otros).length} con otro nombre`);
if (malas.length) console.log(`zonas que no eran de su país: ${malas.length}\n  ${malas.slice(0, 40).join("\n  ")}`);
