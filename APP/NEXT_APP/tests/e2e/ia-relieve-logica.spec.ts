import { expect, test } from "@playwright/test";
import { estirar, medidaVista, movimientoAuto, prepararProfundidad } from "../../src/modules/ia/relieve/profundidad";

/** Relieve: la parte sin modelo (tamaños, el mapa de profundidad preparado para la vista y el vaivén). */
test.describe("relieve: profundidad", () => {
    test("la vista conserva la proporción con el lado mayor en 1280 como mucho", () => {
        expect(medidaVista(6000, 4000)).toEqual({ ancho: 1280, alto: 853 });
        expect(medidaVista(3000, 4000)).toEqual({ ancho: 960, alto: 1280 });
        expect(medidaVista(800, 600)).toEqual({ ancho: 800, alto: 600 });
        expect(medidaVista(6000, 4000, 640)).toEqual({ ancho: 640, alto: 427 });
        // Una franja extrema no queda en cero píxeles.
        expect(medidaVista(4000, 1)).toEqual({ ancho: 1280, alto: 1 });
        expect(medidaVista(1, 4000)).toEqual({ ancho: 1, alto: 1280 });
    });

    test("prepararProfundidad ensancha lo cercano y suaviza el borde", () => {
        // Un cuadrado cercano (255) de 10 × 10 sobre fondo lejano (0), en 40 × 40.
        const w = 40, h = 40, d = new Uint8Array(w * h);
        for (let y = 15; y < 25; y++) for (let x = 15; x < 25; x++) d[y * w + x] = 255;
        const p = prepararProfundidad(d, w, h, 2);
        expect(p).toHaveLength(w * h);
        expect(p[20 * w + 20]).toBe(255);
        // Justo afuera del borde original ya es cercano (se ensanchó)…
        expect(p[20 * w + 13]).toBeGreaterThan(200);
        // …lejos sigue lejano, y entre ambos hay una rampa, no un escalón.
        expect(p[20 * w + 5]).toBe(0);
        const fila = Array.from({ length: 12 }, (_, k) => p[20 * w + 5 + k]);
        expect(fila.some((v) => v > 0 && v < 255)).toBe(true);
        for (let k = 1; k < fila.length; k++) expect(fila[k]).toBeGreaterThanOrEqual(fila[k - 1]);
        // No modifica la entrada.
        expect(d[20 * w + 13]).toBe(0);
    });

    test("estirar lleva del percentil 1 al 99 a todo el rango, sin que un punto suelto lo arruine", () => {
        // 1000 valores entre 60 y 160, más un punto suelto en 255 y otro en 0.
        const d = new Uint8Array(1002);
        for (let i = 0; i < 1000; i++) d[i] = 60 + Math.round((i / 999) * 100);
        d[1000] = 255;
        d[1001] = 0;
        const e = estirar(d);
        expect(e).toHaveLength(d.length);
        expect(e[0]).toBeLessThanOrEqual(3);
        expect(e[999]).toBeGreaterThanOrEqual(252);
        expect(e[500]).toBeGreaterThan(115);
        expect(e[500]).toBeLessThan(140);
        expect(e[1000]).toBe(255);
        expect(e[1001]).toBe(0);
        // Un mapa plano queda igual.
        expect(Array.from(estirar(new Uint8Array([90, 90, 90])))).toEqual([90, 90, 90]);
    });

    test("el vaivén automático es suave y no pasa de ±1", () => {
        let antes = movimientoAuto(0);
        for (let t = 0.05; t < 30; t += 0.05) {
            const m = movimientoAuto(t);
            expect(Math.abs(m[0])).toBeLessThanOrEqual(1);
            expect(Math.abs(m[1])).toBeLessThanOrEqual(1);
            expect(Math.hypot(m[0] - antes[0], m[1] - antes[1])).toBeLessThan(0.1);
            antes = m;
        }
    });
});
