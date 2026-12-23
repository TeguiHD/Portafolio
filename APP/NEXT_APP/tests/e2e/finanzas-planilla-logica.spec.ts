import { expect, test } from "@playwright/test";
import { escribirCsv, leerCsv } from "../../src/lib/csv";
import { leerFechaPlanilla, leerMontoPlanilla, sinRepetidas, transaccionesDeCsv } from "../../src/modules/finance/planilla";

test("un monto escrito a la chilena no pierde sus miles", () => {
    for (const [t, n] of [["15.990", 15990], ["$ 15.990", 15990], ["1.250.000", 1250000], ["1.234,50", 1234.5], ["1,234.50", 1234.5], ["1234.50", 1234.5], ["12,5", 12.5], ["-15.990", -15990], ["(15.990)", -15990], ["15.990-", -15990], ["−500", -500], ["CLP 990", 990], ["0", 0], ["15990", 15990]] as const) expect(leerMontoPlanilla(t), t).toBe(n);
    for (const t of ["", "abc", "=1+1", "--5", "$"]) expect(leerMontoPlanilla(t), t).toBeNull();
});

test("la fecha se lee con el día primero", () => {
    for (const [t, f] of [["05/12/2026", "2026-12-05"], ["23-12-2026", "2026-12-23"], ["1.2.26", "2026-02-01"], ["2026-12-05", "2026-12-05"], ["2026-12-05T10:00:00Z", "2026-12-05"]] as const) expect(leerFechaPlanilla(t), t).toBe(f);
    for (const t of ["31/02/2026", "12/23/2026", "hoy", "", "0000-01-01"]) expect(leerFechaPlanilla(t), t).toBeNull();
});

test("lo que se exporta vuelve igual, con comillas, saltos de línea y tildes; una fórmula no se ejecuta en la planilla", () => {
    const filas = [["Fecha", "Descripción"], ["2026-12-23", 'Pan "amasado"; y queso'], ["2026-12-24", "Dos\nlíneas"], ["2026-12-25", '=HYPERLINK("http://malo")'], ["2026-12-26", "+56 9"], ["2026-12-27", "-990"], ["2026-12-28", ""]];
    const csv = escribirCsv(filas); expect(csv.startsWith("\uFEFF")).toBe(true); expect(csv).not.toMatch(/(^|;|")=HYPER/m);
    expect(leerCsv(csv)).toEqual(filas);
    expect(leerCsv("a,b\n1,\"x,y\"\n\n2,z")).toEqual([["a", "b"], ["1", "x,y"], ["2", "z"]]); expect(leerCsv("")).toEqual([]);
});

test("un CSV de banco se entiende por el nombre de sus columnas", () => {
    expect(transaccionesDeCsv("Fecha;Glosa;Monto\r\n23/12/2026;Supermercado;-15.990\r\n24/12/2026;Sueldo;1.250.000\r\n;sin fecha;1\r\n")).toEqual([
        { date: "23/12/2026", description: "Supermercado", amount: "-15.990", type: "EXPENSE", currency: "CLP" }, { date: "24/12/2026", description: "Sueldo", amount: "1.250.000", type: "INCOME", currency: "CLP" }]);
    expect(transaccionesDeCsv("Fecha,Tipo,Monto\n1/2/2026,Cargo,500\n1/2/2026,Abono,500\n1/2/2026,Otro,-5\n1/2/2026,Transferencia,5").map((t) => t.type)).toEqual(["EXPENSE", "INCOME", "EXPENSE", "INCOME"]);
    expect(transaccionesDeCsv("")).toEqual([]);
});

test("importar dos veces la misma cartola no duplica, y dos compras iguales del mismo día siguen siendo dos", () => {
    const cartola = ["café", "café", "pan"], yo = (x: string) => x;
    expect(sinRepetidas([], cartola, yo)).toEqual(cartola); expect(sinRepetidas(cartola, cartola, yo)).toEqual([]); expect(sinRepetidas(["café"], cartola, yo)).toEqual(["café", "pan"]);
});

test("una transferencia trae la cuenta de destino; sin ella es plata que entró o salió, y lo dice el signo", () => {
    const [entre, salio, entro] = transaccionesDeCsv("Fecha;Tipo;Monto;Cuenta;Cuenta destino\n1/2/2026;Transferencia;500;Vista;Ahorro\n1/2/2026;Transferencia;-700;Vista;\n1/2/2026;Transferencia;900;Vista;");
    expect([entre!.type, entre!.toAccount]).toEqual(["TRANSFER", "Ahorro"]); expect(salio!.type).toBe("EXPENSE"); expect(entro!.type).toBe("INCOME");
});
