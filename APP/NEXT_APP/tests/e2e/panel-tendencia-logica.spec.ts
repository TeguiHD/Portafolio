import { expect, test } from "@playwright/test";
import { clavesDeTendencia, inicioDeClave, rangoValido, rotuloCorto, rotuloLargo } from "../../src/lib/tendencia-seguridad";
import { conRotulo } from "../../src/modules/admin/components/Curva";

// 04:57 UTC del 24 de diciembre: en Chile son las 01:57 del mismo día. Y 01:30 UTC todavía es el 23.
const madrugada = new Date("2026-12-24T04:57:00Z"), nocheAnterior = new Date("2026-12-24T01:30:00Z");

test("los días de la tendencia son los de Chile, no los del servidor", () => {
    expect(clavesDeTendencia("7d", madrugada)).toEqual(["2026-12-18", "2026-12-19", "2026-12-20", "2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24"]);
    expect(clavesDeTendencia("7d", nocheAnterior).at(-1)).toBe("2026-12-23");
    expect(clavesDeTendencia("30d", madrugada)).toHaveLength(30);
    expect(clavesDeTendencia("30d", madrugada)[0]).toBe("2026-11-25");
});

test("las 24 horas terminan en la hora actual de Chile", () => {
    const h = clavesDeTendencia("24h", madrugada);
    expect(h).toHaveLength(24);
    expect(h[0]).toBe("2026-12-23T02");
    expect(h.at(-1)).toBe("2026-12-24T01");
});

test("el día en que se atrasa el reloj no repite una hora", () => {
    const h = clavesDeTendencia("24h", new Date("2027-04-04T12:00:00Z"));
    expect(new Set(h).size).toBe(h.length);
});

test("un año son doce meses, también en enero", () => {
    expect(clavesDeTendencia("365d", madrugada)).toEqual(["2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"]);
    expect(clavesDeTendencia("365d", new Date("2027-01-15T12:00:00Z"))[0]).toBe("2026-02");
});

test("cada tramo dice bien su nombre y dónde empieza", () => {
    expect(rotuloCorto("2026-12-24T14", "24h")).toBe("14 h");
    expect(rotuloCorto("2026-12-24", "7d")).toMatch(/^jue/);
    expect(rotuloCorto("2026-12-04", "30d")).toBe("4/12");
    expect(rotuloLargo("2026-12-24T09", "24h")).toMatch(/^jue\.? 24 dic\.?, 9 h$/);
    expect(rotuloLargo("2026-12", "365d")).toBe("diciembre de 2026");
    expect([inicioDeClave("2026-12-24T14"), inicioDeClave("2026-12-24"), inicioDeClave("2026-12")]).toEqual(["2026-12-24 14:00", "2026-12-24 00:00", "2026-12-01 00:00"]);
    expect([rangoValido("30d"), rangoValido("ayer"), rangoValido(null)]).toEqual(["30d", "24h", "24h"]);
});

test("bajo el eje van a lo más siete rótulos y el último siempre", () => {
    for (const n of [1, 2, 7, 12, 23, 24, 30, 90]) {
        const con = Array.from({ length: n }, (_, i) => conRotulo(i, n));
        expect(con.filter(Boolean).length, `${n} puntos`).toBeLessThanOrEqual(7);
        expect(con.at(-1), `${n} puntos`).toBe(true);
    }
});
