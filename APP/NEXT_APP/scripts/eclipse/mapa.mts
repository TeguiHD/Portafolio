/**
 * Dibuja el mapa de /eclipse: la costa, la franja del anillo y hasta dónde se tapa el 80, el 70 y el 60 % del Sol.
 *
 *   node scripts/eclipse/mapa.mts
 *
 * La costa y las fronteras salen de Natural Earth (dominio público), del archivo que ya usa /mapa. Lo demás, de src/modules/eclipse/cuenta.ts.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { eclipse } from "../../src/modules/eclipse/cuenta.ts";

const MARCO = { oeste: -77.6, este: -52.4, norte: -32.6, sur: -47.4 }, ANCHO = 1000, K = Math.cos((40.5 * Math.PI) / 180), E = ANCHO / ((MARCO.este - MARCO.oeste) * K), ALTO = Math.round((MARCO.norte - MARCO.sur) * E);
const xy = (lo: number, la: number): [number, number] => [(lo - MARCO.oeste) * K * E, (MARCO.norte - la) * E];
type P = [number, number];
/** En pasos relativos, que son más cortos. La costa va en unidades enteras; una curva suave necesita la décima. */
const ruta = (l: P[], cierra = false, fino = 1) => { let a = 0, b = 0, s = ""; l.forEach(([x, y], i) => { const u = Math.round(x * fino), v = Math.round(y * fino); if (!i) s = `M${u / fino} ${v / fino}`; else if (u !== a || v !== b) s += `l${(u - a) / fino} ${(v - b) / fino}`; a = u; b = v; }); return s.replace(/ -/g, "-") + (cierra ? "z" : ""); };

/** Corta un polígono por los cuatro lados del marco (Sutherland y Hodgman), con holgura para que el corte no se vea. */
function corta(l: P[]): P[] {
    const h = 20, lados: [(p: P) => number][] = [[(p) => p[0] + h], [(p) => ANCHO + h - p[0]], [(p) => p[1] + h], [(p) => ALTO + h - p[1]]];
    for (const [d] of lados) { const r: P[] = []; l.forEach((p, i) => { const q = l[(i + l.length - 1) % l.length]!, a = d(q), b = d(p); if (a < 0 !== b < 0) { const t = a / (a - b); r.push([q[0] + (p[0] - q[0]) * t, q[1] + (p[1] - q[1]) * t]); } if (b >= 0) r.push(p); }); l = r; if (!l.length) break; }
    return l;
}
/** Saca los puntos que no cambian la forma en más de `t` (Douglas y Peucker). */
function simple(l: P[], t: number): P[] {
    if (l.length < 3) return l;
    const [a, b] = [l[0]!, l.at(-1)!], dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy); let k = 0, m = 0;
    for (let i = 1; i < l.length - 1; i++) { const p = l[i]!, d = n ? Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / n : Math.hypot(p[0] - a[0], p[1] - a[1]); if (d > m) { m = d; k = i; } }
    return m <= t ? [a, b] : [...simple(l.slice(0, k + 1), t).slice(0, -1), ...simple(l.slice(k), t)];
}
const area = (l: P[]) => Math.abs(l.reduce((s, p, i) => { const q = l[(i + 1) % l.length]!; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;

const G = JSON.parse(readFileSync(new URL("../../src/modules/mapa/datos/paises.json", import.meta.url), "utf8")) as { escala: number; arcos: number[][]; comunas: { n: string; a: number[][] }[] };
const arcos = G.arcos.map((v) => { const l: P[] = []; let x = 0, y = 0; for (let i = 0; i < v.length; i += 2) { x += v[i]!; y += v[i + 1]!; l.push(xy(x / G.escala, y / G.escala)); } return l; });
/** Los arcos de un país vienen sueltos: se van pegando por la punta hasta cerrar cada contorno. */
function contornos(indices: number[]): P[][] {
    const quedan = indices.map((i) => arcos[i < 0 ? ~i : i]!), salen: P[][] = [], junto = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.01;
    while (quedan.length) {
        const l = [...quedan.pop()!];
        while (!junto(l[0]!, l.at(-1)!)) { const k = quedan.findIndex((x) => junto(x[0]!, l.at(-1)!) || junto(x.at(-1)!, l.at(-1)!)); if (k < 0) break; const x = quedan.splice(k, 1)[0]!; l.push(...(junto(x[0]!, l.at(-1)!) ? x : [...x].reverse()).slice(1)); }
        salen.push(l);
    }
    return salen;
}
const pais = (iso: string) => G.comunas.filter((c) => c.n === iso).flatMap((c) => contornos(c.a.flat())).map((l) => {
    const c = corta(l); if (c.length < 3 || area(c) < 6) return "";
    const lejos = c.reduce((m, p, i) => (Math.hypot(p[0] - c[0]![0], p[1] - c[0]![1]) > Math.hypot(c[m]![0] - c[0]![0], c[m]![1] - c[0]![1]) ? i : m), 0);
    return ruta([...simple(c.slice(0, lejos + 1), 0.8).slice(0, -1), ...simple([...c.slice(lejos), c[0]!], 0.8).slice(0, -1)], true);
}).join("");

/** En esa longitud, la latitud donde `f` cruza `v`, entre dos que quedan a distinto lado. */
const cruce = (f: (la: number) => number, v: number, dentro: number, fuera: number) => { for (let i = 0; i < 40; i++) { const m = (dentro + fuera) / 2; if (f(m) > v) dentro = m; else fuera = m; } return dentro; };
const lon: number[] = []; for (let lo = MARCO.oeste - 1; lo <= MARCO.este + 1; lo += 0.25) lon.push(lo);
const centro = lon.map((lo) => { let a = -46, b = -31; const f = (la: number) => eclipse({ la, lo })!.vista.magnitud; for (let i = 0; i < 60; i++) { const p = a + (b - a) / 3, q = b - (b - a) / 3; if (f(p) < f(q)) a = p; else b = q; } return (a + b) / 2; });
const dura = (la: number, lo: number) => { const e = eclipse({ la, lo })?.anillo; return e ? e.hasta - e.desde : 0; }, tapa = (la: number, lo: number) => eclipse({ la, lo })?.vista.tapado ?? 0;
const borde = (haciaElNorte: boolean, f: (la: number, lo: number) => number, v: number) => lon.map((lo, i) => xy(lo, cruce((la) => f(la, lo), v, centro[i]!, centro[i]! + (haciaElNorte ? 26 : -26))));
const linea = (l: P[]) => ruta(simple(l, 0.08), false, 10);
const lineas = [80, 70, 60].flatMap((n) => [true, false].map((norte) => { const l = borde(norte, tapa, n / 100).filter(([, y]) => y > -60 && y < ALTO + 60); return { n, d: linea(l), l }; })).filter((x) => x.l.some(([x0, y]) => x0 > 0 && x0 < ANCHO && y > 0 && y < ALTO)).map(({ n, d }) => [n, d]);
const sale = { ancho: ANCHO, alto: ALTO, oeste: MARCO.oeste, norte: MARCO.norte, ex: +(K * E).toFixed(4), ey: +E.toFixed(4), chile: pais("CL"), vecinos: ["AR", "UY", "BR", "PY"].map(pais).join(""), franja: `${ruta(simple([...borde(true, dura, 0), ...borde(false, dura, 0).reverse()], 0.08), true, 10)}`, centro: linea(lon.map((lo, i) => xy(lo, centro[i]!))), lineas };
writeFileSync(new URL("../../src/modules/eclipse/datos/mapa.json", import.meta.url), `${JSON.stringify(sale)}\n`);
console.log(`${ANCHO} × ${ALTO}; Chile ${sale.chile.length}, vecinos ${sale.vecinos.length} caracteres; líneas ${lineas.map((x) => x[0]).join(", ")}`);
