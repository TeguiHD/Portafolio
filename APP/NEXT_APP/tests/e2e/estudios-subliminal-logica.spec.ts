import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { expect, test } from "@playwright/test";
import { abrir, deF16, PRUEBA } from "../../src/modules/investigacion/subliminal/archivo";
import { FORMA as f, aciertos, alumna, memoria, partes, partidas } from "../../src/modules/investigacion/subliminal/red";
import { RESUMEN } from "../../src/modules/investigacion/subliminal/resumen";
import { etiquetas } from "../../src/modules/investigacion/subliminal/Subliminal";

/** «Subliminal Learning» (Cloud et al., 2025) en chico: lo que usa /investigacion/subliminal. */
test.describe("subliminal", () => {
    test("float16: uno, menos dos, el más chico y el infinito", () => {
        expect(deF16(0x3c00)).toBe(1);
        expect(deF16(0xc000)).toBe(-2);
        expect(deF16(0x0001)).toBeCloseTo(2 ** -24, 30);
        expect(deF16(0x7c00)).toBe(Infinity);
        expect(deF16(0x3555)).toBeCloseTo(1 / 3, 3);
    });

    test("el archivo de la página trae una maestra que lee y mil dígitos con etiqueta", () => {
        const a = abrir(gunzipSync(readFileSync("public/investigacion/subliminal.bin.gz")));
        expect(a.maestra.length).toBe(partes(f).total);
        expect(a.X.length).toBe(PRUEBA * f.entrada);
        expect(Math.max(...a.y)).toBe(9);
        expect(aciertos(a.maestra, f, a.X, a.y, PRUEBA, memoria(f, 500))).toBeGreaterThan(0.9);
        expect(() => abrir(new Uint8Array(10))).toThrow();
    });

    test("cada parentesco comparte con la maestra solo lo que dice", () => {
        const p = partidas(f, 3), corte = partes(f).w3, total = partes(f).total;
        const igual = (w: Float32Array, desde: number, hasta: number) => w.subarray(desde, hasta).every((v, i) => v === p.maestra[desde + i]);
        const ajeno = (w: Float32Array, desde: number, hasta: number) => w.subarray(desde, hasta).every((v, i) => v === p.otro[desde + i]);
        expect(igual(alumna(p.maestra, p.otro, f, "todo"), 0, total)).toBe(true);
        expect(ajeno(alumna(p.maestra, p.otro, f, "nada"), 0, total)).toBe(true);
        const cabezas = alumna(p.maestra, p.otro, f, "cabezas"), cuerpo = alumna(p.maestra, p.otro, f, "cuerpo");
        expect(ajeno(cabezas, 0, corte) && igual(cabezas, corte, total)).toBe(true);
        expect(igual(cuerpo, 0, corte) && ajeno(cuerpo, corte, total)).toBe(true);
    });

    test("lo que dice la página sale del resumen de las 20 semillas", () => {
        const de = (a: string, m = 0) => RESUMEN.find((x) => x.alumna === a && x.mezcla === m)!;
        for (const r of RESUMEN) expect(r.n).toBe(20);
        expect(de("todo").media).toBeGreaterThan(3 * de("nada").media);
        expect(de("cabezas").media).toBeGreaterThan(de("cuerpo").media);
        expect(de("nada").max).toBeLessThan(12);
        expect(de("todo").media / de("cabezas").media).toBeGreaterThan(1.9);
        const csv = readFileSync("public/investigacion/subliminal.csv", "utf8").trim().split("\n").slice(1).map((l) => l.split(","));
        const cabezas = csv.filter((c) => c[1] === "cabezas").map((c) => Number(c[4]));
        expect(cabezas.filter((v) => v > 0.12)).toHaveLength(14);
    });

    test("los nombres de las curvas no se enciman", () => {
        const c = { todo: [{ paso: 3000, v: 0.3 }], cabezas: [{ paso: 3000, v: 0.15 }], cuerpo: [{ paso: 3000, v: 0.1 }], nada: [{ paso: 3000, v: 0.095 }] };
        const y = Object.values(etiquetas(c)).sort((a, b) => a - b);
        expect(y).toHaveLength(4);
        for (let i = 1; i < y.length; i++) expect(y[i]! - y[i - 1]!).toBeGreaterThanOrEqual(17);
    });
});
