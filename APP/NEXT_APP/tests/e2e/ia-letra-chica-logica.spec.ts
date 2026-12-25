import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { espacios, leerContrato, maximoSemanal, tipoDe } from "../../src/modules/ia/letra-chica/leer";
import { Lector, type Pesos, type Tipo } from "../../src/modules/ia/letra-chica/modelo";
import { cantidades, fechas, horarios, plano, valorDe } from "../../src/modules/ia/letra-chica/numeros";

/** «Letra chica»: leer los números de un contrato como vengan escritos. */
const c = (t: string) => cantidades(plano(t)).map((x) => [x.valor, x.unidad]);

test("los números con cifras, con palabras o de las dos formas", () => {
    expect(c("45 horas semanales")).toEqual([[45, "hora"]]);
    expect(c("cuarenta y cinco (45) horas semanales")).toEqual([[45, "hora"]]);
    expect(c("30 (treinta) días de anticipación")).toEqual([[30, "dia"]]);
    expect(c("turnos de diez horas y media cada uno")).toEqual([[10.5, "hora"]]);
    expect(c("media hora de colación, o quince minutos")).toEqual([[0.5, "hora"], [15, "minuto"]]);
    expect(c("un recargo del veinte por ciento, 20% o 1,5 U.F.")).toEqual([[20, "por ciento"], [20, "por ciento"], [1.5, "uf"]]);
    expect(c("ciento veinte días; dos años; un mes")).toEqual([[120, "dia"], [2, "ano"], [1, "mes"]]);
    expect(c("con un cuarto de hora para comer")).toEqual([[15, "minuto"]]);
    expect(c("de 13:00 a 19:45 horas, de 9.00 a 18.00 horas o hasta las 20 horas")).toEqual([]);
    expect(c("no superior a 10 horas diarias")).toEqual([[10, "hora"]]);
    expect(c("una multa de $30.000 y el artículo 22")).toEqual([]);
    expect(valorDe("cincuenta y dos")).toBe(52); expect(valorDe("1.200")).toBe(1200);
});

test("el texto plano mide lo mismo que el original", () => { const t = "Cláusula 2.ª: ﬁjación, Ñuñoa… İ"; expect(plano(t).length).toBe(t.length); });

test("las fechas, también cuando la primera no dice el año", () => {
    const f = (t: string) => fechas(plano(t)).map((d) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`);
    expect(f("desde el 1 de enero hasta el 31 de diciembre de 2026")).toEqual(["2026-1-1", "2026-12-31"]);
    expect(f("del primero de marzo de 2026 al 15/03/2028")).toEqual(["2026-3-1", "2028-3-15"]);
    expect(f("el 5 de abril de dos mil veintisiete")).toEqual(["2027-4-5"]);
});

test("los tramos del reloj", () => {
    expect(horarios(plano("de lunes a viernes, de 9:00 a 18:30 horas")).map((h) => [h.de, h.a])).toEqual([[540, 1110]]);
    expect(horarios(plano("entre las 08.00 y las 13.00 horas y desde las 14:00 hasta las 18:00 hrs.")).map((h) => [h.de, h.a])).toEqual([[480, 780], [840, 1080]]);
    expect(horarios(plano("de 9 de la mañana a 2 de la tarde y de 4 de la tarde a 8 de la noche")).map((h) => [h.de / 60, h.a / 60])).toEqual([[9, 14], [16, 20]]);
    expect(horarios(plano("Se ingresa a las 07:00 y se sale a las 20:00 horas")).map((h) => [h.de / 60, h.a / 60])).toEqual([[7, 20]]);
    expect(horarios(plano("de 15 a 20 días"))).toEqual([]);
});

const pesos = JSON.parse(readFileSync("src/modules/ia/letra-chica/pesos.json", "utf8")) as Record<Tipo, Pesos>, lector = (t: Tipo) => new Lector(pesos[t]), HOY = new Date("2026-12-25T12:00:00Z");
const leer = (texto: string, t: Tipo) => leerContrato(texto, t, lector(t), HOY).filter((h) => h.veredicto === "choca" || h.veredicto === "ojo").map((h) => h.punto);

test("marca lo que no calza por su número y deja tranquilo lo que está bien", () => {
    expect(leer("TERCERO: Jornada. La jornada será de cuarenta y cinco horas semanales, distribuidas de lunes a sábado.", "trabajo")).toContain("t-jornada");
    expect(leer("TERCERO: Jornada. La jornada será de cuarenta y dos horas semanales, distribuidas de lunes a viernes.", "trabajo")).not.toContain("t-jornada");
});

test("el máximo de horas sigue el calendario de la ley", () => {
    expect(maximoSemanal(new Date("2026-04-25T12:00:00Z"))).toBe(44); expect(maximoSemanal(HOY)).toBe(42); expect(maximoSemanal(new Date("2028-04-27T12:00:00Z"))).toBe(40);
});

test("reconoce de qué es el contrato y ve los espacios sin llenar", () => {
    expect(tipoDe("CONTRATO DE ARRENDAMIENTO. El arrendador entrega al arrendatario el inmueble. La renta mensual será de $400.000 y la garantía, de un mes.")).toBe("arriendo");
    expect(espacios("El arrendatario pagará $__________ el día ____ de cada mes.").length).toBeGreaterThan(0); expect(espacios("El arrendatario pagará $400.000 el día 5 de cada mes.")).toHaveLength(0);
});

/** Los 24 contratos del examen a ciegas: las cifras publicadas salen de aquí. Si un cambio las baja, la prueba lo dice. */
test("mantiene lo que logró en el examen", () => {
    const examen = JSON.parse(readFileSync("tests/fixtures/letra-chica-examen.json", "utf8")); expect(Array.isArray(examen) ? examen.length : Object.keys(examen).length).toBe(24);
    const sale = execFileSync("node", ["scripts/letra-chica/medir.mjs", "tests/fixtures/letra-chica-examen.json"], { encoding: "utf8" }); test.info().annotations.push({ type: "examen", description: sale });
    expect(sale).toMatch(/50 de 74/); expect(sale).toMatch(/65 de 74/); expect(sale).toMatch(/94\s?%/);
});
