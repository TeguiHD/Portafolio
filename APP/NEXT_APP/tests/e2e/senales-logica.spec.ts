import { expect, test } from "@playwright/test";
import { combinaciones, mejorRepeticion } from "../../src/modules/investigacion/senales/pin";
import { comparar, medir, type Trazo } from "../../src/modules/investigacion/senales/trazo";

/** Las dos pruebas del espacio reservado, sin navegador. */
test.describe("las marcas que deja un PIN", () => {
    /** Contando a mano todos los PIN que tocan exactamente esas teclas. */
    const aMano = (largo: number, teclas: number) => {
        let n = 0;
        for (let i = 0; i < teclas ** largo; i++) { const s = new Set<number>(); for (let k = 0, x = i; k < largo; k++, x = Math.floor(x / teclas)) s.add(x % teclas); if (s.size === teclas) n++; }
        return n;
    };
    test("cuántos PIN calzan con las teclas marcadas", () => {
        for (const largo of [4, 5, 6]) for (let t = 1; t <= largo; t++) expect(combinaciones(largo, t), `${largo} cifras, ${t} teclas`).toBe(aMano(largo, t));
        expect([combinaciones(4, 4), combinaciones(4, 3), combinaciones(4, 2), combinaciones(4, 1)]).toEqual([24, 36, 14, 1]);
        expect(combinaciones(4, 5)).toBe(0);
        expect(combinaciones(4, 0)).toBe(0);
    });
    test("repetir una cifra deja más dudas que no repetir ninguna", () => {
        expect(mejorRepeticion(4)).toBe(3);
        expect(mejorRepeticion(6)).toBe(5);
    });
});

test.describe("la escritura", () => {
    /** Una letra «l» en 400 ms y, tras 100 ms en el aire, un punto. */
    const letra = (escala = 1, ritmo = 1, dx = 0): Trazo[] => [
        Array.from({ length: 41 }, (_, i) => ({ x: dx + 10 * escala * Math.sin(i / 8), y: 2 * i * escala, t: 10 * i * ritmo, p: 0.5 })),
        [{ x: dx + 30 * escala, y: 80 * escala, t: 500 * ritmo, p: 0.7 }, { x: dx + 30 * escala, y: 80 * escala, t: 520 * ritmo, p: 0.7 }],
    ];
    test("mide duración, pausas, trazos y presión", () => {
        expect(medir(letra())).toMatchObject({ trazos: 2, duracion: 520, enElAire: 100 });
        expect(medir(letra()).presion).toBeCloseTo(0.509, 2);
        expect(medir([])).toEqual({ trazos: 0, duracion: 0, enElAire: 0, largo: 0, presion: null });
        expect(medir([[{ x: 0, y: 0, t: 0, p: null }, { x: 3, y: 4, t: 10, p: null }]])).toMatchObject({ largo: 5, presion: null });
    });
    test("la forma no depende del tamaño ni del lugar; el ritmo no depende del tamaño", () => {
        const igual = comparar(letra(), letra(2.5, 1, 300));
        expect(igual.forma).toBeLessThan(0.001);
        expect(igual.ritmo).toBeCloseTo(0, 6);
        const lento = comparar(letra(), letra(1, 1.5));
        expect(lento.forma).toBeLessThan(0.001);
        expect(lento.ritmo).toBeCloseTo(0.5, 6);
    });
    test("otra forma se nota", () => {
        const linea: Trazo[] = [Array.from({ length: 41 }, (_, i) => ({ x: 4 * i, y: 0.01 * i, t: 10 * i, p: 0.5 }))];
        expect(comparar(letra(), linea).forma).toBeGreaterThan(0.2);
    });
});
