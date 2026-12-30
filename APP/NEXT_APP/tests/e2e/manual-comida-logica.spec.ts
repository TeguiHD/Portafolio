import { expect, test } from "@playwright/test";
import { COMIDAS, cuenta, enDias, TRAEN } from "@/modules/manual/comida/cuenta";

test("cinco kilos de arroz para cuatro personas: dos días, y falta casi todo menos energía", () => {
    const c = cuenta([["Arroz", 5]], 4);
    expect(c.calorias).toBe(18250); // 365 calorías por 100 gramos, según el USDA
    expect(enDias(c.dias)).toBe("2\u00a0días");
    expect(c.faltan).toEqual([7, 3, 5, 6, 4, 1].filter((k) => c.faltan.includes(k)));
    expect(c.faltan[0]).toBe(7);
});
test("arroz, porotos, aceite y pimentón: ya no faltan proteína, grasa ni vitamina C", () => {
    const c = cuenta([["Arroz", 5], ["Porotos", 3], ["Aceite de maravilla", 1], ["Pimentón rojo", 1]], 4);
    for (const k of [1, 3, 7]) expect(c.faltan, String(k)).not.toContain(k);
    expect(c.dias).toBeGreaterThan(4);
});
test("los litros y los huevos se cuentan por su peso", () => {
    expect(cuenta([["Aceite de maravilla", 1]], 1).calorias).toBeCloseTo(8132.8, 1); // 920 gramos
    expect(cuenta([["Huevos", 12]], 1).calorias).toBeCloseTo(858, 0); // 600 gramos
});
test("sin comida, con una que no existe o con una cantidad mala no se inventa un día", () => {
    for (const l of [[], [["Arroz", 0]], [["Arroz", -3]], [["Unicornio", 5]]] as const) expect(cuenta(l as never, 3)).toEqual({ calorias: 0, dias: 0, faltan: [] });
    expect(enDias(0.6)).toBe("menos de un día"); expect(enDias(1.9)).toBe("un día");
});
test("lo que no se sabe no se cuenta como que falta", () => {
    expect(COMIDAS.find((c) => c.nombre === "Quínoa")!.v[7]).toBeNull();
    expect(cuenta([["Quínoa", 5]], 2).faltan).not.toContain(7);
});
test("la tabla: nombres distintos, energía siempre, y nada fuera de lo posible por 100 gramos", () => {
    expect(new Set(COMIDAS.map((c) => c.nombre)).size).toBe(COMIDAS.length);
    for (const c of COMIDAS) {
        expect(c.v, c.nombre).toHaveLength(8); expect(c.v[0], c.nombre).toBeGreaterThan(10); expect(c.v[0], c.nombre).toBeLessThanOrEqual(902);
        expect(c.v[1]! + c.v[2]! + c.v[3]!, c.nombre).toBeLessThanOrEqual(101); expect(c.mesa || c.despensa, c.nombre).toBe(true);
        // La energía calza con lo que la da: cuatro por gramo de proteína y carbohidrato, nueve por gramo de grasa. La fibra da menos.
        const suma = c.v[1]! * 4 + c.v[2]! * 4 + c.v[3]! * 9; expect(Math.abs(suma - c.v[0]!), c.nombre).toBeLessThan(Math.max(30, c.v[0]! * 0.25));
    }
});
test("lo que se sugiere conseguir se puede anotar y trae lo que falta", () => {
    for (const [k, l] of Object.entries(TRAEN)) { expect(l, k).toHaveLength(4); for (const n of l) expect(COMIDAS.some((c) => c.despensa && c.nombre.startsWith(n)), n).toBe(true); }
    expect(TRAEN[7]).toContain("Pimentón rojo"); expect(TRAEN[3]![0]).toBe("Aceite de maravilla");
});
