import { expect, test } from "@playwright/test";
import datosComuna from "../../src/modules/juegos/comuna/comunas.json" with { type: "json" };
import { COMUNAS } from "../../src/modules/investigacion/calibracion/datos";
import { armar, contar, SEGURIDADES, TANDA, valor, veredicto, type Respuesta } from "../../src/modules/investigacion/calibracion/preguntas";

/** Las preguntas y las cuentas de /investigacion/calibracion. */
const r = (seguro: number, n: number, bien: number): Respuesta[] => Array.from({ length: n }, (_, i) => ({ seguro, bien: i < bien }));

test("los datos son los del juego Comuna", () => {
    expect(COMUNAS.length).toBe(345);
    for (const c of datosComuna.comunas) expect(COMUNAS.find((x) => x.nombre === c.n)).toMatchObject({ habitantes: c.g, km2: c.a, region: c.r });
});

test("cada tanda trae preguntas distintas, con respuesta clara y sin repetir comunas", () => {
    let lados = 0;
    for (let s = 1; s <= 60; s++) {
        const q = armar(s); expect(q).toHaveLength(TANDA); expect(new Set(q.flatMap((p) => [p.a.nombre, p.b.nombre])).size).toBe(TANDA * 2);
        for (const p of q) {
            const [si, no] = p.es === "a" ? [p.a, p.b] : [p.b, p.a]; lados += +(p.es === "a");
            if (p.tema === "sur") expect(si.latitud).toBeLessThan(no.latitud - 0.2); else { const k = p.tema; expect(si[k] / no[k]).toBeGreaterThan(1.3); }
        }
    }
    // La correcta no está siempre en el mismo lado.
    expect(lados / (60 * TANDA)).toBeGreaterThan(0.45); expect(lados / (60 * TANDA)).toBeLessThan(0.55); expect(armar(7)).toEqual(armar(7));
});

test("la cuenta: calibrado, con exceso y con falta de confianza", () => {
    const bien = contar([...r(0.6, 10, 6), ...r(0.8, 10, 8), ...r(1, 10, 10)]); expect(bien.exceso).toBeCloseTo(0, 5); expect(veredicto(bien)).toContain("bastante bien");
    const sobra = contar(r(0.9, 60, 36)); expect(sobra.exceso).toBeCloseTo(0.3, 5); expect(veredicto(sobra)).toBe("Te sobra confianza: 30 puntos");
    const falta = contar(r(0.5, 20, 18)); expect(falta.exceso).toBeCloseTo(-0.4, 5); expect(veredicto(falta)).toContain("Sabes más de lo que crees");
    // Con pocas respuestas, una diferencia chica no se vende como hallazgo.
    expect(veredicto(contar(r(0.8, 20, 14)))).toContain("puede ser azar");
    expect(contar(r(0.5, 8, 4)).brier).toBeCloseTo(0.25, 5); expect(contar(r(1, 5, 5)).brier).toBe(0); expect(contar(r(1, 20, 20)).margen).toBeGreaterThan(0.05);
    expect(bien.tramos.map((t) => t.seguro)).toEqual([...SEGURIDADES]); expect(bien.tramos[1]).toEqual({ seguro: 0.6, n: 10, bien: 6 });
});

test("los valores se leen en chileno", () => {
    const c = COMUNAS.find((x) => x.nombre === "Iquique")!; expect(valor("habitantes", c)).toBe("191.468 habitantes"); expect(valor("sur", c)).toBe("20,9° sur"); expect(valor("km2", c)).toBe("2.288 km²");
});
