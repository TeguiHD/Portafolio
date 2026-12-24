import { expect, test } from "@playwright/test";
import { rellenarConTextura } from "../../src/modules/ia/recorta/relleno";

/** Recorta: el hueco que deja el objeto se rellena copiando pedazos del resto de la foto. */
const W = 96, H = 72;
function escena(color: (x: number, y: number) => number[]) {
    const px = new Uint8ClampedArray(W * H * 4), hueco = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x; hueco[i] = +(x >= 36 && x < 60 && y >= 26 && y < 50); px.set(hueco[i] ? [255, 0, 255, 255] : [...color(x, y), 255], i * 4);
    }
    return { px, hueco };
}
/** Diferencia media con lo que debería haber en el hueco, de 0 a 255. */
function error(r: Uint8ClampedArray, hueco: Uint8Array, color: (x: number, y: number) => number[]) {
    let s = 0, n = 0; for (let i = 0; i < hueco.length; i++) if (hueco[i]) { const c = color(i % W, (i / W) | 0); for (let k = 0; k < 3; k++) s += Math.abs(r[i * 4 + k] - c[k]); n += 3; } return s / n;
}

test.describe("recorta: relleno con textura", () => {
    test("continúa un horizonte: arriba cielo y abajo suelo, sin mancha al medio", () => {
        const color = (_x: number, y: number) => (y < 38 ? [90, 150, 220] : [150, 105, 60]), { px, hueco } = escena(color), r = rellenarConTextura(px, hueco, W, H);
        expect(error(r, hueco, color)).toBeLessThan(6);
    });

    test("el horizonte cruza derecho aunque el objeto asome sobre él: el cielo no baja al suelo", () => {
        // El hueco va de y = 26 a 50 y el horizonte pasa por y = 32: casi todo lo que falta es suelo, con grano.
        const color = (x: number, y: number) => (y < 32 ? [90, 150 + (y % 3), 220] : [140 + ((x * 13 + y * 7) % 24), 100, 60]), { px, hueco } = escena(color), r = rellenarConTextura(px, hueco, W, H);
        const cielo = (x: number, y: number) => r[(y * W + x) * 4 + 2] > 140;
        for (const x of [38, 44, 48, 52, 58]) { expect(cielo(x, 28), `cielo en ${x}`).toBe(true); expect(cielo(x, 37), `suelo en ${x}`).toBe(false); expect(cielo(x, 46), `suelo en ${x}`).toBe(false); }
    });

    test("continúa rayas: copia la textura en vez de promediarla", () => {
        const color = (x: number) => (Math.floor(x / 6) % 2 ? [230, 230, 230] : [30, 30, 30]), { px, hueco } = escena(color), r = rellenarConTextura(px, hueco, W, H);
        // Un promedio daría un gris a 100 de cada raya.
        expect(error(r, hueco, color)).toBeLessThan(25);
    });

    test("no toca lo que está fuera del hueco ni usa sus colores, y siempre da lo mismo", () => {
        const color = (x: number, y: number) => [(x * 7 + y * 3) % 90 + 60, (x * 5) % 60 + 90, 80], { px, hueco } = escena(color), a = rellenarConTextura(px, hueco, W, H), b = rellenarConTextura(px, hueco, W, H);
        for (let i = 0; i < hueco.length; i++) { if (!hueco[i]) expect(a[i * 4]).toBe(px[i * 4]); else expect(a[i * 4 + 2]).toBeLessThan(120); }
        expect(Buffer.from(a).equals(Buffer.from(b))).toBe(true);
    });

    test("si casi no queda de dónde copiar, igual entrega un relleno liso", () => {
        const px = new Uint8ClampedArray(20 * 20 * 4).fill(255), hueco = new Uint8Array(400).fill(1); for (let i = 0; i < 20; i++) { hueco[i] = 0; px.set([10, 120, 200, 255], i * 4); }
        const r = rellenarConTextura(px, hueco, 20, 20); expect(Array.from(r.subarray(399 * 4, 400 * 4))).toEqual([10, 120, 200, 255]);
    });
});
