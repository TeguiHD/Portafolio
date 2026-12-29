import assert from "node:assert/strict"; import { test } from "@playwright/test";
import { corte, type Parte } from "../../src/modules/mapa/cortes/base"; import { frase, hace, resumen } from "../../src/modules/mapa/cortes/frases"; import { ESCALA, seCopian, vigencia, voces } from "../../src/modules/mapa/cortes/peso"; import { sucesos } from "../../src/modules/mapa/cortes/une"; import type { Clase, Corte } from "../../src/modules/mapa/cortes/tipos"; import { MIN } from "./mapa-cortes-ayuda";

const T = MIN("2026-12-29T15:00:00Z"), vivo = () => T - 10, viejo = () => T - 5 * 1440, NOMBRE: Record<string, string> = { mop: "Vialidad", carab: "Carabineros", a: "Radio A", b: "Diario B", c: "Canal C" }, n = (f: string) => NOMBRE[f] ?? f;
let i = 0; const pon = (fuente: string, clase: Clase, x: Partial<Parte> = {}, familia = fuente): Corte => corte({ id: fuente, familia, clase, pais: "cl" }, { id: `${fuente}-${++i}`, estado: "cortado", causa: "derrumbe", via: "Ruta G-25", comuna: "San José de Maipo", detalle: `Aviso número ${i} de ${fuente} con sus propias palabras ${"xyz".repeat(i)}`, avisado: T - 20, ...x });
const dice = (cs: Corte[], cambio = vivo, prensaSola = false) => sucesos(cs, T, cambio, { prensaSola }), una = (cs: Corte[], cambio = vivo, prensaSola = false) => { const s = dice(cs, cambio, prensaSola); assert.equal(s.length, 1); return frase(s[0]!, T, n); };

test("cada clase se dice con sus palabras, sin porcentajes", () => {
    assert.equal(una([pon("mop", "camino")]).quien, "Lo informa Vialidad, hace 20 min"); assert.equal(una([pon("carab", "autoridad")]).quien, "Lo informa Carabineros, hace 20 min"); assert.equal(una([pon("a", "prensa"), pon("b", "prensa")], vivo, true).quien, "Lo publican Radio A y Diario B, por separado, hace 20 min");
    assert.equal(una([pon("a", "cita")], vivo, true).quien, "Lo publica Radio A, que cita a la autoridad, hace 20 min"); assert.equal(una([pon("a", "prensa")], vivo, true).quien, "Lo dice Radio A, hace 20 min; sin confirmar"); assert.deepEqual(ESCALA, ["camino", "autoridad", "varios", "cita", "medio"]);
});
test("la prensa sola no se muestra; acompañando a una autoridad, sí", () => { assert.equal(dice([pon("a", "prensa"), pon("b", "prensa"), pon("c", "cita")]).length, 0); const s = dice([pon("a", "prensa"), pon("mop", "camino")]); assert.equal(s.length, 1); assert.equal(s[0]!.respaldo, "camino"); assert.deepEqual(s[0]!.voces.map(v => v.fuente), ["mop", "a"]); });
test("una nota nunca dice «ahora»", () => { const f = una([pon("a", "cita")], vivo, true); assert.match(f.titulo, /^Se informó que no se pasa/); assert.equal(f.nota, "Es una noticia: no sabemos si sigue."); });
test("los que se copian cuentan una vez", () => {
    const t = "Un derrumbe mantiene cortada la ruta G-25 a la altura de San Gabriel según informó Carabineros"; assert.ok(seCopian(t, t + " esta tarde")); assert.ok(!seCopian(t, "Rocas sobre el camino al volcán dejan aislados a los vecinos del Cajón"));
    assert.equal(dice([pon("a", "prensa", { detalle: t }), pon("b", "prensa", { detalle: t + " esta tarde" })], vivo, true)[0]!.respaldo, "medio"); assert.equal(dice([pon("a", "prensa", {}, "dueño"), pon("b", "prensa", {}, "dueño")], vivo, true)[0]!.respaldo, "medio"); assert.equal(voces([pon("a", "prensa"), pon("a", "prensa"), pon("b", "prensa")]).length, 2);
});
test("dos relojes: la hora del aviso y la última vez que se movió la lista", () => {
    const c = pon("mop", "camino", { avisado: T - 30 * 1440 }); assert.equal(vigencia(c, T, T - 60), "ahora"); assert.equal(vigencia(c, T, T - 2 * 1440), "callado"); assert.equal(vigencia(c, T, null), "callado");
    const f = una([c], viejo); assert.equal(f.titulo, "Se informó que no se pasa: derrumbe"); assert.match(f.quien, /^Lo informa Vialidad, el 29 de noviembre$/); assert.match(f.nota!, /más de un día sin mover su lista: no sabemos si sigue/);
});
test("lo futuro, lo vencido y lo que tiene la hora mala no sale", () => { assert.equal(dice([pon("mop", "camino", { desde: T + 60 }), pon("mop", "camino", { hasta: T }), pon("a", "prensa", { avisado: T + 600 })], vivo, true).length, 0); assert.equal(una([pon("mop", "camino", { avisado: T + 600 })]).quien, "Lo informa Vialidad, sin hora", "un parte oficial firmado para más tarde vale, pero su hora no"); assert.equal(dice([pon("a", "prensa", { avisado: null }), pon("b", "prensa", { avisado: T - 4 * 1440 })], vivo, true).length, 0); });
test("una reapertura cancela a los de su rango o menos; si viene de menos rango, se cuenta", () => {
    const cierra = pon("mop", "camino", { avisado: T - 300 }), abre = (f: string, k: Clase, avisado = T - 10) => pon(f, k, { estado: "abierto", causa: null, avisado });
    assert.equal(dice([cierra, abre("mop2", "camino")]).length, 0); const f = una([cierra, abre("a", "prensa")]); assert.equal(f.nota, "Radio A dice que ya se abrió, hace 10 min."); assert.equal(una([cierra, abre("mop2", "camino", T - 600)]).nota, null, "una reapertura anterior no abre un corte nuevo"); assert.equal(dice([abre("mop", "camino")]).length, 0);
});
test("manifestaciones: autoridad de tránsito o dos medios; si no, ni el corte", () => {
    const m = { causa: "manifestacion", via: "Ruta 68", comuna: "Pudahuel" } as const; assert.equal(dice([pon("a", "prensa", m)], vivo, true).length, 0); assert.equal(dice([pon("a", "cita", m)], vivo, true).length, 0); assert.equal(dice([pon("a", "prensa", m, "x"), pon("b", "prensa", m, "x")], vivo, true).length, 0); assert.equal(dice([pon("a", "prensa", m), pon("b", "prensa", m)], vivo, true).length, 1); assert.equal(dice([pon("carab", "autoridad", m)]).length, 1);
    assert.equal(dice([pon("a", "prensa", { ...m, avisado: T - 7 * 60 }), pon("b", "prensa", { ...m, avisado: T - 8 * 60 })], vivo, true).length, 0, "la de ayer no es de hoy");
    const s = dice([pon("carab", "autoridad", { ...m, detalle: "Corte por protesta que convoca la Agrupación Inventada" })])[0]!; assert.doesNotMatch(JSON.stringify(s), /convoca|Agrupación/, "el texto que nombra a quien convoca no viaja");
});
test("qué es el mismo hecho", () => {
    const k = (x: Partial<Parte>, y: Partial<Parte>, fy = "carab") => dice([pon("mop", "camino", x), pon(fy, "autoridad", y)]).length;
    assert.equal(k({ via: "RUTA 5", km: [230, 230], region: "Coquimbo", comuna: null }, { via: "Ruta 5 Norte", km: [233, 233], region: "Coquimbo", comuna: null }), 1); assert.equal(k({ via: "Ruta 5", km: [230, 230], region: "Coquimbo", comuna: null }, { via: "Ruta 5", km: [230, 230], region: "Maule", comuna: null }), 2, "el km 230 existe dos veces"); assert.equal(k({ via: "Ruta 5", km: [230, 230], comuna: null }, { via: "Ruta 5", km: [260, 260], comuna: null }), 2);
    assert.equal(k({ puntos: [[-70.6, -33.4]], via: "Calle Uno" }, { puntos: [[-70.601, -33.4]], via: "Pasaje Dos" }), 1); assert.equal(k({ puntos: [[-70.6, -33.4]] }, { puntos: [[-70.7, -33.4]] }), 2); assert.equal(k({ causa: "aluvion" }, { causa: "crecida" }), 1, "barro y agua se confunden"); assert.equal(k({ causa: "choque" }, { causa: "nieve" }), 2); assert.equal(k({ via: null }, { via: null }), 1); assert.equal(k({ via: null, causa: null }, { via: null }), 2);
    assert.equal(dice([pon("mop", "camino"), pon("mop", "camino", { avisado: T - 50 })]).length, 2, "dos fichas de la misma fuente son dos hechos"); assert.equal(dice([pon("mop", "camino"), pon("mop", "camino")]).length, 1, "salvo el mismo corte partido en tramos");
    assert.equal(sucesos([pon("mop", "camino"), { ...pon("carab", "autoridad"), pais: "ar" }], T, vivo).length, 2);
});
test("el lugar no dice más de lo que se sabe", () => {
    assert.equal(una([pon("mop", "camino", { via: "Ruta 5", km: [851.5, 851.5], comuna: "Caldera", causa: "choque" })]).lugar, "Ruta 5, km 851,5, Caldera"); assert.equal(una([pon("mop", "camino", { via: null })]).lugar, "San José de Maipo, sin calle informada"); assert.equal(una([pon("mop", "camino", { via: null, comuna: null })]).lugar, "Lugar sin precisar");
    const f = una([pon("mop", "camino", { causa: null, programado: true, porHoras: true })]); assert.equal(f.titulo, "No se pasa: sin causa informada"); assert.equal(f.nota, "Es un corte programado: nadie avisó si empezó. Solo a ciertas horas.");
});
test("tiempo en palabras y cuentas sin promesas", () => {
    assert.deepEqual([0, 5, 59, 60, 200, 2000, 3 * 1440].map(m => hace(T - m, T)), ["recién", "hace 5 min", "hace 59 min", "hace 1 h", "hace 3 h", "hace 33 h", "hace 3 días"]); assert.equal(hace(MIN("2025-11-21T15:00:00Z"), T), "el 21 de noviembre de 2025");
    assert.equal(resumen([], 3), "Sin cortes informados por las 3 fuentes que miramos."); assert.equal(resumen([], 0), "No hay ninguna fuente respondiendo. No sabemos si hay cortes."); assert.equal(resumen(dice([pon("mop", "camino"), pon("mop", "camino", { via: "Ruta 5", estado: "parcial" })]), 3), "1 corte informado, 1 con paso a medias"); assert.equal(resumen(dice([pon("mop", "camino")], viejo), 1), "1 sin confirmar que siga");
});
test("ninguna frase promete ni recomienda", () => { for (const e of ["cortado", "sentido", "parcial", "restringido"] as const) for (const k of ["camino", "autoridad"] as const) for (const v of [vivo, viejo]) { const f = Object.values(una([pon("mop", k, { estado: e })], v)).join(" "); assert.doesNotMatch(f, /segur[ao]|recomend|use |tome |alternativ|%|evite/i); } });
