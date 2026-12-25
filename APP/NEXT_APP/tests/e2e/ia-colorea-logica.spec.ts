import { expect, test } from "@playwright/test";
import { aLab, aRgb, componer, entradas, medidaModelo, type Trazo } from "../../src/modules/ia/colorea/color";

/** Las cuentas de «Colorea» alrededor del modelo, sin navegador. */
test.describe("colorea", () => {
    test("de sRGB a Lab y de vuelta queda igual, con los valores de referencia", () => {
        expect(aLab(255, 255, 255)[0]).toBeCloseTo(100, 1);
        expect(aLab(0, 0, 0)[0]).toBeCloseTo(0, 1);
        const rojo = aLab(255, 0, 0);
        expect(rojo[0]).toBeCloseTo(53.24, 0); expect(rojo[1]).toBeCloseTo(80.09, 0); expect(rojo[2]).toBeCloseTo(67.2, 0);
        for (const c of [[12, 200, 90], [250, 240, 10], [30, 30, 140], [128, 128, 128]] as const) {
            const [L, a, b] = aLab(c[0], c[1], c[2]), v = aRgb(L, a, b); for (let k = 0; k < 3; k++) expect(Math.abs(v[k] - c[k]), String(c)).toBeLessThanOrEqual(1);
        }
    });

    test("el modelo trabaja con el lado corto en 192 y ambos lados múltiplos de 8, sin pasar de 768", () => {
        expect(medidaModelo(1600, 1200)).toEqual({ w: 256, h: 192 });
        expect(medidaModelo(600, 900)).toEqual({ w: 192, h: 288 });
        expect(medidaModelo(8000, 1000).w).toBe(768);
        const m = medidaModelo(333, 777); expect(m.w % 8).toBe(0); expect(m.h % 8).toBe(0);
    });

    test("un trazo marca la máscara y el color de la pista donde pasó, con su grosor; fuera queda en cero", () => {
        const gris = new Uint8ClampedArray(64 * 48).fill(128), trazos: Trazo[] = [{ color: [200, 30, 40], puntos: [[0.25, 0.5], [0.75, 0.5]] }];
        const e = entradas(gris, 64, 48, trazos);
        const i = (x: number, y: number) => y * 64 + x;
        expect(e.mask[i(32, 24)]).toBe(1); expect(e.mask[i(16, 24)]).toBe(1); expect(e.mask[i(32, 5)]).toBe(0);
        const [, a, b] = aLab(200, 30, 40);
        expect(e.ab[i(32, 24)]).toBeCloseTo(a, 3); expect(e.ab[64 * 48 + i(32, 24)]).toBeCloseTo(b, 3);
        expect(e.l[i(3, 3)]).toBeCloseTo(aLab(128, 128, 128)[0], 3);
    });

    test("componer conserva la luz de la foto original y toma el color del modelo", () => {
        const W = 4, H = 2, orig = new Uint8ClampedArray(W * H * 4);
        for (let k = 0; k < W * H; k++) orig.set([90, 90, 90, 255], k * 4);
        const ab = new Float32Array(2 * 2 * 1); ab.fill(40, 0, 2); ab.fill(-20, 2, 4); // a = 40, b = −20 en todo
        const sale = componer(orig, W, H, ab, 2, 1);
        const lab = aLab(sale[0], sale[1], sale[2]);
        expect(lab[0]).toBeCloseTo(aLab(90, 90, 90)[0], 0); expect(lab[1]).toBeGreaterThan(20); expect(lab[2]).toBeLessThan(-8);
        expect(sale[3]).toBe(255);
    });
});
