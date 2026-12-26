import { expect, test } from "@playwright/test";
import { AJUSTES_BASE, cabe, claveMal, costoMicro, dolares, HOLGURA, MODELOS, NIVELES, peorCaso, PROVEEDORES, tipica } from "../../src/lib/ia-propia/modelos";

test.describe("la IA con las claves del dueño: cuánto cuesta y cuándo se corta", () => {
    test("el costo sale en millonésimas de dólar, con lo que vino de la memoria más barato", () => {
        const m = MODELOS.claude.equilibrado;
        expect(costoMicro(m, { entrada: 1000, cache: 0, salida: 500 })).toBe(1000 * 2 + 500 * 10);
        expect(costoMicro(m, { entrada: 0, cache: 1000, salida: 0 })).toBe(100);
        expect(costoMicro(MODELOS.openai.economico, { entrada: 1, cache: 0, salida: 0 })).toBe(1);
    });

    test("ninguna consulta cuesta más que su peor caso", () => {
        for (const p of PROVEEDORES) for (const n of NIVELES) {
            const m = MODELOS[p][n], texto = "¿Cuánto llevo gastado en bencina este año?".repeat(50);
            // Ni con una ficha cada tres letras y usando todo el espacio.
            expect(peorCaso(m, texto.length, 0, 900)).toBeGreaterThanOrEqual(costoMicro(m, { entrada: texto.length / 3, cache: 0, salida: 900 + HOLGURA }));
        }
    });

    test("el tope se revisa antes de llamar: si el peor caso no cabe, no se llama", () => {
        const a = { ...AJUSTES_BASE, topeDia: 0.5, topeMes: 5 };
        expect(cabe(a, { dia: 0, mes: 0 }, 400_000)).toBeNull();
        expect(cabe(a, { dia: 100_001, mes: 100_001 }, 400_000)).toBe("tope-dia");
        expect(cabe(a, { dia: 0, mes: 4_700_000 }, 400_000)).toBe("tope-mes");
        expect(cabe({ ...a, topeDia: 0 }, { dia: 0, mes: 0 }, 1)).toBe("tope-dia");
    });

    test("en cada proveedor el nivel de arriba cuesta más que el de abajo", () => {
        for (const p of PROVEEDORES) expect(NIVELES.map((n) => tipica(MODELOS[p][n]))).toEqual([...NIVELES.map((n) => tipica(MODELOS[p][n]))].sort((x, y) => x - y));
        expect(new Set(PROVEEDORES.flatMap((p) => NIVELES.map((n) => MODELOS[p][n].id))).size).toBe(6);
    });

    test("los montos chicos se leen", () => {
        expect(dolares(0)).toBe("US$ 0,00");
        expect(dolares(750)).toBe("US$ 0,00075");
        expect(dolares(14_000)).toBe("US$ 0,014");
        expect(dolares(1_234_567)).toBe("US$ 1,23");
    });
});

test("una clave pegada en el lugar del otro servicio se avisa antes de guardarla", () => {
    const larga = "a".repeat(40);
    expect(claveMal("claude", `sk-ant-${larga}`)).toBeNull();
    expect(claveMal("openai", `sk-proj-${larga}`)).toBeNull();
    expect(claveMal("claude", `sk-proj-${larga}`)).toContain("ChatGPT");
    expect(claveMal("openai", `sk-ant-${larga}`)).toContain("Claude");
    for (const mala of ["", "hola", "sk-ant-corta", `sk-ant-${larga} con espacio`, `sk-ant-${larga}\n`]) expect(claveMal("claude", mala), JSON.stringify(mala)).not.toBeNull();
});
