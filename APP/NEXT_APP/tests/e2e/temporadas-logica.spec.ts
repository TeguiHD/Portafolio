import { expect, test } from "@playwright/test";
import { pascua, temporada } from "../../src/modules/temporadas/calendario";

/** El calendario de temporadas: la fecha que manda es la de Chile, no la del reloj del visitante. */

const en = (iso: string) => temporada(Date.parse(iso));

test.describe("calendario de temporadas", () => {
    test("la Pascua de cada año (algoritmo gregoriano)", () => {
        expect(pascua(2026)).toEqual([4, 5]);
        expect(pascua(2027)).toEqual([3, 28]);
        expect(pascua(2028)).toEqual([4, 16]);
    });

    test("Navidad empieza y termina con la hora de Chile", () => {
        expect(en("2026-12-01T03:00:00Z")).toBe("navidad"); // 1 dic 00:00 en Chile (UTC−3 en verano)
        expect(en("2026-12-01T02:59:00Z")).toBeNull(); // 30 nov 23:59 en Chile
        expect(en("2026-12-27T02:30:00Z")).toBe("navidad"); // 26 dic 23:30 en Chile, ya 27 en UTC
    });

    test("Año Nuevo cruza el cambio de año", () => {
        expect(en("2026-12-27T12:00:00-03:00")).toBe("anio-nuevo");
        expect(en("2027-01-02T12:00:00-03:00")).toBe("anio-nuevo");
        expect(en("2027-01-03T12:00:00-03:00")).toBeNull();
    });

    test("Pascua va de Jueves Santo a Lunes de Pascua", () => {
        expect(en("2027-03-24T12:00:00-03:00")).toBeNull();
        expect(en("2027-03-25T12:00:00-03:00")).toBe("pascua");
        expect(en("2027-03-29T12:00:00-03:00")).toBe("pascua");
        expect(en("2027-03-30T12:00:00-03:00")).toBeNull();
    });

    test("las demás fechas", () => {
        expect(en("2027-02-14T12:00:00-03:00")).toBe("san-valentin");
        expect(en("2027-02-16T12:00:00-03:00")).toBeNull();
        expect(en("2027-09-10T12:00:00-03:00")).toBe("fiestas-patrias");
        expect(en("2027-09-22T12:00:00-03:00")).toBeNull();
        expect(en("2027-10-24T12:00:00-03:00")).toBe("halloween");
        expect(en("2027-11-01T23:00:00-03:00")).toBe("halloween");
        expect(en("2027-11-02T12:00:00-03:00")).toBeNull();
    });
});
