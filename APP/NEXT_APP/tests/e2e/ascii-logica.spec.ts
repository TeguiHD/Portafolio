import { expect, test } from "@playwright/test";
import { asciiAAnsi, estirarLuces, pixelesAAscii, pixelesABraille } from "../../src/lib/tools/ascii";

/** Píxeles grises a partir de sus tonos. */
const gris = (...tonos: number[]) => new Uint8ClampedArray(tonos.flatMap((t) => [t, t, t, 255]));

test("braille: blanco prende los ocho puntos, negro ninguno, y cada punto cae en su lugar", () => {
    expect(pixelesABraille(gris(...Array(8).fill(255)), 1, 1, false).texto).toBe("⣿");
    expect(pixelesABraille(gris(...Array(8).fill(0)), 1, 1, false).texto).toBe("\u2800");
    expect(pixelesABraille(gris(...Array(8).fill(0)), 1, 1, true).texto).toBe("⣿");
    // Solo el de arriba a la izquierda (punto 1) y solo el de abajo a la derecha (punto 8).
    expect(pixelesABraille(gris(255, 0, 0, 0, 0, 0, 0, 0), 1, 1, false).texto).toBe("⠁");
    expect(pixelesABraille(gris(0, 0, 0, 0, 0, 0, 0, 255), 1, 1, false).texto).toBe("⢀");
});

test("braille: un gris medio prende la mitad de los puntos", () => {
    const { texto } = pixelesABraille(gris(...Array(40 * 40).fill(128)), 20, 10, false);
    const puntos = [...texto.replace(/\n/g, "")].reduce((n, c) => n + (c.codePointAt(0)! - 0x2800).toString(2).replace(/0/g, "").length, 0);
    expect(puntos / 1600).toBeGreaterThan(0.45);
    expect(puntos / 1600).toBeLessThan(0.55);
});

test("el contraste se estira a toda la rampa, y una imagen lisa queda igual", () => {
    const pareja = gris(...Array.from({ length: 100 }, (_, i) => 100 + Math.floor(i / 2))), lista = estirarLuces(pareja);
    expect(Math.min(...lista.filter((_, i) => i % 4 === 0))).toBe(0);
    expect(Math.max(...lista.filter((_, i) => i % 4 === 0))).toBe(255);
    expect(lista[3]).toBe(255);
    const lisa = gris(...Array(50).fill(90));
    expect(estirarLuces(lisa)).toBe(lisa);
});

test("para terminal: un código por cambio de color y vuelta al normal al final de cada línea", () => {
    const r = pixelesAAscii(new Uint8ClampedArray([255, 0, 0, 255, 255, 0, 0, 255, 0, 0, 255, 255, 0, 0, 0, 255]), 2, 2, ["a", "b"], false);
    expect(asciiAAnsi(r)).toBe("\x1b[38;2;255;0;0maa\x1b[0m\n\x1b[38;2;0;0;255ma\x1b[38;2;0;0;0ma\x1b[0m\n");
});
