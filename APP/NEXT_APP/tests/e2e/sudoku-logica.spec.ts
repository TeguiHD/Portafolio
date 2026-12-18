import { expect, test } from "@playwright/test";
import { azarCon } from "../../src/modules/juegos/comun/azar";
import { calificar, contarSoluciones, delDia, esEstadoSudoku, fechaChile, generar, repetidos, respaldo, tableroPedido, type Grilla } from "../../src/modules/juegos/sudoku/motor";

const leer = (s: string) => [...s].map((c) => (c === "." ? 0 : Number(c)));
// Un sudoku conocido que sale solo con únicos.
const FACIL = leer("53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79");
const VACIA = new Array(81).fill(0);

test.describe("sudoku: motor", () => {
    test("cuenta soluciones: una sola, varias, ninguna", () => {
        expect(contarSoluciones(FACIL)).toBe(1);
        expect(contarSoluciones(VACIA)).toBe(2);
        const imposible = FACIL.slice(); imposible[2] = 5;
        expect(contarSoluciones(imposible)).toBe(0);
    });

    test("califica por técnicas: el clásico sale con únicos", () => {
        expect(calificar(FACIL).nivel).toBe("facil");
    });

    for (const nivel of ["facil", "medio", "dificil"] as const) {
        test(`genera ${nivel}: solución única, la dificultad medida es la pedida y la solución calza`, () => {
            for (let s = 1; s <= 6; s++) {
                const t0 = performance.now();
                const { puzzle, solucion } = generar(nivel, azarCon(s * 97 + nivel.length));
                const ms = performance.now() - t0;
                expect(contarSoluciones(puzzle)).toBe(1);
                const c = calificar(puzzle);
                expect(c.nivel, `${nivel} semilla ${s}`).toBe(nivel);
                // Las técnicas solo sacan candidatos que de verdad sobran: llegan a la única solución.
                expect(c.resuelta).toEqual(solucion);
                puzzle.forEach((v, i) => { if (v) expect(solucion[i]).toBe(v); });
                expect(repetidos(solucion).size).toBe(0);
                expect(ms, `${nivel} semilla ${s}`).toBeLessThan(4000);
            }
        });
    }

    test("el del día es el mismo para la misma fecha de Chile y cambia al día siguiente", () => {
        const a = delDia("2027-04-02"), b = delDia("2027-04-02"), c = delDia("2027-04-03");
        expect(a.puzzle).toEqual(b.puzzle);
        expect(a.puzzle).not.toEqual(c.puzzle);
        // 02:30 UTC del 3 de abril todavía es 2 de abril en Chile.
        expect(fechaChile(Date.UTC(2027, 3, 3, 2, 30))).toBe("2027-04-02");
    });

    test("repetidos marca las casillas que chocan en fila, columna o caja", () => {
        const g = new Array(81).fill(0);
        g[0] = 4; g[8] = 4; g[40] = 7; g[30] = 7;
        expect([...repetidos(g)].sort((a, b) => a - b)).toEqual([0, 8, 30, 40]);
    });

    test("el validador rechaza guardados raros", () => {
        const { puzzle, solucion } = generar("facil", azarCon(5));
        const bien = { puzzle, solucion, valores: puzzle.slice(), notas: new Array(81).fill(0) };
        expect(esEstadoSudoku(bien)).toBe(true);
        expect(esEstadoSudoku({ ...bien, valores: puzzle.map((v, i) => (i === 0 && v ? (v % 9) + 1 : v)) })).toBe(false);
        expect(esEstadoSudoku({ ...bien, notas: new Array(81).fill(1024) })).toBe(false);
        expect(esEstadoSudoku({ ...bien, puzzle: puzzle.slice(0, 80) })).toBe(false);
    });

    /** Una solución completa, válida y que calza con las pistas. */
    const calza = (puzzle: Grilla, solucion: Grilla) => {
        expect(solucion.every((v) => v >= 1 && v <= 9)).toBe(true);
        expect(repetidos(solucion).size).toBe(0);
        expect(puzzle.every((v, i) => v === 0 || v === solucion[i])).toBe(true);
    };

    for (const nivel of ["facil", "medio", "dificil"] as const) {
        test(`${nivel}: aunque el azar no dé el nivel, el tablero es de ese nivel`, () => {
            test.setTimeout(60_000);
            // Un azar que siempre da lo mismo: el generador no llega al nivel y usa un respaldo ya calificado.
            const { puzzle, solucion } = generar(nivel, () => 0.1);
            expect(calificar(puzzle).nivel).toBe(nivel);
            expect(contarSoluciones(puzzle)).toBe(1);
            calza(puzzle, solucion);
        });

        test(`${nivel}: los respaldos, girados y renombrados, conservan su nivel y su solución única`, () => {
            const vistos = new Set<string>();
            for (let s = 1; s <= 24; s++) {
                const { puzzle, solucion } = respaldo(nivel, azarCon(s));
                expect(calificar(puzzle).nivel, `${nivel} semilla ${s}`).toBe(nivel);
                expect(contarSoluciones(puzzle)).toBe(1);
                calza(puzzle, solucion);
                vistos.add(puzzle.join(""));
            }
            expect(vistos.size).toBeGreaterThan(20);
        });
    }

    test("la fecha de Chile sale en AAAA-MM-DD aunque el formato del navegador sea otro", () => {
        // `format` es un accesor del prototipo: se reemplaza y se devuelve con su descriptor.
        const proto = Intl.DateTimeFormat.prototype, original = Object.getOwnPropertyDescriptor(proto, "format")!;
        Object.defineProperty(proto, "format", { configurable: true, get: () => () => "18/12/2026" });
        try {
            expect(new Intl.DateTimeFormat("en-CA").format(new Date())).toBe("18/12/2026");
            expect(fechaChile(Date.UTC(2026, 11, 18, 15))).toBe("2026-12-18");
        } finally {
            Object.defineProperty(proto, "format", original);
        }
    });

    test("el Worker arma el del día con la fecha que recibe, tenga el formato que tenga", () => {
        expect(tableroPedido({ dia: "2027-04-02" }).puzzle).toEqual(delDia("2027-04-02").puzzle);
        expect(tableroPedido({ dia: "02/04/2027" }).puzzle).toEqual(delDia("02/04/2027").puzzle);
        expect(tableroPedido({ nivel: "facil", semilla: 7 }).puzzle).toEqual(generar("facil", azarCon(7)).puzzle);
    });
});
