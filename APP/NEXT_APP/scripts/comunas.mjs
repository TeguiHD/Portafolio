#!/usr/bin/env node
/**
 * Las siluetas de las comunas para el juego «Comuna» (src/modules/juegos/comuna/comunas.json).
 *
 *   node scripts/comunas.mjs [carpeta con lo ya bajado]
 *
 * Fuente: chilemapas (Apache-2.0), que simplifica los límites publicados por la Subsecretaría de Desarrollo Regional y el INE; se baja
 * del commit fijado abajo. Aquí se bota lo que no se vería (islotes, detalles bajo el 0,5 % del tamaño) y cada anillo queda como
 * pasos enteros dentro de una cuadrícula de 1.000: unas 50 veces menos que el original.
 */
import { readFile, writeFile } from "node:fs/promises";

const COMMIT = "3642507f91e6dba74382c7e480411f86e0c4c0a9", RAIZ = `https://raw.githubusercontent.com/pachadotdev/chilemapas/${COMMIT}/`, LOCAL = process.argv[2];
const traer = async (ruta) => LOCAL ? readFile(`${LOCAL}/${ruta.split("/").pop()}`, "utf8") : (await fetch(RAIZ + ruta).then((r) => { if (!r.ok) throw new Error(`${r.status} ${ruta}`); return r.text(); }));
const filas = (csv) => csv.trim().split(/\r?\n/).slice(1).map((l) => l.replace(/"/g, "").split(","));

/** Douglas-Peucker sin recursión: deja los puntos que se apartan más de `t`. */
function simplificar(p, t) {
    const guarda = new Uint8Array(p.length); guarda[0] = guarda[p.length - 1] = 1; const pila = [[0, p.length - 1]];
    while (pila.length) {
        const [a, b] = pila.pop(); let peor = 0, k = -1; const [ax, ay] = p[a], dx = p[b][0] - ax, dy = p[b][1] - ay, l = Math.hypot(dx, dy);
        for (let i = a + 1; i < b; i++) { const d = l ? Math.abs((p[i][0] - ax) * dy - (p[i][1] - ay) * dx) / l : Math.hypot(p[i][0] - ax, p[i][1] - ay); if (d > peor) { peor = d; k = i; } }
        if (peor > t) { guarda[k] = 1; pila.push([a, k], [k, b]); }
    }
    return p.filter((_, i) => guarda[i]);
}
const area = (r) => { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return s / 2; };
const centro = (r) => { let x = 0, y = 0; const a = area(r) * 6; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const c = r[j][0] * r[i][1] - r[i][0] * r[j][1]; x += (r[j][0] + r[i][0]) * c; y += (r[j][1] + r[i][1]) * c; } return [x / a, y / a]; };

const nombres = new Map(filas(await traer("data_csv/codigos_territoriales.csv")).map((f) => [f[4], { region: f[1], provincia: f[3], nombre: f[5] }]));
const gente = new Map(); for (const [c, , , n] of filas(await traer("data_csv/censo_2017_comunas.csv"))) gente.set(c, (gente.get(c) ?? 0) + (+n || 0));
// La fuente viene sin tildes ni eñes. Aquí van los nombres que las llevan.
const TILDES = "Camiña|Ollagüe|María Elena|Copiapó|Chañaral|Vicuña|Combarbalá|Río Hurtado|Valparaíso|Concón|Juan Fernández|Puchuncaví|Viña del Mar|La Calera|Santa María|Quilpué|Olmué|Doñihue|Machalí|Requínoa|San Vicente de Tagua Tagua|Marchigüe|Chépica|Constitución|Río Claro|Curicó|Hualañé|Licantén|Vichuquén|Colbún|Longaví|Concepción|Tomé|Hualpén|Cañete|Los Álamos|Tirúa|Los Ángeles|Mulchén|Santa Bárbara|Alto Biobío|Padre Las Casas|Pitrufquén|Pucón|Toltén|Vilcún|Curacautín|Purén|Traiguén|Cochamó|Maullín|Curaco de Vélez|Puqueldón|Queilén|Quellón|Chaitén|Futaleufú|Hualaihué|Río Negro|Coyhaique|Aysén|O'Higgins|Río Ibáñez|Conchalí|Estación Central|Maipú|Ñuñoa|Peñalolén|San Ramón|San Joaquín|San José de Maipo|Alhué|Curacaví|María Pinto|Peñaflor|Máfil|La Unión|Río Bueno|Río Verde|Chillán|Chillán Viejo|Quillón|Ránquil|Trehuaco|Ñiquén|San Fabián|San Nicolás|Paihuano|Llay-Llay|San Francisco de Mostazal|Til Til".split("|");
const PROVINCIAS = "Copiapó|Chañaral|Valparaíso|Chiloé|Concepción|Curicó|Última Esperanza|Aysén|Capitán Prat|Antártica Chilena|Ñuble|Diguillín|Biobío|Cautín|Limarí|Aconcagua".split("|");
const REGIONES = ["Tarapacá", "Antofagasta", "Atacama", "Coquimbo", "Valparaíso", "O'Higgins", "Maule", "Biobío", "La Araucanía", "Los Lagos", "Aysén", "Magallanes", "Metropolitana", "Los Ríos", "Arica y Parinacota", "Ñuble"];
const OTROS = { calera: "La Calera", "san vicente": "San Vicente de Tagua Tagua", mostazal: "San Francisco de Mostazal", marchihue: "Marchigüe", coihaique: "Coyhaique", aisen: "Aysén", ohiggins: "O'Higgins", treguaco: "Trehuaco", paiguano: "Paihuano", llaillay: "Llay-Llay", tiltil: "Til Til", "padre las casas": "Padre Las Casas" };
const plano = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(), conTilde = (lista) => { const m = new Map(lista.map((n) => [plano(n), n])); return (n) => OTROS[plano(n)] ?? m.get(plano(n)) ?? n; };
const comuna = conTilde(TILDES), provincia = conTilde(PROVINCIAS);
const salen = [];
for (let r = 1; r <= 16; r++) {
    const id = `r${String(r).padStart(2, "0")}`, t = JSON.parse(await traer(`data_topojson/comunas/${id}.topojson`)), tr = t.transform;
    const arcos = t.arcs.map((a) => { let x = 0, y = 0; return a.map((p) => (tr ? [(x += p[0]) * tr.scale[0] + tr.translate[0], (y += p[1]) * tr.scale[1] + tr.translate[1]] : p)); });
    for (const g of Object.values(t.objects)[0].geometries) {
        const c = g.properties.codigo_comuna, n = nombres.get(c); if (!n || c === "12202") continue; // la Antártica no tiene silueta que adivinar
        const anillos = (g.type === "Polygon" ? [g.arcs] : g.arcs).map((q) => q[0].flatMap((i, k) => { const a = i < 0 ? [...arcos[~i]].reverse() : arcos[i]; return k ? a.slice(1) : a; }));
        const lat = anillos.flat().reduce((s, p, _, l) => s + p[1] / l.length, 0), kx = 111.32 * Math.cos((lat * Math.PI) / 180), ky = 110.57;
        const km = anillos.map((a) => a.map(([x, y]) => [x * kx, -y * ky])).sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)));
        const total = km.reduce((s, a) => s + Math.abs(area(a)), 0);
        // Rapa Nui, Juan Fernández y Chañaral traen islas a cientos de km: se dejan las que están cerca de la mayor.
        const [mx, my] = centro(km[0]), lado = Math.sqrt(Math.abs(area(km[0]))), quedan = km.filter((a, i) => { const [x, y] = centro(a); return !i || (Math.abs(area(a)) > total * 0.002 && Math.hypot(x - mx, y - my) < lado * 6); }).slice(0, 40);
        const xs = quedan.flat().map((p) => p[0]), ys = quedan.flat().map((p) => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), mayor = Math.max(Math.max(...xs) - x0, Math.max(...ys) - y0), q = 1000 / mayor;
        const armar = (t) => quedan.map((a) => { const m = Math.floor(a.length / 2), s = [...simplificar(a.slice(0, m + 1), mayor * t).slice(0, -1), ...simplificar(a.slice(m), mayor * t)].map(([x, y]) => [Math.round((x - x0) * q), Math.round((y - y0) * q)]); if (s.length > 1 && s[0][0] === s.at(-1)[0] && s[0][1] === s.at(-1)[1]) s.pop(); return s; }).filter((s) => s.length > 2);
        let t = 0.004, pasos = armar(t); while (pasos.flat().length > 170) pasos = armar((t *= 1.25)); // los fiordos del sur traen miles de vueltas
        const [cx, cy] = centro(km[0]);
        salen.push({ c, n: comuna(n.nombre), r, p: provincia(n.provincia), g: gente.get(c) ?? 0, a: Math.round(total), x: +(cx / kx).toFixed(3), y: +(-cy / ky).toFixed(3), o: [+(x0 / kx).toFixed(4), +(-y0 / ky).toFixed(4)], k: +mayor.toFixed(2), s: pasos.map((s) => { let px = 0, py = 0; return s.flatMap(([x, y]) => { const d = [x - px, y - py]; px = x; py = y; return d; }); }) });
    }
}
salen.sort((a, b) => a.c.localeCompare(b.c));
await writeFile("src/modules/juegos/comuna/comunas.json", JSON.stringify({ regiones: REGIONES, comunas: salen }));
console.log(`${salen.length} comunas, ${salen.reduce((n, c) => n + c.s.reduce((m, s) => m + s.length / 2, 0), 0)} puntos`);
