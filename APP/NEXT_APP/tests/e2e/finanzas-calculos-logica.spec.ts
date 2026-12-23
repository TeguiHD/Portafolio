import { expect, test } from "@playwright/test";
import { anterior, avisoDeVencimiento, cambio, claveDe, claveMes, leerMes, limites, mesDeHoy, moverMes, parte, presupuestoDelMes, proyectar, resumenDeMeses, totales, ultimosMeses, convertir, netos } from "../../src/modules/finance/calculos";

const dia = (d: string) => new Date(`${d}T00:00:00Z`), corte = (a: { inicio: Date; fin: Date }) => [a.inicio.toISOString().slice(0, 10), a.fin.toISOString().slice(0, 10)];

test("el mes es el de Chile y sus límites son días guardados", () => {
    // 31 de diciembre a las 22:30 en Santiago: en UTC ya es enero.
    expect(mesDeHoy(new Date("2027-01-01T01:30:00Z"))).toEqual({ anio: 2026, mes: 12 });
    expect(corte(limites({ anio: 2028, mes: 2 }))).toEqual(["2028-02-01", "2028-02-29"]); expect(limites({ anio: 2028, mes: 2 }).dias).toBe(29);
    const f = limites({ anio: 2026, mes: 12 }).fin; expect(f.toISOString()).toBe("2026-12-31T23:59:59.999Z");
    expect(claveDe(dia("2026-03-01"))).toBe("2026-03"); expect(claveMes({ anio: 2026, mes: 3 })).toBe("2026-03");
    expect(moverMes({ anio: 2026, mes: 1 }, -1)).toEqual({ anio: 2025, mes: 12 }); expect(moverMes({ anio: 2026, mes: 11 }, 14)).toEqual({ anio: 2028, mes: 1 });
});

test("los últimos meses no se saltan febrero, aunque hoy sea 31", () => {
    expect(ultimosMeses(3, new Date("2027-03-31T15:00:00Z")).map(claveMes)).toEqual(["2027-01", "2027-02", "2027-03"]);
    expect(ultimosMeses(12, new Date("2026-12-23T15:00:00Z"))).toHaveLength(12);
});

test("un mes mal escrito no se acepta y sin mes se usa el de hoy", () => {
    const hoy = new Date("2026-12-23T15:00:00Z");
    expect(leerMes(null, null, hoy)).toEqual({ anio: 2026, mes: 12 }); expect(leerMes("2026", "3", hoy)).toEqual({ anio: 2026, mes: 3 });
    for (const [a, m] of [["2026", "13"], ["2026", "0"], ["hola", "3"], ["2026", "3.5"], ["99999", "1"], ["1200", "1"]] as const) expect(leerMes(a, m, hoy), `${a}-${m}`).toBeNull();
});

test("el mes en curso se compara con los mismos días del anterior; uno cerrado, con el mes entero", () => {
    const hoy = new Date("2026-12-23T15:00:00Z");
    const a = anterior({ anio: 2026, mes: 12 }, hoy); expect(corte(a)).toEqual(["2026-11-01", "2026-11-23"]); expect(a.hasta).toBe(23);
    const b = anterior({ anio: 2026, mes: 11 }, hoy); expect(corte(b)).toEqual(["2026-10-01", "2026-10-31"]); expect(b.hasta).toBeNull();
    // El 31 de marzo ya es el último día: febrero va completo.
    const c = anterior({ anio: 2027, mes: 3 }, new Date("2027-03-31T15:00:00Z")); expect(corte(c)).toEqual(["2027-02-01", "2027-02-28"]); expect(c.hasta).toBeNull();
    const d = anterior({ anio: 2027, mes: 3 }, new Date("2027-03-30T15:00:00Z")); expect(corte(d)).toEqual(["2027-02-01", "2027-02-28"]);
});

test("una transferencia entre cuentas propias no es ingreso ni gasto, y nada se divide por cero", () => {
    expect(totales([{ type: "INCOME", amount: 100 }, { type: "EXPENSE", amount: 30 }, { type: "TRANSFER", amount: 999 }])).toEqual({ ingresos: 100, gastos: 30 });
    expect(cambio(150, 100)).toBe(50); expect(cambio(2, 3)).toBe(-33.3); expect(cambio(5, 0)).toBe(0); expect(parte(5, 0)).toBe(0); expect(parte(1, 4)).toBe(25);
});

test("los presupuestos se llevan al mes y uno general manda sobre la suma de las categorías", () => {
    const b = (amount: number, period: string, categoryId: string | null) => ({ amount, period, categoryId });
    expect(presupuestoDelMes([b(1_200_000, "YEARLY", "a"), b(50_000, "MONTHLY", "b"), b(300_000, "QUARTERLY", "c")], 31)).toBe(250_000);
    expect(presupuestoDelMes([b(7_000, "WEEKLY", "a")], 28)).toBe(28_000);
    expect(presupuestoDelMes([b(400_000, "MONTHLY", null), b(90_000, "MONTHLY", "a")], 30)).toBe(400_000);
    // La misma categoría con tope mensual y anual: vale el más estricto, no los dos sumados.
    expect(presupuestoDelMes([b(100_000, "MONTHLY", "a"), b(600_000, "YEARLY", "a")], 30)).toBe(50_000); expect(presupuestoDelMes([], 30)).toBe(0);
});

test("la proyección no multiplica el arriendo: lo fijo se suma una vez y lo variable sigue su ritmo", () => {
    const gastos = [{ amount: 500_000, fijo: true }, { amount: 30_000, fijo: false }, { amount: 20_000, fijo: false }];
    expect(proyectar({ gastos, dia: 5, dias: 30, porVenir: 40_000 })).toBe(500_000 + 50_000 / 5 * 30 + 40_000);
    expect(proyectar({ gastos, dia: 30, dias: 30, porVenir: 0 })).toBe(550_000); expect(proyectar({ gastos: [], dia: 1, dias: 30, porVenir: 0 })).toBe(0);
});

test("los promedios usan los meses cerrados con movimientos, no los vacíos ni el que va a medias", () => {
    const m = (key: string, income: number, expenses: number, count = 1) => ({ key, income, expenses, balance: income - expenses, count });
    const meses = [m("2026-08", 0, 0, 0), m("2026-09", 0, 0, 0), m("2026-10", 1000, 400), m("2026-11", 1000, 800), m("2026-12", 0, 500)];
    const r = resumenDeMeses(meses, "2026-12"); expect(r).toMatchObject({ meses: 2, ingreso: 1000, gasto: 600, balance: 400, ahorro: 40 }); expect(r.mejor?.key).toBe("2026-10"); expect(r.peor?.key).toBe("2026-11");
    // Un mes sin movimientos en medio sí cuenta: esa vez no se gastó.
    expect(resumenDeMeses([m("2026-09", 900, 300), m("2026-10", 0, 0, 0), m("2026-11", 900, 300)], "2026-12")).toMatchObject({ meses: 3, ingreso: 600, gasto: 200 });
    // Recién partiendo: solo hay mes en curso, y se usa ese. Con un solo mes no hay «mejor» ni «peor».
    expect(resumenDeMeses([m("2026-11", 0, 0, 0), m("2026-12", 100, 40)], "2026-12")).toMatchObject({ meses: 1, ingreso: 100, gasto: 40, mejor: null, peor: null });
    expect(resumenDeMeses([m("2026-12", 0, 0, 0)], "2026-12")).toMatchObject({ meses: 0, ingreso: 0, gasto: 0, ahorro: 0, mejor: null });
});

test("un pago vencido sigue avisando hasta que se registra o se salta", () => {
    expect(avisoDeVencimiento("Luz", 4, 3)).toBeNull(); expect(avisoDeVencimiento("Luz", 3, 3)?.texto).toBe("Tu pago de Luz vence en 3 días."); expect(avisoDeVencimiento("Luz", 0, 0)?.texto).toBe("Tu pago de Luz vence hoy.");
    expect(avisoDeVencimiento("Luz", -1, 3)).toMatchObject({ atrasado: true, titulo: "Pago «Luz» atrasado" }); expect(avisoDeVencimiento("Luz", -40, 0)?.texto).toMatch(/^Venció hace 40 días\./);
});

test("cada movimiento mueve los saldos con una sola regla, y borrarlo los deja como estaban", () => {
    const lista = [
        { type: "INCOME", amount: 100, accountId: "a", toAccountId: null }, { type: "EXPENSE", amount: 30, accountId: "a", toAccountId: null },
        { type: "TRANSFER", amount: 50, accountId: "a", toAccountId: "b" }, { type: "EXPENSE", amount: 5, accountId: "b", toAccountId: null },
    ];
    expect([...netos(lista)]).toEqual([["a", 20], ["b", 45]]); expect([...netos(lista, -1)]).toEqual([["a", -20], ["b", -45]]);
    // Una transferencia sin destino no mueve nada, y lo que se compensa no se toca.
    expect([...netos([{ type: "TRANSFER", amount: 9, accountId: "a", toAccountId: null }])]).toEqual([]);
    expect([...netos([{ type: "INCOME", amount: 9, accountId: "a", toAccountId: null }, { type: "EXPENSE", amount: 9, accountId: "a", toAccountId: null }])]).toEqual([]);
});

test("un monto convertido queda con los decimales de la moneda que lo recibe", () => {
    expect(convertir(12.5, 941.237, "CLP")).toBe(11765); expect(convertir(10_000, 1 / 941.237, "USD")).toBe(10.62); expect(convertir(1, 0.0001, "CLP")).toBe(0);
});
