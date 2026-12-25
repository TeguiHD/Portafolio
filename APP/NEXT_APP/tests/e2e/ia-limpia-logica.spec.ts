import { expect, test } from "@playwright/test";
import { aWav, BINS, cuadros, espectro, espectroCediendo, fft, mezclar, reconstruir, reconstruirCediendo, RETRASO, trozos, unir, VENTANA } from "../../src/modules/ia/limpia/limpia";

/** «Limpia» sin modelo: la FFT de 960 puntos, que el espectro vuelva intacto, los trozos para varios hilos, la mezcla y el WAV. */
const azar = (n: number, s = 1) => { let x = s; return Float32Array.from({ length: n }, () => ((x = (x * 16807) % 2147483647) / 2147483647) * 2 - 1); };

test.describe("limpia", () => {
    test("la FFT de 960 puntos da lo mismo que la transformada directa", () => {
        const re = Float64Array.from(azar(VENTANA, 3)), im = Float64Array.from(azar(VENTANA, 7));
        const [r, i] = fft(re, im);
        for (const k of [0, 1, 7, 100, 479, 480, 959]) {
            let a = 0, b = 0;
            for (let n = 0; n < VENTANA; n++) { const t = (-2 * Math.PI * k * n) / VENTANA; a += re[n] * Math.cos(t) - im[n] * Math.sin(t); b += re[n] * Math.sin(t) + im[n] * Math.cos(t); }
            expect(r[k]).toBeCloseTo(a, 8); expect(i[k]).toBeCloseTo(b, 8);
        }
    });

    test("el espectro sin tocar vuelve a dar el mismo audio", () => {
        const x = azar(48000, 11), e = espectro(x);
        expect(e.length).toBe(cuadros(x.length) * BINS * 2);
        const y = reconstruir(e, x.length, 0);
        expect(y.length).toBe(x.length);
        let peor = 0; for (let i = 0; i < x.length; i++) peor = Math.max(peor, Math.abs(y[i] - x[i]));
        expect(peor).toBeLessThan(1e-4);
    });

    test("la versión que cede el hilo da exactamente lo mismo", async () => {
        const x = azar(60000, 9), e = espectro(x);
        let cedio = 0;
        const ceder = async () => { cedio++; };
        expect(await espectroCediendo(x, ceder)).toEqual(e);
        expect(await reconstruirCediendo(e, x.length, RETRASO, ceder)).toEqual(reconstruir(e, x.length));
        expect(cedio).toBeGreaterThan(2);
    });

    test("reconstruir descuenta el atraso del modelo, cuatro saltos", () => {
        expect(RETRASO).toBe(2 * VENTANA);
        const x = azar(9600, 5), e = espectro(x);
        const y = reconstruir(e, x.length, RETRASO);
        // Sin modelo no hay atraso: el resultado sale adelantado justo RETRASO muestras.
        for (const i of [0, 100, 5000]) expect(y[i]).toBeCloseTo(x[i + RETRASO], 4);
        expect(y[x.length - 1]).toBe(0);
    });

    test("los trozos cubren todo, cada uno con su segundo de calentamiento, y se unen sin costuras", () => {
        const L = 480000, t = trozos(L, 4, 48000);
        expect(t.map((p) => [p.inicio, p.fin])).toEqual([[0, 120000], [120000, 240000], [240000, 360000], [360000, 480000]]);
        expect(t.map((p) => p.desde)).toEqual([0, 72000, 192000, 312000]);
        expect(trozos(1000, 4, 48000).length).toBe(1);
        const x = azar(L, 2), y = unir(t.map((p) => x.slice(p.desde, p.fin)), t, L);
        expect(y).toEqual(x);
    });

    test("la mezcla deja pasar algo del original según los decibeles", () => {
        const o = new Float32Array([1, 1]), l = new Float32Array([0, 0]);
        expect([...mezclar(o, l, Infinity)]).toEqual([0, 0]);
        expect(mezclar(o, l, 20)[0]).toBeCloseTo(0.1, 6);
        expect(mezclar(o, l, 6)[0]).toBeCloseTo(0.501, 3);
    });

    test("el WAV lleva su cabecera de 16 bits y recorta lo que se pasa de 1", () => {
        const b = aWav(new Float32Array([0, 0.5, -2]), 48000), v = new DataView(b);
        expect(b.byteLength).toBe(44 + 6);
        expect(String.fromCharCode(...new Uint8Array(b, 0, 4))).toBe("RIFF");
        expect(v.getUint32(24, true)).toBe(48000);
        expect(v.getUint16(34, true)).toBe(16);
        expect([v.getInt16(44, true), v.getInt16(46, true), v.getInt16(48, true)]).toEqual([0, 16384, -32767]);
    });
});
