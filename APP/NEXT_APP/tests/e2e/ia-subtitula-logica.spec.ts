import { expect, test } from "@playwright/test";
// @ts-expect-error: es el módulo que carga el Worker, sin tipos.
import { conApertura, Escrito, mejores, pausa, Silabas, validos, validosCola } from "../../public/ia/subtitula-texto.mjs";

/** «Subtitula» sin el modelo: de sus puntajes a lo que se lee. */
const V = { piezas: [" hola", " qu", "é", " tal", " onu", " s", "í"], nada: 99, signos: { 50: "Aa", 51: "AA", 52: ".", 53: ",", 54: "?" } };
const escribir = (...c: number[]) => new Escrito(V).pasar(c).texto();

test("junta las sílabas en palabras y no repite la que dura varios casilleros", () => {
    expect(escribir(0, 0, 99, 1, 2, 2, 3)).toBe("Hola qué tal");
    expect(escribir(0, 99, 0)).toBe("Hola hola");
});

test("mayúscula, sigla, coma y punto; tras el punto parte con mayúscula", () => {
    expect(escribir(0, 53, 51, 4, 52, 3)).toBe("Hola, ONU. Tal");
    expect(escribir(0, 50, 3)).toBe("Hola Tal");
});

test("la apertura de la pregunta va donde empieza", () => {
    for (const [de, a] of [
        ["Cómo estás?", "¿Cómo estás?"],
        ["Vino ayer. Qué dijo?", "Vino ayer. ¿Qué dijo?"],
        ["Si llueve, a qué hora salimos?", "Si llueve, ¿a qué hora salimos?"],
        ["Es como mi casa, no?", "Es como mi casa, ¿no?"],
        ["Firmaste el contrato, cierto?", "Firmaste el contrato, ¿cierto?"],
        ["Vienes mañana?", "¿Vienes mañana?"],
        ["Listo. Gracias.", "Listo. Gracias."],
    ]) expect(conApertura(de)).toBe(a);
});

test("seguir escribiendo sobre una copia no toca lo firme", () => {
    const firme = new Escrito(V).pasar([0]), copia = firme.copia().pasar([1, 2, 54]);
    expect(copia.texto()).toBe("¿Hola qué?"); expect(firme.texto()).toBe("Hola");
});

test("cada sílaba lleva el promedio de lo que se oyó y cuánto silencio tuvo antes", () => {
    const s = new Silabas(1), N = 256;
    s.pasar(Int32Array.from([N, N, N, 7, 7, N, 7, 8]), Float32Array.from([0, 0, 0, 1, 3, 9, 5, 2])); s.cerrar();
    expect(s.listas.map((x: { id: number; oido: Float32Array; pausa: number }) => [x.id, x.oido[0], x.pausa])).toEqual([[7, Math.fround(13 / 3), 2], [7, 5, 1], [8, 2, 0]]);
    expect(s.bloque(3).ids[3]).toBe(256n); expect(s.bloque(3).pausas[3]).toBe(9n);
});

test("el silencio va en potencias de dos, y de cada cuadro queda la mejor opción", () => {
    expect([0, 1, 2, 3, 4, 7, 8, 127, 128, 5000].map(pausa)).toEqual([0, 1, 2, 2, 3, 3, 4, 7, 8, 8]);
    expect([...mejores(Float32Array.from([-3, -1, -2, -1, -5, -9]), 2, 3)]).toEqual([1, 0]);
});

test("al comienzo se descarta lo de antes de que alguien hablara", () => {
    expect([0, 8, 16, 48].map(validos)).toEqual([32, 16, 0, 0]);
    expect(validosCola(0, 5)).toEqual([32, 43]); expect(validosCola(16, 0)).toEqual([0, 33]);
});
