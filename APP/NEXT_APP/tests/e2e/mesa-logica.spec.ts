import { expect, test } from "@playwright/test";
import { repartoPorcentajes } from "../../src/lib/tools/reparto";

/** La barra de reparto de la mesa (sueldo, honorarios, IVA): cuánto de un monto va a cada parte, dicho en palabras. */
test.describe("mesa: reparto de un monto", () => {
    test("porcentajes enteros, y la parte diminuta dice «menos de 1 %»", () => {
        const r = repartoPorcentajes([{ clave: "liquido", valor: 971520 }, { clave: "afp", valor: 137280 }, { clave: "salud", valor: 84000 }, { clave: "cesantia", valor: 7200 }], 1200000);
        expect(r.map((x) => x.texto)).toEqual(["81 %", "11 %", "7 %", "menos de 1 %"]);
        expect(r[0]!.porcentaje).toBeCloseTo(80.96, 2);
    });
    test("total cero o negativo: nada que repartir; parte cero: «0 %»; monto enorme sin desbordes", () => {
        expect(repartoPorcentajes([{ clave: "a", valor: 1 }], 0)).toEqual([]);
        expect(repartoPorcentajes([{ clave: "a", valor: 0 }, { clave: "b", valor: 10 }], 10)[0]!.texto).toBe("0 %");
        const g = repartoPorcentajes([{ clave: "a", valor: 999_999_999 }], 999_999_999);
        expect(g[0]!.porcentaje).toBe(100);
    });
});
