/** Los CSV de /planeta: se abren bien en una planilla y ningún texto ajeno puede ejecutarse en ella. */
import { test } from "@playwright/test";
import assert from "node:assert/strict";
import { celda, DATOS, escribe, lee, nombreArchivo, numero, PLANILLA } from "../../src/modules/planeta/lector/csv";

let s = 20261229;
const azar = (n: number): number => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s % n; };
const MALOS = ["=", "+", "-", "@", "\t", "\r", "\n", '"', "'", ";", ",", " ", "＝", "＋", "－", "＠", "−", "\u00a0", "\ufeff", "\u200b", "|", "\0", "%", "#", "ñ", "😀"], RESTO = [..."abcXYZ019()!$. ñ\"';,\n\r\t=+-@"];
const texto = (): string => Array.from({ length: azar(4) }, () => MALOS[azar(MALOS.length)]).join("") + Array.from({ length: azar(12) }, () => RESTO[azar(RESTO.length)]).join("");
/** Lo que ve la planilla: la celda sin comillas ni espacios de adelante. Escrito aparte de la defensa, con lista propia. */
const ejecuta = (x: string): boolean => /^[=+\-@\t\r\n＝＋－＠−]/u.test(x) || /^[=+\-@＝＋－＠−]/u.test(x.replace(/^[\s\u200b-\u200f\u2060\ufeff]+/u, ""));

for (const [nombre, f] of [["planilla", PLANILLA], ["datos", DATOS]] as const) {
  test(`100.000 textos al azar, formato ${nombre}: ninguno queda como fórmula y todos se recuperan`, () => {
    let peligrosos = 0;
    for (let i = 0; i < 100_000; i++) {
      const x = texto(), y = texto(), c = celda(x, f), abierta = c.startsWith('"') ? c.slice(1, -1).replaceAll('""', '"') : c;
      if (ejecuta(x)) peligrosos++;
      assert.ok(!ejecuta(abierta), JSON.stringify([x, c]));
      assert.ok(!/^[^"].*[\r\n]/s.test(c), "un salto de línea sin comillas parte la fila en dos");
      if (i % 10 === 0) assert.deepEqual(lee(escribe([], [{ nombre: "a" }, { nombre: "b" }], [[x, y]], f), f)[1], [x, y]);
      else if (x !== "") assert.deepEqual(lee(c + f.fin, f), [[x]], JSON.stringify(x));
    }
    assert.ok(peligrosos > 20_000, `solo ${peligrosos} eran peligrosos`);
  });
}
test("los ataques conocidos", () => {
  for (const x of ["=1+1", "=HYPERLINK(\"http://x\")", "+cmd|' /C calc'!A0", "-2+3+cmd|' /C calc'!A0", "@SUM(1+1)*cmd|' /C calc'!A0", "\t=1", " =1", "\n=1", "'=1", "=1;=2", "=1,=2", "＝1+1", "\ufeff=1"]) for (const f of [PLANILLA, DATOS]) {
    const c = celda(x, f); assert.ok(c.startsWith(`"'`), c); assert.deepEqual(lee(c + f.fin, f), [[x]]); assert.equal(lee(c + f.fin, f)[0].length, 1);
  }
});
test("un número negativo sigue siendo número", () => {
  assert.equal(celda(-1.234, PLANILLA, 2), "-1,23"); assert.equal(celda(-1.234, DATOS, 2), "-1.23"); assert.equal(celda(-0.001, DATOS, 2), "0.00"); assert.equal(celda(-70.67, PLANILLA, 2), "-70,67");
  assert.equal(numero(1234567.891, 1, PLANILLA), "1234567,9");
});
test("sin dato es una celda vacía, y el cero es cero", () => {
  for (const x of [NaN, Infinity, null, undefined]) assert.equal(celda(x, PLANILLA, 1), "");
  assert.equal(celda(0, PLANILLA, 1), "0,0");
});
test("el encabezado: una nota por fila, con # adelante, aunque la nota traiga saltos", () => {
  const t = escribe(["uno\ndos; tres", "=1"], [{ nombre: "fecha" }, { nombre: "x", decimales: 1 }], [["2020-01-01", -2], ["2020-02-01", NaN]], PLANILLA);
  assert.ok(t.startsWith("\ufeff")); assert.deepEqual(lee(t, PLANILLA), [["# uno dos; tres"], ["# =1"], ["fecha", "x"], ["2020-01-01", "-2,0"], ["2020-02-01", ""]]);
  const d = escribe(['a 1,5 km, "b"\r\n=1', "=1+1,=2"], [{ nombre: "x", decimales: 1 }], [[-2]], DATOS).split("\r\n");
  assert.deepEqual(d, ["# a 1.5 km; ”b” =1", "# =1+1;=2", "x", "-2.0", ""], "con comas, la nota queda pelada y en una sola celda");
  assert.equal(nombreArchivo("meses", -33.45, -70.67), "planeta-meses_-33.45_-70.67.csv");
});
