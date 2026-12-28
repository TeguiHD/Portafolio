#!/usr/bin/env node
/**
 * Contorno simplificado de las comunas para el mapa (src/modules/mapa/datos/comunas.json).
 *
 *   node scripts/estudio-mapa/comunas.mjs <carpeta con comunas.shp y comunas.dbf>
 *
 * Fuente: Biblioteca del Congreso Nacional, «Mapas vectoriales», división comunal (https://www.bcn.cl/siit/mapas_vectoriales, archivo
 * comunas_final.zip del 17-06-2026). Uso libre señalando la fuente; carácter referencial, y no comprometen al Estado en materia de límites.
 * El original pesa 64 MB. Los bordes se cortan en arcos y cada arco se simplifica una sola vez: así dos comunas vecinas siguen compartiendo
 * la misma línea, sin huecos ni montadas. El archivo trae 345 comunas y una «Zona sin demarcar»; Antártica (12202) no tiene polígono.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const DIR = process.argv[2], TOL = Number(process.argv[3] ?? 200), MIN_KM2 = Number(process.argv[4] ?? 1.5), ESCALA = 2000, R = 6378137;
if (!DIR) throw new Error("falta la carpeta con comunas.shp");
const dbf = readFileSync(`${DIR}/comunas.dbf`), shp = readFileSync(`${DIR}/comunas.shp`);

const campos = []; for (let p = 32, o = 1; dbf[p] !== 13; p += 32) { campos.push({ n: dbf.toString("latin1", p, p + 11).split("\0")[0], o, l: dbf[p + 16] }); o += dbf[p + 16]; }
const total = dbf.readUInt32LE(4), cab = dbf.readUInt16LE(8), largo = dbf.readUInt16LE(10), dato = (i, n) => { const c = campos.find((x) => x.n === n), b = cab + i * largo + c.o; return dbf.toString("utf8", b, b + c.l).trim(); };
const latDe = (y) => Math.atan(Math.sinh(y / R)) * 180 / Math.PI, lonDe = (x) => x / R * 180 / Math.PI;
const CLAVE = 2 ** 26, id = (x, y) => (Math.round(x) + 2 ** 25) * CLAVE + Math.round(y) + 2 ** 25, xDe = (k) => Math.floor(k / CLAVE) - 2 ** 25, yDe = (k) => (k % CLAVE) - 2 ** 25;

const anillos = [], comunas = [];
for (let i = 0, p = 100; i < total; i++) {
    const n = shp.readInt32LE(p + 44), pts = shp.readInt32LE(p + 48), codigo = Number(dato(i, "cod_comuna")), base = p + 52 + 4 * n, suyos = [];
    for (let k = 0; k < n; k++) {
        const a = shp.readInt32LE(p + 52 + 4 * k), z = k + 1 < n ? shp.readInt32LE(p + 56 + 4 * k) : pts, v = [];
        for (let q = a; q < z; q++) { const c = id(shp.readDoubleLE(base + q * 16), shp.readDoubleLE(base + q * 16 + 8)); if (c !== v[v.length - 1]) v.push(c); }
        if (v[0] === v[v.length - 1]) v.pop(); if (v.length < 3) continue;
        let s = 0; for (let q = 0, j = v.length - 1; q < v.length; j = q++) s += xDe(v[j]) * yDe(v[q]) - xDe(v[q]) * yDe(v[j]);
        suyos.push({ v, km2: Math.abs(s) / 2e6 * Math.cos(latDe(yDe(v[0])) * Math.PI / 180) ** 2 });
    }
    p += 8 + shp.readInt32BE(p + 4) * 2; if (!codigo) continue; // «Zona sin demarcar»
    const mayor = Math.max(...suyos.map((r) => r.km2)), quedan = suyos.filter((r) => r.km2 >= MIN_KM2 || r.km2 === mayor), c = { c: codigo, n: dato(i, "Comuna"), anillos: quedan };
    comunas.push(c); anillos.push(...quedan);
}

function simplificar(p, tol) {
    const guarda = new Uint8Array(p.length); guarda[0] = guarda[p.length - 1] = 1; const pila = [];
    if (p[0] === p[p.length - 1]) { let k = 1, d = -1; for (let i = 1; i < p.length - 1; i++) { const q = Math.hypot(xDe(p[i]) - xDe(p[0]), yDe(p[i]) - yDe(p[0])); if (q > d) { d = q; k = i; } } guarda[k] = 1; pila.push([0, k], [k, p.length - 1]); } else pila.push([0, p.length - 1]);
    while (pila.length) {
        const [a, b] = pila.pop(), ax = xDe(p[a]), ay = yDe(p[a]), dx = xDe(p[b]) - ax, dy = yDe(p[b]) - ay, l2 = dx * dx + dy * dy; let peor = tol, k = -1;
        for (let i = a + 1; i < b; i++) { const px = xDe(p[i]) - ax, py = yDe(p[i]) - ay, t = l2 ? Math.max(0, Math.min(1, (px * dx + py * dy) / l2)) : 0, d = Math.hypot(px - t * dx, py - t * dy); if (d > peor) { peor = d; k = i; } }
        if (k > 0) { guarda[k] = 1; pila.push([a, k], [k, b]); }
    }
    return p.filter((_, i) => guarda[i]);
}
/** Corta los anillos donde se juntan más de dos y simplifica cada arco una vez. Un vértice es cruce si dos anillos llegan a él por vecinos distintos. */
function cortar(anillos, tol) {
    const vecinos = new Map(), cruces = new Set(), arcos = [], porClave = new Map();
    for (const { v } of anillos) for (let i = 0; i < v.length; i++) { const a = v[(i + v.length - 1) % v.length], b = v[(i + 1) % v.length], w = a < b ? [a, b] : [b, a], y = vecinos.get(v[i]); if (!y) vecinos.set(v[i], w); else if (y[0] !== w[0] || y[1] !== w[1]) cruces.add(v[i]); }
    const arcoDe = (v) => {
        let p = v, inv = false;
        if (p[0] === p[p.length - 1]) { const q = p.slice(0, -1); let m = 0; for (let i = 1; i < q.length; i++) if (q[i] < q[m]) m = i; const r = [...q.slice(m), ...q.slice(0, m)]; if (r[1] > r[r.length - 1]) { r.reverse(); r.unshift(r.pop()); inv = true; } p = [...r, r[0]]; }
        else if (p[0] > p[p.length - 1]) { p = [...p].reverse(); inv = true; }
        const s = simplificar(p, tol / Math.cos(latDe(yDe(p[0])) * Math.PI / 180)), k = s.join(); let i = porClave.get(k);
        if (i === undefined) { i = arcos.length; porClave.set(k, i); arcos.push(s); }
        return inv ? ~i : i;
    };
    const refs = anillos.map(({ v }) => {
        const en = []; for (let i = 0; i < v.length; i++) if (cruces.has(v[i])) en.push(i);
        if (!en.length) return [arcoDe([...v, v[0]])];
        return en.map((a, j) => { const b = en[(j + 1) % en.length]; return arcoDe(b > a ? v.slice(a, b + 1) : [...v.slice(a), ...v.slice(0, b + 1)]); });
    });
    return { arcos, refs };
}
// En algunos límites una comuna trae un vértice de más, o el mismo a un metro: dos pasadas finas juntan esas líneas antes de la definitiva.
const GRILLA = 20, pega = (k) => id(Math.round(xDe(k) / GRILLA) * GRILLA, Math.round(yDe(k) / GRILLA) * GRILLA);
for (let vez = 0; vez < 2; vez++) {
    const { arcos, refs } = cortar(anillos, 25);
    anillos.forEach((r, i) => { const v = []; for (const a of refs[i]) for (const k of (a < 0 ? [...arcos[~a]].reverse() : arcos[a]).slice(0, -1)) { const q = pega(k); if (q !== v[v.length - 1]) v.push(q); } if (v.length > 1 && v[0] === v[v.length - 1]) v.pop(); r.v = v; });
}
const { arcos, refs } = cortar(anillos, TOL); { let i = 0; for (const c of comunas) c.a = c.anillos.map(() => refs[i++]); }
// Cada arco: primer punto en unidades de 1/2000 de grado (~50 m) y el resto como pasos.
const salen = arcos.map((p) => { const s = []; let x = 0, y = 0; for (const k of p) { const a = Math.round(lonDe(xDe(k)) * ESCALA), b = Math.round(latDe(yDe(k)) * ESCALA); if (s.length && a === x && b === y && s.length > 2) continue; s.push(a - x, b - y); x = a; y = b; } return s; });
comunas.sort((a, b) => a.c - b.c);
// Los nombres, como los escribe el resto del sitio (la fuente pone «Los Angeles», «Llaillay» o «San Vicente»).
const sitio = new Map(JSON.parse(readFileSync("src/modules/juegos/comuna/comunas.json", "utf8")).comunas.map((c) => [Number(c.c), c.n]));
for (const c of comunas) c.n = sitio.get(c.c) ?? c.n;
const json = `${JSON.stringify({ escala: ESCALA, arcos: salen, comunas: comunas.map(({ c, n, a }) => ({ c, n, a })) }).replace('"arcos":[', '"arcos":[\n').replaceAll("],[", "],\n[").replace('"comunas":[', '\n"comunas":[\n').replaceAll('},{"c"', '},\n{"c"')}\n`;
writeFileSync("src/modules/mapa/datos/comunas.json", json);
console.log("comunas", comunas.length, "anillos", anillos.length, "arcos", arcos.length, "puntos", salen.reduce((s, a) => s + a.length / 2, 0), "KB", Math.round(json.length / 1024), "gzip KB", Math.round(gzipSync(json).length / 1024));
