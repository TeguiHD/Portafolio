import { existsSync, readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { LARGO, mejores, normalizar, Tokenizador, type Vocab } from "../../src/modules/ia/encuentra/encuentra";

/** «Encuentra» sin modelo: el tokenizador de SigLIP 2 podado (frente a lo que da la librería tokenizers de Python) y el orden. */
const VOCAB = "public/ia/voz/siglip2-b32-256-7efccb8/tokenizer.json";

test.describe("encuentra", () => {
    test("normaliza la consulta como se entrenó SigLIP 2: minúsculas y un espacio entre palabras", () => {
        expect(normalizar("  Torta de   CUMPLEAÑOS ")).toBe("torta de cumpleaños");
    });

    test("tokeniza igual que la librería tokenizers, con el fin y el relleno hasta 64", () => {
        test.skip(!existsSync(VOCAB), "falta el tokenizador: node scripts/modelos-ia.mjs");
        const t = new Tokenizador(JSON.parse(readFileSync(VOCAB, "utf8")) as Vocab);
        const casos: [string, number[]][] = [
            ["un perro en la playa", [368, 16988, 454, 476, 15021, 1]],
            ["Torta de CUMPLEAÑOS", [30745, 399, 16311, 1]],
            ["niños jugando fútbol 2026", [36420, 28164, 17120, 43847, 43883, 43875, 43883, 43917, 1]],
            ["la pizarra con fórmulas", [341, 38619, 437, 336, 43954, 834, 8123, 1]],
            ["🐶 perrito", [276, 195, 180, 218, 613, 9245, 1]],
            ["東京 de noche", [266, 193, 213, 264, 222, 208, 399, 11181, 1]],
            ["   espacios  dobles ", [8992, 28709, 39288, 1]],
            ["selfie con el notebook", [40898, 437, 594, 14439, 1]],
            ["ñandú", [43989, 441, 43988, 1]],
            ["pingüino", [5918, 43967, 1410, 1]],
        ];
        for (const [q, ids] of casos) {
            const c = t.codificar(q);
            expect(c.length).toBe(LARGO);
            expect([...c].filter((i) => i !== 0), q).toEqual(ids);
        }
        const largo = t.codificar("perro ".repeat(80));
        expect(largo.length).toBe(LARGO);
        expect(largo[LARGO - 1]).toBe(1);
    });

    test("ordena las fotos por parecido y deja fuera las que no se pudieron mirar", () => {
        const v = (x: number, y: number) => { const n = Math.hypot(x, y); return new Float32Array([x / n, y / n]); };
        const r = mejores(v(1, 0), [v(0, 1), null, v(1, 0.1), v(1, 1)], 2);
        expect(r.map((x) => x.i)).toEqual([2, 3]);
        expect(r[0].parecido).toBeCloseTo(0.995, 3);
    });
});
