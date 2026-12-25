import { expect, test } from "@playwright/test";
import { Gesto, Permanencia, puntero, sugerir, escribir } from "../../src/modules/ia/sin-manos/manos";
import { PALABRAS } from "../../src/modules/ia/sin-manos/palabras";

/** «Sin manos» sin cámara: el puntero, la espera para elegir, los gestos y las sugerencias. */
test.describe("sin manos", () => {
    test("la cabeza al frente deja el puntero al centro; girar mueve hacia ese lado y nunca sale del tablero", () => {
        expect(puntero([0, 0], 1)).toEqual([0.5, 0.5]);
        const [x, y] = puntero([0.1, 0.1], 1); expect(x).toBeGreaterThan(0.5); expect(y).toBeGreaterThan(0.5);
        expect(puntero([2, -2], 1)).toEqual([0, 1]);
        // Más sensibilidad: el mismo giro llega más lejos.
        expect(puntero([0, 0.05], 2)[0]).toBeGreaterThan(puntero([0, 0.05], 1)[0]);
    });

    test("quedarse quieto sobre una tecla la elige una vez, y cambiar de tecla reinicia la espera", () => {
        const p = new Permanencia(1000);
        expect(p.mirar("a", 0)).toEqual({ avance: 0, elegida: null });
        expect(p.mirar("a", 600).avance).toBeCloseTo(0.6, 5);
        expect(p.mirar("b", 700)).toEqual({ avance: 0, elegida: null });
        expect(p.mirar("b", 1700)).toEqual({ avance: 1, elegida: "b" });
        // Sigue encima: no se repite hasta salir y volver.
        expect(p.mirar("b", 3000).elegida).toBeNull();
        p.mirar(null, 3100);
        expect(p.mirar("b", 3200).elegida).toBeNull();
        expect(p.mirar("b", 4200).elegida).toBe("b");
    });

    test("abrir la boca elige al subir; un pestañeo normal no, cerrar los ojos un rato sí", () => {
        const g = new Gesto();
        expect(g.boca(0.1, 0)).toBe(false); expect(g.boca(0.8, 100)).toBe(false); expect(g.boca(0.8, 400)).toBe(true); expect(g.boca(0.8, 600)).toBe(false);
        expect(g.boca(0.1, 700)).toBe(false); expect(g.boca(0.8, 800)).toBe(false); expect(g.boca(0.8, 1100)).toBe(true);
        const o = new Gesto();
        expect(o.ojos(0.9, 0)).toBe(false); expect(o.ojos(0.1, 150)).toBe(false); // pestañeo de 150 ms
        expect(o.ojos(0.9, 1000)).toBe(false); expect(o.ojos(0.9, 1300)).toBe(false); expect(o.ojos(0.9, 1600)).toBe(true);
    });

    test("sugiere primero las palabras de todos los días que empiezan igual, sin importar tildes", () => {
        expect(sugerir("ag", PALABRAS, 3)[0]).toBe("agua");
        expect(sugerir("doc", PALABRAS, 3)).toContain("doctor");
        expect(sugerir("telev", PALABRAS, 3)).toContain("televisión");
        expect(sugerir("", PALABRAS, 4)).toEqual(["sí", "no", "hola", "gracias"]);
        expect(PALABRAS.length).toBeGreaterThan(4000);
        expect(PALABRAS).not.toContain("fué");
    });

    test("escribir agrega letras, la sugerencia completa la palabra, borrar quita una letra", () => {
        expect(escribir("hol", { tipo: "letra", valor: "a" })).toBe("hola");
        expect(escribir("tengo s", { tipo: "palabra", valor: "sed" })).toBe("tengo sed ");
        expect(escribir("hola", { tipo: "borrar" })).toBe("hol");
        expect(escribir("hola ", { tipo: "espacio" })).toBe("hola ");
        expect(escribir("hola", { tipo: "espacio" })).toBe("hola ");
        expect(escribir("algo", { tipo: "frase", valor: "Tengo sed." })).toBe("Tengo sed.");
    });
});
