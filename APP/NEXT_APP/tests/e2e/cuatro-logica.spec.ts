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

    test("varía: no contesta siempre en la misma columna ni apila en el centro", () => {
        test.setTimeout(120_000);
        for (const nivel of ["facil", "medio", "dificil"] as const) {
            const o = { ...NIVELES_CUATRO[nivel], ...(NIVELES_CUATRO[nivel].limiteMs ? { limiteMs: 60 } : {}), azar: azarFijo(7) };
            const primeras: number[] = [], todas: number[] = [];
            for (let i = 0; i < 42; i++) {
                let e = soltar(nuevaPartida(0), i % 7);
                const c = buscar(e, o);
                primeras.push(c);
                // Tres jugadas más, con la persona en una columna del borde, para ver si apila.
                e = soltar(e, c); todas.push(c);
                for (const p of [i % 2 ? 0 : 6, i % 2 ? 6 : 0, 1]) {
                    if (resultado(e).fin) break;
                    e = soltar(e, p);
                    if (resultado(e).fin) break;
                    const d = buscar(e, o); todas.push(d); e = soltar(e, d);
                }
            }
            const parte = (l: number[]) => Math.max(...[0, 1, 2, 3, 4, 5, 6].map((c) => l.filter((x) => x === c).length)) / l.length;
            expect(new Set(primeras).size, `${nivel}: columnas distintas en la primera respuesta`).toBeGreaterThanOrEqual(3);
            expect(parte(primeras), `${nivel}: parte de la columna más usada al responder`).toBeLessThanOrEqual(0.62);
            expect(parte(todas), `${nivel}: parte de la columna más usada en las primeras jugadas`).toBeLessThanOrEqual(0.5);
        }
    });

    test("a quien abre en el centro le contesta en varias columnas, también pensando todo lo que piensa en la página", () => {
        for (const nivel of ["facil", "medio", "dificil"] as const) for (const abre of [3, 0, 6]) {
            const o = { ...NIVELES_CUATRO[nivel], azar: azarFijo(11 + abre) }, veces = Array<number>(7).fill(0);
            for (let i = 0; i < 40; i++) veces[buscar(soltar(nuevaPartida(0), abre), o)]++;
            expect(veces.filter(Boolean).length, `${nivel}, abre en ${abre + 1}: ${veces}`).toBeGreaterThanOrEqual(4);
            expect(Math.max(...veces), `${nivel}, abre en ${abre + 1}: ${veces}`).toBeLessThanOrEqual(24);
        }
    });

    test("variar no lo debilita: sigue sin regalar la partida cuando hay una sola defensa a dos jugadas", () => {
        // La persona tiene 2 y 3 en el piso con ambos lados libres: si el bot no tapa 1 o 4, pierde.
        for (const nivel of ["medio", "dificil"] as const) for (let s = 0; s < 12; s++) {
            const o = { ...NIVELES_CUATRO[nivel], ...(NIVELES_CUATRO[nivel].limiteMs ? { limiteMs: 80 } : {}), azar: azarFijo(s) };
            expect([1, 4], `${nivel}, semilla ${s}`).toContain(buscar(partida(0, [2, 2, 3]), o));
        }
    });

    test("difícil no pierde contra medio en al menos 17 de 20 partidas", () => {
        // Con la profundidad fija da siempre lo mismo; en la página piensa por tiempo y llega más hondo.
        test.setTimeout(240_000);
        let bien = 0;
        for (let i = 0; i < 20; i++) {
            const azar = azarFijo(500 + i);
            let e = nuevaPartida((i % 2) as 0 | 1);
            for (let r = resultado(e); !r.fin; r = resultado(e)) {
                e = soltar(e, buscar(e, turno(e) === 1 ? { ...NIVELES_CUATRO.dificil, limiteMs: undefined, profundidad: 11, azar } : { ...NIVELES_CUATRO.medio, azar }));
            }
            const r = resultado(e);
            if (r.fin && r.ganador !== 0) bien++;
        }
        expect(bien).toBeGreaterThanOrEqual(17);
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
