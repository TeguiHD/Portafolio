import { expect, test } from "@playwright/test";
import { a16k, GRUPOS, MUESTRAS, Vigia } from "../../src/modules/ia/oido/oido";

/** «Oído» sin micrófono: el remuestreo y cuándo un puntaje se vuelve aviso. */
const cuadro = (puntajes: Record<number, number>) => { const p = new Float32Array(521); for (const [i, v] of Object.entries(puntajes)) p[+i] = v; return p; };
const indice = (clave: string) => GRUPOS.find((g) => g.clave === clave)!.clases[0];

test.describe("oído", () => {
    test("pasa de 48 000 a 16 000 muestras por segundo promediando de a tres", () => {
        const x = Float32Array.from({ length: 48 }, (_, i) => i % 3);
        const y = a16k(x, 48000);
        expect(y.length).toBe(16);
        for (const v of y) expect(v).toBeCloseTo(1, 5);
        expect(a16k(new Float32Array(44100), 44100).length).toBe(16000);
        expect(MUESTRAS).toBe(15600);
    });

    test("un timbre claro avisa al tiro; uno dudoso necesita dos cuadros seguidos", () => {
        const v = new Vigia(new Set(["timbre"]));
        expect(v.oir(cuadro({ [indice("timbre")]: 0.7 }), 0).map((a) => a.clave)).toEqual(["timbre"]);
        const w = new Vigia(new Set(["timbre"]));
        expect(w.oir(cuadro({ [indice("timbre")]: 0.3 }), 0)).toEqual([]);
        expect(w.oir(cuadro({ [indice("timbre")]: 0.3 }), 500).map((a) => a.clave)).toEqual(["timbre"]);
    });

    test("no repite el mismo aviso en los 8 segundos siguientes, pero sí otro distinto", () => {
        const v = new Vigia(new Set(["timbre", "perro"]));
        v.oir(cuadro({ [indice("timbre")]: 0.9 }), 0);
        expect(v.oir(cuadro({ [indice("timbre")]: 0.9 }), 3000)).toEqual([]);
        expect(v.oir(cuadro({ [indice("perro")]: 0.9 }), 3500).map((a) => a.clave)).toEqual(["perro"]);
        expect(v.oir(cuadro({ [indice("timbre")]: 0.9 }), 9000).map((a) => a.clave)).toEqual(["timbre"]);
    });

    test("solo avisa lo que se eligió vigilar", () => {
        const v = new Vigia(new Set(["bebe"]));
        expect(v.oir(cuadro({ [indice("perro")]: 0.95 }), 0)).toEqual([]);
        expect(v.oir(cuadro({ [indice("bebe")]: 0.95 }), 0)[0]).toMatchObject({ clave: "bebe", nombre: "Llanto de bebé" });
    });

    test("cada grupo tiene clases de AudioSet válidas y un nombre en español", () => {
        for (const g of GRUPOS) { expect(g.nombre.length).toBeGreaterThan(2); for (const c of g.clases) expect(c >= 0 && c < 521).toBe(true); }
        expect(new Set(GRUPOS.map((g) => g.clave)).size).toBe(GRUPOS.length);
    });
});
