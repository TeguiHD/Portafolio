/** El lector de la línea de tiempo del planeta: cada prueba arma los octetos que necesita. */
import { test } from "@playwright/test";
import assert from "node:assert/strict";
import * as L from "../../src/modules/planeta/lector/lector";

interface T { n: string; v: (number | null)[][]; e?: number; p?: "i" | "a" | "n" | number; d?: number; r?: number; m0?: string; a0?: number; b?: number }
/** El armador de guiones/formato.py, en pocas líneas y escrito aparte: si uno de los dos se equivoca, no calzan. */
function arma(cab: object, ts: T[]): Uint8Array {
  const partes: number[] = [], fichas = ts.map(({ v, b = 2, e = 1, p = "i", ...t }) => {
    const f = v.length, c = v[0].length, k = f * c, z = new Array<number>(k).fill(0), n = v.flat();
    const orden = p === "a" ? Array.from({ length: c }, (_, j) => Array.from({ length: f }, (_, i) => i * c + j)) : Array.from({ length: f }, (_, i) => Array.from({ length: c }, (_, j) => i * c + j));
    for (const linea of orden) { let u = 0; linea.forEach((s, j) => { const x = n[s]; if (x === null) return; const base = p === "n" ? 0 : typeof p === "number" && j >= p && n[linea[j - p]] !== null ? (n[linea[j - p]] as number) : u; const d = x - base; z[s] = (d < 0 ? -2 * d - 1 : 2 * d) + 1; u = x; }); }
    for (let q = 0; q < b; q++) for (const x of z) partes.push((x >> (8 * q)) & 255);
    return { ...t, f, c, b, e, p };
  });
  let h = JSON.stringify({ ...cab, t: fichas }); const enc = new TextEncoder(); while (enc.encode(h).length % 4) h += " ";
  const o = enc.encode(h), s = new Uint8Array(8 + o.length + partes.length);
  s.set([84, 77, 80, 49]); new DataView(s.buffer).setUint32(4, o.length, true); s.set(o, 8); s.set(partes, 8 + o.length);
  return s;
}
const a16 = (f: (i: number) => (number | null)[]) => Array.from({ length: 16 }, (_, i) => f(i));
const a4 = (f: (i: number) => (number | null)[]) => Array.from({ length: 4 }, (_, i) => f(i));

test("los cuatro predictores y los tres anchos devuelven lo que entró", () => {
  const v = [[5, null, -7, 0, 300, 299, null, 1], [0, 0, null, null, -300, 2, 2, 9]];
  for (const p of ["i", "a", "n", 3] as const) for (const b of [2, 3]) assert.deepEqual([...L.abre(arma({}, [{ n: "x", v, p, b }])).tabla("x")!.v], v.flat().map((x) => x ?? NaN));
  assert.deepEqual([...L.abre(arma({}, [{ n: "x", v: [[1, 2, null, -3]], b: 1 }])).tabla("x")!.v], [1, 2, NaN, -3]);
});
test("un hueco es NaN y un cero medido es cero", () => {
  const t = L.abre(arma({}, [{ n: "x", v: [[0, null]], r: 1, e: 0.05 }])).tabla("x")!;
  assert.equal(t.v[0], 0); assert.ok(Number.isNaN(t.v[1]));
});
test("un archivo ajeno, cortado, alargado o con tamaños imposibles se rechaza", () => {
  const b = arma({}, [{ n: "x", v: [[1, 2, 3]] }]);
  for (const o of [new Uint8Array(0), new Uint8Array(100), b.slice(0, 6), b.slice(0, b.length - 1), new Uint8Array([...b, 0])]) assert.throws(() => L.abre(o), /línea de tiempo/);
  const con = (t: object) => { const h = new TextEncoder().encode(JSON.stringify({ t: [t] })), s = new Uint8Array(8 + h.length); s.set([84, 77, 80, 49]); new DataView(s.buffer).setUint32(4, h.length, true); s.set(h, 8); return s; };
  for (const t of [{ n: "x", f: 1e9, c: 1e9, b: 2, e: 1, p: "i" }, { n: "x", f: -1, c: 1, b: 2, e: 1, p: "i" }, { n: "x", f: 1.5, c: 1, b: 2, e: 1, p: "i" }, { n: "x", f: 1, c: 1, b: 9, e: 1, p: "i" }, { n: "x", f: 1, c: 1, b: 1, e: 0, p: "i" }, { n: "x", f: 1, c: 1, b: 1, e: 1, p: "z" }]) assert.throws(() => L.abre(con(t)), /línea de tiempo/);
  for (let i = 0; i < 2000; i++) { const o = b.slice(); o[8 + (i * 7919) % (o.length - 8)] ^= 1 + (i % 255); try { L.abre(o).tabla("x"); } catch (e) { assert.ok(e instanceof Error); } }
});
test("celdas y teselas en los bordes del mundo", () => {
  assert.deepEqual(L.celda(2, 90, -180), [0, 0]); assert.deepEqual(L.celda(2, -90, 180), [89, 0]); assert.deepEqual(L.celda(1, -33.45, -70.67), [123, 109]);
  assert.equal(L.tesela(-33.45, -70.67), "30-27"); assert.equal(L.tesela(-33.45, 289.33), "30-27"); assert.equal(L.tesela(0, 179.999), "22-89"); assert.equal(L.tesela(-90, 540), "44-0");
  assert.ok(Math.abs(L.km(0, 0, 0, 1) - 111.19) < 0.01); assert.ok(Math.abs(L.km(-10, 179.5, -10, -179.5) - 109.5) < 0.1);
});

// La tesela 30-27 cubre de 30° S a 34° S y de 72° O a 68° O.
const LAT = -33.45, LON = -70.67;
const lluvia = (meses: number, valor: (k: number) => number | null) => arma({ lugar: [30, 27] }, [{ n: "lluvia", v: a16((i) => Array.from({ length: meses }, (_, k) => (i === 13 ? valor(k) : null))), m0: "1951-01", b: 3 }]);
test("valor, serie y año de un punto; un mes que falta deja sin total al año", () => {
  const a = L.abre(lluvia(30, (k) => (k === 14 ? null : k))), s = L.mensual("lluvia", LAT, LON, a)!;
  assert.equal(L.valor(s, 1951, 1), 0); assert.equal(L.valor(s, 1952, 3) === L.valor(s, 1952, 3), false); assert.ok(Number.isNaN(L.valor(s, 1900, 1))); assert.ok(Number.isNaN(L.valor(s, 2050, 1)));
  const y = L.anual("lluvia", LAT, LON, a)!; assert.equal(y.v[0], 66); assert.ok(Number.isNaN(y.v[1]), "1952 tiene un mes sin dato"); assert.ok(Number.isNaN(y.v[2]), "1953 va a la mitad");
  assert.equal(L.anual("lluvia", LAT, LON, a, null, [4])!.v[0], 3); assert.equal(L.anual("lluvia", LAT, LON, a, null, [4])!.v[1], 15);
});
test("lo reciente se pega a la base y el hueco entre ambos queda sin dato", () => {
  const r = L.abre(arma({}, [{ n: "lluvia", v: a16((i) => (i === 13 ? [7, 8] : [null, null])), m0: "1953-09" }])), s = L.mensual("lluvia", LAT, LON, L.abre(lluvia(30, (k) => k)), r)!;
  assert.equal(L.valor(s, 1953, 10), 8); assert.ok(Number.isNaN(L.valor(s, 1953, 7))); assert.equal(L.valor(s, 1953, 6), 29);
});
test("si el cuadro es puro mar usa el vecino a 150 km o menos, y lo dice", () => {
  const a = L.abre(lluvia(24, (k) => k)); // solo tiene dato el cuadro de 33° a 34° S y 71° a 70° O
  assert.equal(L.cuadroDe(a, "lluvia", LAT, LON)!.corrido, 0);
  const v = L.cuadroDe(a, "lluvia", -33.05, -71.6)!; assert.ok(v.corrido > 50 && v.corrido < 150);
  assert.ok(L.cuadroDe(a, "lluvia", -33.4, -72.1)!.corrido < 150, "también desde la tesela del lado"); assert.equal(L.cuadroDe(a, "lluvia", -33.4, -73.9), null);
  assert.deepEqual(L.vecinas(-35.333, -72.417), ["31-27", "30-26"]); assert.deepEqual(L.vecinas(-32, -70), []); assert.ok(L.vecinas(0.5, 179.9).includes("22-0")); assert.ok(L.vecinas(89.9, 10).every((t) => t.startsWith("0-") || t.startsWith("1-")));
  assert.equal(L.cuadroDe(a, "lluvia", -30.2, -68.2), null); assert.equal(L.mensual("fuego", LAT, LON, a), null);
});
test("dos épocas: 80 % de los años, no más de tres seguidos sin dato, y con cinco o más por lado para hablar de cambio", () => {
  const s = (v: number[]): L.Anual => ({ anio0: 2000, v: Float64Array.from(v) }), n = NaN;
  assert.equal(L.promedio(s([1, 1, 1, 1, n, 1, 1, 1, 1, n]), { de: 2000, a: 2009 }).alcanza, true);
  assert.equal(L.promedio(s([1, 1, 1, 1, n, n, 1, 1, 1, n]), { de: 2000, a: 2009 }).alcanza, false);
  assert.equal(L.promedio(s([...Array(16).fill(1), n, n, n, n]), { de: 2000, a: 2019 }).alcanza, false, "cuatro seguidos");
  assert.equal(L.promedio(s([1, 1]), { de: 2000, a: 2009 }).alcanza, false, "los años fuera de la serie cuentan como faltantes");
  const c = L.compara(s([10, 12, 9, 11, 10, 20, 22, 19, 21, 20]), { de: 2000, a: 2004 }, { de: 2005, a: 2009 }, true);
  assert.equal(c.distinto, true); assert.ok(Math.abs(c.diferencia - 10) < 1e-9); assert.ok(Math.abs(c.porcentaje - 96.15) < 0.01);
  assert.equal(L.compara(s([10, 30, 5, 25, 10, 12, 28, 9, 22, 15]), { de: 2000, a: 2004 }, { de: 2005, a: 2009 }).distinto, false);
  assert.equal(L.compara(s([1, 2, 1, 9, 9, 9]), { de: 2000, a: 2002 }, { de: 2003, a: 2005 }).distinto, null);
  assert.ok(Number.isNaN(L.compara(s([1, 2]), { de: 1990, a: 1995 }, { de: 2000, a: 2001 }).diferencia)); assert.ok(Number.isNaN(c.antes.varianza) === false);
  assert.ok(Number.isNaN(L.compara(s([-1, -1, -1, -1, -1, 1, 1, 1, 1, 1]), { de: 2000, a: 2004 }, { de: 2005, a: 2009 }, true).porcentaje), "sobre una base negativa un porcentaje no dice nada");
});
test("el mapa de una época junta décadas enteras y pide 80 % de los años", () => {
  const d = L.abre(arma({ decadas: [[1951, 1960], [1961, 1970]] }, [{ n: "1951", v: [[10, 10], [0, null]] }, { n: "n-1951", v: [[10, 5], [10, 0]] }, { n: "1961", v: [[20, 20], [0, 4]] }, { n: "n-1961", v: [[10, 5], [6, 10]] }]));
  const m = L.mapaEpoca(d, { de: 1951, a: 1970 })!; assert.deepEqual([...m.v], [15, NaN, 0, NaN]); assert.equal(L.mapaEpoca(d, { de: 1955, a: 1970 }), null);
  assert.deepEqual([...L.resta(m, { ...m, v: Float64Array.from([1, 1, 1, 1]) }).v], [14, NaN, -1, NaN]);
  const p = L.promedioMapa({ paso: 90, filas: 2, columnas: 4, v: Float64Array.from([1, 1, 1, 1, 3, 3, 3, NaN]) }); assert.ok(Math.abs(p.valor - 13 / 7) < 1e-12); assert.equal(p.cubierto, 0.875);
});
test("sismos: radio de 300 km como tope, del más antiguo al más nuevo, y el cero sí es cero", () => {
  const s = (n: string, v: number[], x: Partial<T> = {}): T => ({ n: `sismos-${n}`, v: [v], ...x });
  const a = L.abre(arma({}, [s("dia", [0, 22061, 40234], { b: 3 }), s("lat", [-33, -36, -45]), s("lon", [-70, -73, -70]), { n: "sismos-hondura", v: [[30, null, 35]] }, s("magnitud", [60, 82, 88], { e: 0.1 })]));
  const l = L.sismosCerca(LAT, LON, 9999, a); assert.deepEqual(l.map((x) => [x.fecha, x.magnitud]), [["1900-01-01", 6]]); assert.ok(Number.isNaN(L.sismosDelMapa(a)[1].hondura));
  assert.equal(L.sismosDelMapa(a)[1].fecha, "1960-05-27"); assert.deepEqual([...L.sismosPorAnio(l, 6, { de: 1900, a: 1902 }).v], [1, 0, 0]);
});
test("pozos: positivo es que el agua está más honda, y con menos de 8 años no se da tendencia", () => {
  const s = (v: number[]): L.Anual => ({ anio0: 2000, v: Float64Array.from(v) });
  assert.ok(Math.abs(L.pendiente(s([10, 11, 12, 13, 14, 15, 16, 90]), { de: 2000, a: 2007 }) - 1) < 1e-9, "un valor loco no la mueve");
  assert.ok(Number.isNaN(L.pendiente(s([1, 2, 3, 4, 5, 6, 7]), { de: 2000, a: 2010 })));
});
test("la duda de una zona sale solo adentro y solo si las épocas quedan a un lado y otro de la fecha", () => {
  const d: L.Duda[] = [{ caja: [-42, -76, -34, -69], desde: "2010-02", porque: "x" }];
  assert.equal(L.dudasDe(d, -38.7, -72.6).length, 1); assert.equal(L.dudasDe(d, -33.4, -70.7).length, 0); assert.equal(L.dudasDe(undefined, 0, 0).length, 0);
  assert.equal(L.dudasDe(d, -38.7, 287.4, { de: 2002, a: 2009 }, { de: 2016, a: 2025 }).length, 1); assert.equal(L.dudasDe(d, -38.7, -72.6, { de: 2003, a: 2005 }, { de: 2006, a: 2009 }).length, 0);
});
