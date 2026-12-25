import { expect, test } from "@playwright/test";
import { alAzar, armar, castigoDe, contar, cruce, OPCIONES, puntaje, REGLAS, umbralDe } from "../../src/modules/investigacion/adivinar/reglas";
import { SIMPLEQA } from "../../src/modules/investigacion/lecturas";

/** /investigacion/adivinar: cuánto resta una respuesta mala y qué hace eso con un ranking. */
test.describe("adivinar", () => {
    test("la regla de la PSU es la de OpenAI con un umbral de 20 %", () => {
        expect(castigoDe(0.2)).toBeCloseTo(0.25, 12);
        expect(castigoDe(0.75)).toBeCloseTo(3, 12);
        expect(castigoDe(0.5)).toBeCloseTo(1, 12);
        expect(umbralDe(0.25)).toBeCloseTo(0.2, 12);
        expect(REGLAS.map((r) => r.castigo)).toEqual([0, 0.25, 3]);
    });

    test("adivinar a ciegas entre cinco: conviene sin descuento, da lo mismo con la PSU y resta con la exigente", () => {
        expect(alAzar(4, 0)).toBeCloseTo(0.8, 12);
        expect(alAzar(4, 0.25)).toBeCloseTo(0, 12);
        expect(alAzar(4, 3)).toBeLessThan(0);
        // Si descartas una de las cinco, con la PSU adivinar ya conviene.
        expect(alAzar(1, 0.25, OPCIONES - 1)).toBeCloseTo(1 / 16, 12);
    });

    test("SimpleQA: sin descuento gana o4-mini; con el de la PSU gana el que calla; el empate está en 2/49", () => {
        const [calla, adivina] = SIMPLEQA;
        expect(calla!.modelo).toBe("gpt-5-thinking-mini");
        expect(puntaje(adivina!.bien, adivina!.mal, 0)).toBeGreaterThan(puntaje(calla!.bien, calla!.mal, 0));
        expect(puntaje(adivina!.bien, adivina!.mal, 0.25)).toBeCloseTo(5.25, 12);
        expect(puntaje(calla!.bien, calla!.mal, 0.25)).toBeCloseTo(15.5, 12);
        expect(cruce(adivina!, calla!)).toBeCloseTo(2 / 49, 12);
    });

    test("cada pregunta trae cinco comunas distintas y la correcta es de verdad la mayor", () => {
        const p = armar(7);
        expect(p).toHaveLength(10);
        expect(armar(7)).toEqual(p);
        const nombres = new Set<string>();
        for (const q of p) {
            expect(q.opciones).toHaveLength(OPCIONES);
            for (const c of q.opciones) { expect(nombres.has(c.nombre)).toBe(false); nombres.add(c.nombre); }
            const v = q.opciones.map((c) => (q.tema === "sur" ? -c.latitud : c[q.tema]));
            expect(v[q.es]).toBe(Math.max(...v));
            expect(v.filter((x) => x === v[q.es])).toHaveLength(1);
        }
    });

    test("cuenta buenas, malas y pasadas, y el puntaje de cada regla", () => {
        const c = contar([0, 1, null, 2, null], [0, 0, 0, 2, 4]);
        expect(c).toEqual({ bien: 2, mal: 1, pasa: 2 });
        expect(REGLAS.map((r) => puntaje(c.bien, c.mal, r.castigo))).toEqual([2, 1.75, -1]);
    });
});
