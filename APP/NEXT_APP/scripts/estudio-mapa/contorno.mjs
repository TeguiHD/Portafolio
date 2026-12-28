#!/usr/bin/env node
/**
 * Contorno de Chile muy simplificado, en anillos cerrados (src/modules/mapa/datos/chile.json), a partir de datos/comunas.json.
 *
 *   node scripts/estudio-mapa/contorno.mjs
 *
 * Las comunas se pintan en una cuadrícula de unos 500 m, se cierran los canales y se quitan las puntas de menos de 3,5 km (los fiordos
 * gastarían todo el peso), se sigue el borde y se simplifica. Salir de una cuadrícula asegura que no queden líneas interiores; los cruces
 * que cree la simplificación se buscan y se deshacen agregando puntos ahí. Se botan las islas de menos de 20 km².
 */
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const TOL = Number(process.argv[2] ?? 1.5), CIERRE = Number(process.argv[3] ?? 3.5), MIN_KM2 = 20, F = JSON.parse(readFileSync("src/modules/mapa/datos/comunas.json", "utf8"));
const arcos = F.arcos.map((p) => { const v = []; let x = 0, y = 0; for (let i = 0; i < p.length; i += 2) v.push([(x += p[i]) / F.escala, (y += p[i + 1]) / F.escala]); return v; });
const KM = 111.195, DLA = .0045;

function anillosDe(oeste, este, sur, norte) {
    const cosMedio = Math.cos((sur + norte) / 2 * Math.PI / 180), DLO = DLA / cosMedio, nx = Math.ceil((este - oeste) / DLO) + 12, ny = Math.ceil((norte - sur) / DLA) + 12, x0 = oeste - 6 * DLO, y0 = sur - 6 * DLA;
    let G = new Uint8Array(nx * ny);
    for (const c of F.comunas) {
        const filas = new Map();
        for (const i of c.a.flat()) { const v = arcos[i < 0 ? ~i : i]; for (let k = 1; k < v.length; k++) { let [x1, y1] = v[k - 1], [x2, y2] = v[k]; if (y1 > y2) [x1, y1, x2, y2] = [x2, y2, x1, y1]; for (let f = Math.ceil((y1 - y0) / DLA - .5), t = Math.ceil((y2 - y0) / DLA - .5); f < t; f++) { if (f < 0 || f >= ny) continue; const x = x1 + (y0 + (f + .5) * DLA - y1) / (y2 - y1) * (x2 - x1); (filas.get(f) ?? filas.set(f, []).get(f)).push(x); } } }
        for (const [f, xs] of filas) { xs.sort((a, b) => a - b); for (let k = 1; k < xs.length; k += 2) for (let i = Math.max(0, Math.ceil((xs[k - 1] - x0) / DLO - .5)), e = Math.min(nx, Math.ceil((xs[k] - x0) / DLO - .5)); i < e; i++) G[f * nx + i] = 1; }
    }
    // Crecer y encoger lo mismo cierra los canales angostos; encoger y crecer quita las puntas que quedarían en un hilo. El ancho de cada fila se corrige por latitud.
    const disco = (f) => { const c = Math.cos((y0 + f * DLA) * Math.PI / 180), s = []; const ry = CIERRE / 2 / (DLA * KM), rx = CIERRE / 2 / (DLO * KM * c); for (let j = -Math.floor(ry); j <= ry; j++) s.push([j, Math.floor(rx * Math.sqrt(1 - (j / ry) ** 2))]); return s; };
    const crecer = (A, valor) => { const B = A.slice(); for (let f = 0; f < ny; f++) { const d = disco(f); for (let i = 0; i < nx; i++) { if (A[f * nx + i] !== valor) continue; const borde = (i && A[f * nx + i - 1] !== valor) || (i < nx - 1 && A[f * nx + i + 1] !== valor) || (f && A[(f - 1) * nx + i] !== valor) || (f < ny - 1 && A[(f + 1) * nx + i] !== valor); if (!borde) continue; for (const [j, a] of d) if (f + j >= 0 && f + j < ny) B.fill(valor, (f + j) * nx + Math.max(0, i - a), (f + j) * nx + Math.min(nx, i + a + 1)); } } return B; };
    G = crecer(crecer(G, 1), 0); G = crecer(crecer(G, 0), 1);
    // Seguir el borde con la tierra a la izquierda. En una esquina con dos celdas en diagonal se dobla hacia la propia: los anillos no se tocan.
    const t = (x, y) => x >= 0 && y >= 0 && x < nx && y < ny && G[y * nx + x] === 1, DX = [1, 0, -1, 0], DY = [0, 1, 0, -1], visto = new Set(), salen = [];
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
        if (!t(x, y) || t(x, y - 1) || visto.has(y * nx + x)) continue;
        const p = []; let a = x, b = y, d = 0;
        do {
            if (d === 0) visto.add(b * nx + a);
            p.push([x0 + a * DLO, y0 + b * DLA]); a += DX[d]; b += DY[d];
            // Celdas adelante a la izquierda y a la derecha de la dirección en que se camina.
            const izq = [[a, b], [a - 1, b], [a - 1, b - 1], [a, b - 1]][d], der = [[a, b - 1], [a, b], [a - 1, b], [a - 1, b - 1]][d];
            if (!t(...izq)) d = (d + 1) % 4; else if (t(...der)) d = (d + 3) % 4;
        } while (a !== x || b !== y || d !== 0);
        salen.push(p);
    }
    return salen;
}
const area = (p) => { let s = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) s += (p[j][0] * p[i][1] - p[i][0] * p[j][1]) * Math.cos(p[i][1] * Math.PI / 180); return s / 2 * KM * KM; };

const crudos = [[-76.2, -66, -56.7, -17.3], [-109.6, -109.1, -27.3, -26.9], [-81, -78.6, -34, -33.4]].flatMap((z) => anillosDe(...z)).filter((p) => area(p) >= MIN_KM2).sort((a, b) => area(b) - area(a));

/** Douglas-Peucker sobre un anillo; `quedan` son índices que no se pueden botar. */
function simplificar(p, tol, quedan) {
    const n = p.length, g = new Uint8Array(n); let lejos = 0, m = -1; const c = Math.cos(p[0][1] * Math.PI / 180);
    for (let i = 1; i < n; i++) { const d = Math.hypot((p[i][0] - p[0][0]) * c, p[i][1] - p[0][1]); if (d > m) { m = d; lejos = i; } }
    const fijos = [...new Set([0, lejos, ...quedan])].sort((a, b) => a - b), pila = fijos.map((a, i) => [a, fijos[i + 1] ?? n]); for (const i of fijos) g[i] = 1;
    while (pila.length) {
        const [a, b] = pila.pop(), [ax, ay] = p[a], [bx, by] = p[b % n], e = KM * Math.cos((ay + by) / 2 * Math.PI / 180), dx = (bx - ax) * e, dy = (by - ay) * KM, l = dx * dx + dy * dy; let peor = tol, k = -1;
        for (let i = a + 1; i < b; i++) { const x = (p[i][0] - ax) * e, y = (p[i][1] - ay) * KM, u = l ? Math.max(0, Math.min(1, (x * dx + y * dy) / l)) : 0, d = Math.hypot(x - u * dx, y - u * dy); if (d > peor) { peor = d; k = i; } }
        if (k > 0) { g[k] = 1; pila.push([a, k], [k, b]); }
    }
    return [...g.keys()].filter((i) => g[i]);
}
const cruz = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])), entre = (a, b, c) => Math.min(a[0], b[0]) <= c[0] && c[0] <= Math.max(a[0], b[0]) && Math.min(a[1], b[1]) <= c[1] && c[1] <= Math.max(a[1], b[1]);
const seCortan = (a, b, c, d) => { const p = cruz(a, b, c), q = cruz(a, b, d), r = cruz(c, d, a), s = cruz(c, d, b); return (p !== q && r !== s) || (!p && entre(a, b, c)) || (!q && entre(a, b, d)) || (!r && entre(c, d, a)) || (!s && entre(c, d, b)); };
/** Pares de tramos que se cortan o se tocan sin ser vecinos, entre todos los anillos. */
function cruces(anillos) {
    const T = anillos.flatMap((p, r) => p.map((a, i) => ({ r, i, n: p.length, a, b: p[(i + 1) % p.length] }))), malla = new Map(), salen = new Set();
    for (const t of T) for (let x = Math.floor(Math.min(t.a[0], t.b[0]) * 4); x <= Math.max(t.a[0], t.b[0]) * 4; x++) for (let y = Math.floor(Math.min(t.a[1], t.b[1]) * 4); y <= Math.max(t.a[1], t.b[1]) * 4; y++) { const k = `${x},${y}`; (malla.get(k) ?? malla.set(k, []).get(k)).push(t); }
    for (const l of malla.values()) for (let i = 0; i < l.length; i++) for (let j = 0; j < i; j++) { const s = l[i], t = l[j]; if (s.r === t.r && ((s.i + 1) % s.n === t.i || (t.i + 1) % t.n === s.i)) continue; if (seCortan(s.a, s.b, t.a, t.b)) { salen.add(s); salen.add(t); } }
    return [...salen];
}
const redondo = (p) => [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100];
const quedan = crudos.map(() => new Set()); let anillos;
for (let vez = 0; ; vez++) {
    const idx = crudos.map((p, i) => simplificar(p, TOL, quedan[i])); const limpio = idx.map((l, r) => l.filter((i, k) => { const a = redondo(crudos[r][i]), b = redondo(crudos[r][l[(k + 1) % l.length]]); return a[0] !== b[0] || a[1] !== b[1]; }));
    anillos = limpio.map((l, r) => l.map((i) => redondo(crudos[r][i]))); const malos = cruces(anillos); if (!malos.length) break;
    if (vez > 40) throw new Error(`quedan ${malos.length} tramos que se cruzan: ${JSON.stringify(malos.slice(0, 3))}`);
    for (const { r, i } of malos) { const l = limpio[r], a = l[i], b = l[(i + 1) % l.length], fin = b > a ? b : b + crudos[r].length; if (fin - a > 1) quedan[r].add(Math.floor((a + fin) / 2) % crudos[r].length); }
}
const json = `${JSON.stringify(anillos.map((p) => [...p, p[0]])).replaceAll("]],[[", "]],\n[[")}\n`; writeFileSync("src/modules/mapa/datos/chile.json", json);

// Qué tan lejos queda lo dibujado de la línea real, y al revés.
const malla = new Map(), PASO = .05, poner = (M, x, y) => { const k = `${Math.floor(x / PASO)},${Math.floor(y / PASO)}`; (M.get(k) ?? M.set(k, []).get(k)).push([x, y]); }, puntos = (l) => l.flatMap((v) => v.slice(1).flatMap((b, i) => { const a = v[i], n = Math.max(1, Math.ceil(Math.hypot((b[0] - a[0]) * .7, b[1] - a[1]) * KM / .2)); return Array.from({ length: n }, (_, k) => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }));
const usos = new Map(); for (const c of F.comunas) for (const i of c.a.flat()) { const k = i < 0 ? ~i : i; usos.set(k, (usos.get(k) ?? 0) + 1); }
for (const [x, y] of puntos(arcos.filter((_, i) => usos.get(i) === 1))) poner(malla, x, y);
const lejos = ([x, y]) => { let m = Infinity; const a = Math.floor(x / PASO), b = Math.floor(y / PASO), c = Math.cos(y * Math.PI / 180); for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) for (const [u, v] of malla.get(`${a + i},${b + j}`) ?? []) m = Math.min(m, Math.hypot((u - x) * c, v - y) * KM); return m; };
const D = puntos(anillos.map((p) => [...p, p[0]])).map(lejos).sort((a, b) => a - b), pc = (q) => +D[Math.floor(q * (D.length - 1))].toFixed(2);
console.log("anillos", anillos.length, "puntos", anillos.reduce((s, p) => s + p.length, 0), "KB", (json.length / 1024).toFixed(1), "gzip", (gzipSync(json, { level: 9 }).length / 1024).toFixed(1), "| km hasta la línea real: mediana", pc(.5), "95 %", pc(.95), "99 %", pc(.99), "máximo", pc(1), "| cruces", cruces(anillos).length);
