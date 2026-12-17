import { expect, test } from "@playwright/test";
import {
    buscar, espaciosLibres, esEstadoCuatro, legales, NIVELES_CUATRO, nuevaPartida, resultado, soltar, type EstadoCuatro, type NivelCuatro,
} from "../../src/modules/juegos/cuatro/motor";

/** 0 = la persona, 1 = el bot. */
const partida = (empieza: 0 | 1, jugadas: number[]) => jugadas.reduce(soltar, nuevaPartida(empieza));
const espejo = (cols: number[]) => cols.map((c) => 6 - c);
/** Azar repetible (mulberry32): mismas partidas cada vez. */
function azarFijo(semilla: number) {
    let a = semilla >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
const turno = (e: EstadoCuatro) => ((e.empieza + e.jugadas.length) % 2) as 0 | 1;

test.describe("cuatro en línea: reglas", () => {
    test("detecta cuatro en horizontal, en vertical y en ambas diagonales, con su línea", () => {
        expect(resultado(partida(0, [0, 0, 1, 1, 2, 2, 3]))).toEqual({ fin: true, ganador: 0, linea: [[0, 0], [1, 0], [2, 0], [3, 0]] });
        expect(resultado(partida(1, [0, 1, 0, 1, 0, 1, 0]))).toEqual({ fin: true, ganador: 1, linea: [[0, 0], [0, 1], [0, 2], [0, 3]] });
        const diagonal = [0, 1, 1, 2, 3, 2, 2, 3, 4, 3, 3];
        expect(resultado(partida(0, diagonal))).toEqual({ fin: true, ganador: 0, linea: [[0, 0], [1, 1], [2, 2], [3, 3]] });
        expect(resultado(partida(0, espejo(diagonal)))).toEqual({ fin: true, ganador: 0, linea: [[3, 3], [4, 2], [5, 1], [6, 0]] });
        expect(resultado(partida(0, diagonal.slice(0, -1)))).toEqual({ fin: false });
    });

    test("con el tablero lleno y sin cuatro, es empate", () => {
        const lleno = [0, 0, 0, 0, 0, 2, 2, 2, 2, 2, 2, 0, 1, 1, 1, 1, 1, 1, 4, 4, 4, 4, 4, 3, 3, 3, 3, 3, 3, 4, 5, 5, 5, 5, 5, 6, 6, 6, 6, 6, 6, 5];
        expect(resultado(partida(0, lleno))).toEqual({ fin: true, ganador: null });
        expect(legales(partida(0, lleno))).toEqual([]);
    });

    test("una columna llena no se puede elegir y soltar ahí lanza", () => {
        const e = partida(0, [3, 3, 3, 3, 3, 3]);
        expect(espaciosLibres(e, 3)).toBe(0);
        expect(espaciosLibres(e, 0)).toBe(6);
        expect(legales(e)).toEqual([0, 1, 2, 4, 5, 6]);
        expect(() => soltar(e, 3)).toThrow();
        expect(() => soltar(e, 7)).toThrow();
        expect(() => soltar(partida(0, [0, 0, 1, 1, 2, 2, 3]), 4)).toThrow();
    });

    test("esEstadoCuatro acepta una partida real y rechaza basura", () => {
        expect(esEstadoCuatro(JSON.parse(JSON.stringify(partida(1, [3, 3, 4]))))).toBe(true);
        for (const malo of [null, 1, {}, { jugadas: [9], empieza: 0 }, { jugadas: [0], empieza: 2 }, { jugadas: [0, 0, 0, 0, 0, 0, 0], empieza: 0 },
            { jugadas: [0, 0, 1, 1, 2, 2, 3, 4], empieza: 0 }, { jugadas: "3", empieza: 0 }]) {
            expect(esEstadoCuatro(malo), JSON.stringify(malo)).toBe(false);
        }
    });
});

test.describe("cuatro en línea: el bot", () => {
    test("gana en una si puede y si no, bloquea la amenaza, en los tres niveles sin errores", () => {
        for (const nivel of ["facil", "medio", "dificil"] as const) {
            const o = { ...NIVELES_CUATRO[nivel], error: 0, limiteMs: NIVELES_CUATRO[nivel].limiteMs ? 300 : undefined, azar: azarFijo(1) };
            expect(buscar(partida(0, [0, 0, 1, 1, 2, 2]), o), `${nivel} gana`).toBe(3);
            expect(buscar(partida(0, [0, 6, 1, 6, 2]), o), `${nivel} bloquea`).toBe(3);
        }
    });

    test("difícil responde en hasta 1,6 s desde la apertura y desde un medio juego", () => {
        for (const jugadas of [[], [3, 3, 2, 4, 2, 2, 4, 3, 1]]) {
            const t0 = performance.now();
            const c = buscar(partida(1, jugadas), NIVELES_CUATRO.dificil);
            expect(performance.now() - t0, jugadas.join(",")).toBeLessThanOrEqual(1600);
            expect(legales(partida(1, jugadas))).toContain(c);
        }
    });

    test("informa la mejor jugada tras cada profundidad, de menos a más", () => {
        const vistas: number[] = [];
        buscar(partida(1, [3, 3]), { profundidad: 5, alInformar: (_c, p) => vistas.push(p) });
        expect(vistas).toEqual([1, 2, 3, 4, 5]);
    });

    test("medio le gana a fácil en al menos 40 de 50 partidas", () => {
        test.setTimeout(120_000);
        let ganadas = 0;
        for (let i = 0; i < 50; i++) {
            const azar = azarFijo(1000 + i);
            // Medio es el 1 y fácil el 0; empiezan por turnos.
            let e = nuevaPartida((i % 2) as 0 | 1);
            for (let r = resultado(e); !r.fin; r = resultado(e)) {
                const nivel: NivelCuatro = turno(e) === 1 ? "medio" : "facil";
                e = soltar(e, buscar(e, { ...NIVELES_CUATRO[nivel], azar }));
            }
            const r = resultado(e);
            if (r.fin && r.ganador === 1) ganadas++;
        }
        expect(ganadas).toBeGreaterThanOrEqual(40);
    });
});
