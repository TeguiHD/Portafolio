import { expect, test } from "@playwright/test";
import { espectrograma, fft } from "../../src/modules/ia/espectro";

/** El espectrograma que dibujan Trino y Limpia (src/modules/ia/espectro.ts). */
test.describe("espectro", () => {
    test("la FFT de un seno puro tiene su pico en la frecuencia del seno", () => {
        const n = 512, k = 37, re = Float32Array.from({ length: n }, (_, i) => Math.sin((2 * Math.PI * k * i) / n)), im = new Float32Array(n);
        fft(re, im);
        const mag = Array.from({ length: n / 2 }, (_, i) => Math.hypot(re[i]!, im[i]!)), pico = mag.indexOf(Math.max(...mag));
        expect(pico).toBe(k);
        expect(mag[k]!).toBeCloseTo(n / 2, 1);
        expect(mag.filter((v, i) => i !== k && v > 1e-3)).toHaveLength(0);
    });

    test("un tono de 3 kHz queda a un cuarto de la altura cuando el espectro llega a 12 kHz", () => {
        const hz = 24000, audio = Float32Array.from({ length: hz }, (_, i) => Math.sin((2 * Math.PI * 3000 * i) / hz));
        const e = espectrograma(audio, hz, 100);
        expect(e.columnas).toBe(100);
        expect(e.segundos).toBeCloseTo(1, 5);
        expect(e.datos.length).toBe(e.columnas * e.filas);
        const col = Array.from(e.datos.subarray(50 * e.filas, 51 * e.filas)), fila = col.indexOf(Math.max(...col));
        expect(Math.abs(fila / e.filas - 0.25)).toBeLessThan(0.02);
        expect(e.datos.every((v) => v >= 0 && v <= 1)).toBe(true);
    });

    test("el silencio no rompe nada", () => {
        const e = espectrograma(new Float32Array(8000), 16000, 20);
        expect(e.datos.every((v) => Number.isFinite(v))).toBe(true);
    });
});
