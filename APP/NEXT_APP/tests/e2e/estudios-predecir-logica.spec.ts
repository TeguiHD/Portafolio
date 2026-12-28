import { expect, test } from "@playwright/test";
import { avisos, cuenta, CURVAS, FIN, GRANDES, LUNA, MESES, NOMBRES } from "../../src/modules/investigacion/terremotos/alarma";
import { acierta, azar, espera, FAMOSAS, nocheDe, NOCHES, PRIMERAS, sortear } from "../../src/modules/investigacion/pizza/noches";

/** La alarma de terremotos y las noches de pizza, contra cifras sacadas aparte con otro programa (Python) sobre los mismos catálogos. */
// Con 11, el cálculo de afuera daba un acierto más: el undécimo sismo de 1985 fue diez segundos antes del terremoto. Aquí el tiempo va de a cuarto de hora y eso no cuenta como aviso.
// Por cada N de 1 a 40: avisos sin contar réplicas, cuántos aciertan, avisos de réplicas y terremotos anticipados.
const APARTE = [[336, 7, 43, 8], [248, 5, 37, 6], [130, 5, 27, 5], [72, 4, 21, 4], [46, 3, 18, 3], [30, 2, 16, 2], [19, 2, 15, 2], [15, 2, 16, 2], [13, 2, 14, 2], [10, 2, 15, 2], [8, 1, 16, 1], [7, 1, 16, 1], [6, 1, 15, 1], [4, 1, 13, 1], [4, 1, 12, 1], [3, 1, 11, 1], [3, 1, 11, 1], [3, 1, 10, 1], [2, 1, 8, 1], [2, 1, 8, 1], [2, 1, 8, 1], [2, 1, 8, 1], [2, 1, 8, 1], [2, 1, 8, 1], [2, 1, 8, 1], [2, 1, 7, 1], [2, 1, 6, 1], [2, 1, 6, 1], [1, 1, 6, 1], [1, 1, 5, 1], [1, 1, 5, 1], [1, 1, 5, 1], [1, 1, 5, 1], [1, 1, 5, 1], [1, 1, 5, 1], [1, 1, 5, 1], [1, 1, 5, 1], [1, 1, 4, 1], [0, 0, 5, 0], [0, 0, 5, 0]];

test("la alarma cuenta lo mismo que el cálculo hecho aparte, para los cuarenta límites", () => {
    for (const [i, esperado] of APARTE.entries()) { const l = avisos(i + 1), c = cuenta(l); expect([c.suena, c.acierta, l.filter((a) => a.que === "replicas").length, c.vistos], `N = ${i + 1}`).toEqual(esperado); expect(c.vistos + c.perdidos).toBe(10); }
});
test("los diez terremotos y las cinco zonas calzan con el catálogo", () => {
    expect(GRANDES.map((g) => `${g.anio} ${g.mag}`)).toEqual(expect.arrayContaining(["1985 8", "2010 8.8", "2014 8.2", "2015 8.3", "2016 7.6"])); expect(GRANDES).toHaveLength(10);
    expect(CURVAS).toHaveLength(NOMBRES.length); for (const c of CURVAS) expect(c).toHaveLength(MESES);
    for (const n of [1, 5, 40]) for (const a of avisos(n)) { expect(a.hasta).toBeGreaterThan(a.desde); expect(a.desde).toBeLessThan(FIN); }
    expect([LUNA.con, LUNA.sin].map((l) => l.reduce((a, b) => a + b, 0))).toEqual([3102, 872]);
});
test("las noches de pizza aciertan lo que dice el índice", () => {
    for (const [plazo, pct] of [[1, 5.7], [3, 12], [7, 21.4]] as const) expect(100 * azar(plazo)).toBeCloseTo(pct, 0);
    expect(FAMOSAS.map((f) => acierta(nocheDe(f), 3))).toEqual(Array(7).fill(true)); expect(nocheDe("1986-01-01")).toBe(0);
    expect([1, 3, 14].map((p) => PRIMERAS.filter((x) => acierta(x, p)).length), "la muestra inicial acierta lo mismo que el promedio").toEqual([6, 12, 33]);
    expect(new Set(PRIMERAS).size).toBe(100); for (const x of [...PRIMERAS, ...sortear()]) { expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThan(NOCHES); expect(espera(x)).toBeLessThanOrEqual(14); }
});
