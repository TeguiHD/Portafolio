import { expect, test } from "@playwright/test";
import { confianza, HZ, leer, previa, SALTO, UMBRAL, VENTANA, ventanas, type DatosAves } from "../../src/modules/ia/trino/trino";

/** Lo que «Trino» hace con el audio antes y después del modelo, sin navegador. */
const DATOS: DatosAves = {
    regiones: ["Norte", "Sur"],
    especies: [
        { n: "Zonotrichia capensis", c: "Chincol", t: 9000, r: [1000, 8000] },
        { n: "Glaucidium nana", c: "Chuncho", t: 900, r: [0, 900] },
        { n: "Rhinella spinulosa", c: "Sapo espinoso", t: 100, r: [100, 0], a: 1 },
    ],
    sonidos: ["voz de personas", "perro"],
};
const logits = (aves: number[], sonidos: number[] = [0, 0]) => Float32Array.from([...aves, ...sonidos]);

test.describe("trino", () => {
    test("corta ventanas de 5 segundos cada 2,5, cada una con el mismo volumen máximo, y salta las que no suenan", () => {
        const a = new Float32Array(HZ * 12);
        for (let i = 0; i < a.length; i++) a[i] = i < HZ * 6 ? 0.5 * Math.sin(i / 7) : 0;
        const v = ventanas(a);
        expect(v.map((x) => x.desde)).toEqual([0, 2.5, 5]);
        for (const x of v) { expect(x.datos.length).toBe(VENTANA); expect(x.datos.reduce((m, y) => Math.max(m, Math.abs(y)), 0)).toBeCloseTo(0.25, 3); }
        expect(SALTO).toBe(VENTANA / 2);
    });

    test("un audio corto se completa con silencio hasta los 5 segundos", () => {
        const a = Float32Array.from({ length: HZ }, (_, i) => Math.sin(i / 5));
        const v = ventanas(a);
        expect(v).toHaveLength(1);
        expect(v[0].datos.length).toBe(VENTANA);
        expect(v[0].datos[HZ * 2]).toBe(0);
    });

    test("sin nada que suene no hay ventanas", () => {
        expect(ventanas(new Float32Array(HZ * 8))).toHaveLength(0);
    });

    test("lo más registrado en la región pesa a su favor: con el mismo puntaje gana el chincol en el sur", () => {
        const sur = previa(DATOS, 1), norte = previa(DATOS, 0);
        expect(sur[0]).toBeGreaterThan(sur[1]);
        expect(norte[2]).toBeGreaterThan(norte[1]);
        const r = leer([logits([9, 9, 0])], DATOS, 1);
        expect(r.especies[0].nombre).toBe("Chincol");
    });

    test("un canto claro se impone aunque la especie sea menos común", () => {
        const r = leer([logits([7, 12, 0])], DATOS, null);
        expect(r.claro).toBe(true);
        expect(r.especies[0].nombre).toBe("Chuncho");
        expect(r.especies[0].p).toBeGreaterThan(0.85);
        expect(r.especies.reduce((s, e) => s + e.p, 0)).toBeLessThanOrEqual(1.0001);
    });

    test("toma lo más alto de cada especie entre todas las ventanas y arma la línea de tiempo", () => {
        const r = leer([logits([10, 2, 0]), logits([3, 11, 0]), logits([2, 11.5, 0])], DATOS, null);
        expect(r.especies.slice(0, 2).map((e) => e.nombre).sort()).toEqual(["Chincol", "Chuncho"]);
        expect(r.momentos).toEqual([{ desde: 0, hasta: 5, nombre: "Chincol" }, { desde: 2.5, hasta: 10, nombre: "Chuncho" }]);
    });

    test("si ninguna ave pasa el umbral, avisa que no se oye claro y dice qué sonido se oye", () => {
        const r = leer([logits([UMBRAL - 1, 4, 2], [8, 1])], DATOS, null);
        expect(r.claro).toBe(false);
        expect(r.sonido).toBe("voz de personas");
        expect(r.momentos).toEqual([]);
    });

    test("las palabras de confianza siguen lo medido: 85 % o más, 60 % o más y el resto", () => {
        expect(confianza(0.9)).toBe("Casi seguro");
        expect(confianza(0.7)).toBe("Probable");
        expect(confianza(0.3)).toBe("Puede ser");
    });

    test("marca a los anfibios", () => {
        const r = leer([logits([0, 0, 12])], DATOS, null);
        expect(r.especies[0]).toMatchObject({ nombre: "Sapo espinoso", anfibio: true, cientifico: "Rhinella spinulosa" });
    });
});
