/** Una salida cerrada no es una autopista cerrada. El defecto se encontró al releer, después del examen: 24 de 356 cierres lo decían mal. */
import assert from "node:assert/strict"; import { test } from "@playwright/test";
import { corte } from "../../src/modules/mapa/cortes/base"; import { frase, resumen, sinFuente } from "../../src/modules/mapa/cortes/frases"; import { FUENTES } from "../../src/modules/mapa/cortes/fuentes"; import { sucesos } from "../../src/modules/mapa/cortes/une"; import { horas, muestra } from "./mapa-cortes-ayuda";

const T = 29_000_000, q = { id: "x", familia: "x", clase: "camino", pais: "nl" } as const, lee = (id: string, s: string, ahora: number) => FUENTES.find(f => f.id === id)!.lee(s, { ahora }).cortes;
const registro = (id: string, medida: string, calzada: string) => `<situationRecord id="${id}"><validity><validityStatus>active</validityStatus></validity><roadNumber>A12</roadNumber><carriageway><carriageway>${calzada}</carriageway></carriageway><roadOrCarriagewayOrLaneManagementType>${medida}</roadOrCarriagewayOrLaneManagementType></situationRecord>`;
const datex = (...rs: string[]) => lee("nl-ndw", `<d><publicationTime>2026-12-29T04:00:00Z</publicationTime><situation id="S1">${rs.join("")}</situation></d>`, T);
test("DATEX: manda la vía principal", () => {
    const solo = datex(registro("a", "roadClosed", "exitSlipRoad"))[0]!; assert.equal(solo.parte, "ramal"); assert.equal(solo.estado, "cortado");
    const dos = datex(registro("a", "roadClosed", "exitSlipRoad"), registro("b", "laneClosures", "mainCarriageway"))[0]!; assert.equal(dos.parte, null); assert.equal(dos.estado, "parcial");
    assert.equal(datex(registro("a", "roadClosed", "mainCarriageway"))[0]!.parte, null); assert.equal(datex(registro("a", "roadClosed", "serviceRoad"))[0]!.parte, "lateral");
});
test("Kansas, muestra real: la US 40 dice «Exit Ramp Closed»; la US 169, berma, entrada y salida", () => { const c = lee("us-ks", muestra("us-ks")!, horas["us-ks"]!); assert.deepEqual(c.filter(x => x.parte).map(x => [x.via, x.estado]), [["US 169", "parcial"], ["US 40", "sentido"]]); });
test("California: salida cerrada, y pista rápida cerrada", () => {
    const d = JSON.parse(muestra("us-ca-07")!), con = (facility: string) => { const x = structuredClone(d.data.find((y: { lcs: { closure: { typeOfClosure: string; code1097: { isCode1097: string } } } }) => y.lcs.closure.typeOfClosure === "Full" && y.lcs.closure.code1097.isCode1097 === "true")); x.lcs.closure.facility = facility; return lee("us-ca-07", JSON.stringify({ data: [x] }), horas["us-ca-07"]!)[0]!; };
    assert.equal(con("Off Ramp").parte, "ramal"); assert.equal(con("Mainline").parte, null); assert.equal(con("Mainline").estado, "cortado"); assert.equal(con("HOV").estado, "parcial"); assert.equal(con("HOV").parte, null);
});
test("la frase y la cuenta lo dicen, y no se junta con la vía principal", () => {
    const a = corte(q, { id: "a", estado: "cortado", causa: "obra", via: "A12", parte: "ramal", puntos: [[5, 52]], avisado: T - 5 }), b = corte({ ...q, id: "y", familia: "y" }, { id: "b", estado: "parcial", causa: "obra", via: "A12", puntos: [[5, 52]], avisado: T - 5 });
    const s = sucesos([a, b], T, () => T); assert.equal(s.length, 2); assert.equal(frase(s.find(x => x.c.parte)!, T, () => "NDW").lugar, "Entrada o salida de A12"); assert.equal(frase({ ...s.find(x => x.c.parte)!, c: { ...a, via: null } }, T, () => "NDW").lugar, "Entrada o salida, sin vía informada"); assert.equal(resumen(s, 2), "1 con paso a medias, 1 en entradas, salidas o vías laterales");
    assert.equal(corte(q, { id: "n", estado: "cortado", via: "SH 1 Curran Street On-ramp Northbound" }).parte, "ramal");
});
test("un país sin fuente no se lee como «sin cortes»", () => { assert.match(sinFuente("Chile"), /No sabemos/); assert.doesNotMatch(sinFuente("Chile"), /sin cortes/i); });
