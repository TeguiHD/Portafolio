import { expect, test } from "@playwright/test";
import { acercar, deVolumen, gestoDe, gestoDeMuestra, gestoDelPuntero, girosDe, REPOSO, type Gesto } from "../../src/modules/ia/titere/gesto";
import { TITERES } from "../../src/modules/ia/titere/personajes";
import { crearKit, Pose } from "../../src/modules/barrio/kit";

/** Títere: de lo que mide MediaPipe en la cara (52 gestos y una matriz) a los movimientos del personaje. */
const con = (o: Record<string, number>) => Object.entries(o).map(([categoryName, score]) => ({ categoryName, score }));
/** La matriz de MediaPipe (por columnas) de una cabeza girada `a` radianes en la vertical, y `b` hacia abajo. */
const girada = (a: number, b = 0) => { const c = Math.cos(a), s = Math.sin(a), d = Math.cos(b), e = Math.sin(b); return [c, 0, -s, 0, s * e, d, c * e, 0, s * d, -e, c * d, 0, 0, 0, -40, 1]; };

test.describe("títere: gestos", () => {
    test("es un espejo: si la persona gira a su izquierda, el personaje gira hacia el mismo lado de la pantalla", () => {
        const [, y] = girosDe(girada(0.4));
        // En la imagen de la cámara, +x es la izquierda de la persona; el personaje mira de frente, así que se invierte.
        expect(y).toBeCloseTo(-0.4, 3);
        expect(girosDe(girada(0))).toEqual([0, 0, 0].map((v) => expect.closeTo(v, 5)));
        expect(girosDe(girada(0, 0.3))[0]).toBeCloseTo(0.3, 3);
    });

    test("cerrar el ojo izquierdo cierra el que se ve a la izquierda en el espejo", () => {
        const g = gestoDe(con({ eyeBlinkLeft: 0.75, eyeBlinkRight: 0.05 }), girada(0));
        // La izquierda de la persona queda a la izquierda de la pantalla: es el ojo derecho del personaje.
        expect(g.ojoD).toBeGreaterThan(0.9);
        expect(g.ojoI).toBeLessThan(0.1);
    });

    test("la boca, la sonrisa y las cejas usan todo su recorrido y no se pasan", () => {
        expect(gestoDe(con({ jawOpen: 0.02 }), girada(0)).boca).toBeLessThan(0.05);
        expect(gestoDe(con({ jawOpen: 0.65 }), girada(0)).boca).toBeGreaterThan(0.9);
        expect(gestoDe(con({ jawOpen: 1 }), girada(0)).boca).toBeLessThanOrEqual(1);
        expect(gestoDe(con({ mouthSmileLeft: 0.8, mouthSmileRight: 0.8 }), girada(0)).sonrisa).toBeGreaterThan(0.8);
        expect(gestoDe(con({ mouthFrownLeft: 0.6, mouthFrownRight: 0.6 }), girada(0)).sonrisa).toBeLessThan(-0.5);
        expect(gestoDe(con({ browInnerUp: 0.8, browOuterUpLeft: 0.8, browOuterUpRight: 0.8 }), girada(0)).cejas).toBeGreaterThan(0.8);
        expect(gestoDe(con({ browDownLeft: 0.7, browDownRight: 0.7 }), girada(0)).cejas).toBeLessThan(-0.7);
    });

    test("con la postura de partida como cero, mirar al frente es mirar al frente", () => {
        const cero = girosDe(girada(0.2, 0.15)), g = gestoDe([], girada(0.2, 0.15), cero);
        expect(g.giro.every((v) => Math.abs(v) < 1e-6)).toBe(true);
    });

    test("acercar suaviza sin pasarse y llega igual con cuadros lentos o rápidos", () => {
        const meta: Gesto = { ...REPOSO, boca: 1, giro: [0, 0.5, 0] }; let a = REPOSO, b = REPOSO;
        for (let i = 0; i < 12; i++) a = acercar(a, meta, 1 / 60); for (let i = 0; i < 3; i++) b = acercar(b, meta, 1 / 15);
        expect(a.boca).toBeCloseTo(b.boca, 5); expect(a.giro[1]).toBeLessThanOrEqual(0.5); expect(a.boca).toBeGreaterThan(0.9);
        // El parpadeo es rápido: si se suavizara como la cabeza, no se vería.
        expect(acercar(REPOSO, { ...REPOSO, ojoI: 1 }, 0.05).ojoI).toBeGreaterThan(acercar(REPOSO, { ...REPOSO, giro: [0, 1, 0] }, 0.05).giro[1]);
    });

    test("sin cámara: la muestra parpadea y habla, el puntero mueve la mirada y el volumen abre la boca", () => {
        const ts = Array.from({ length: 600 }, (_, i) => gestoDeMuestra(i / 30));
        expect(Math.max(...ts.map((g) => g.ojoI))).toBeGreaterThan(0.9); expect(Math.max(...ts.map((g) => g.boca))).toBeGreaterThan(0.6); expect(Math.min(...ts.map((g) => g.boca))).toBeLessThan(0.05);
        expect(gestoDelPuntero(1, 0, 0.4).mirada[0]).toBeGreaterThan(0.5); expect(gestoDelPuntero(1, 0, 0.4).giro[1]).toBeGreaterThan(0.1);
        expect(deVolumen(0.002)).toBe(0); expect(deVolumen(0.2)).toBe(1); expect(deVolumen(0.05)).toBeGreaterThan(0.2);
    });
});

test.describe("títere: personajes", () => {
    for (const p of TITERES) test(`${p.nombre}: cabe en el motor y todas sus piezas quedan enteras con cualquier gesto`, () => {
        const g: Gesto = structuredClone(REPOSO), k = crearKit({ modesto: true }); p.modelar(k, g); const m = k.terminar();
        expect(m.n / 3).toBeLessThan(16000); expect(m.piezas.length).toBeLessThanOrEqual(40);
        const extremos: Partial<Gesto>[] = [{}, { boca: 1, sonrisa: 1, cejas: 1, ojoI: 1, ojoD: 1, trompa: 1, cachetes: 1, mirada: [1, 1], giro: [0.5, 0.7, 0.4] }, { sonrisa: -1, cejas: -1, mirada: [-1, -1], giro: [-0.5, -0.7, -0.4] }];
        for (const e of extremos) {
            Object.assign(g, structuredClone(REPOSO), e); const pose = new Pose();
            for (const z of m.piezas) { pose.nueva(); z.mueve?.(pose, 0, 1.5); expect(Array.from(pose.m).every(Number.isFinite), z.id).toBe(true); const [x, y, w] = [0, 4, 8].map((i) => pose.m[i] * z.centro[0] + pose.m[i + 1] * z.centro[1] + pose.m[i + 2] * z.centro[2] + pose.m[i + 3]); expect(Math.hypot(x, y - 4, w), z.id).toBeLessThan(7); }
        }
        // Lo mínimo para actuar: boca, los dos ojos con su párpado y su pupila, y las cejas.
        for (const id of ["mandibula", "parpado:i", "parpado:d", "pupila:i", "pupila:d", "ceja:i", "ceja:d"]) expect(m.piezas.map((z) => z.id)).toContain(id);
    });
});
