import { expect, test } from "@playwright/test";
import { azarCon } from "../../src/modules/juegos/comun/azar";
import { abrir, acorde, alternarBandera, esEstadoBuscaminas, generar, NIVELES_BUSCAMINAS, nuevo, numero, resolver, vecinos, type EstadoBuscaminas } from "../../src/modules/juegos/buscaminas/motor";

/** Un tablero armado a mano (sin generar): las minas donde se pide. */
function armado(filas: number, columnas: number, minas: number[]): EstadoBuscaminas {
    return { ...nuevo(filas, columnas, minas.length), mapa: [...minas].sort((a, b) => a - b) };
}

test.describe("buscaminas: motor", () => {
    test("vecinos en esquinas, bordes y centro", () => {
        expect(vecinos(9, 9, 0).sort((a, b) => a - b)).toEqual([1, 9, 10]);
        expect(vecinos(9, 9, 4)).toHaveLength(5);
        expect(vecinos(9, 9, 40)).toHaveLength(8);
    });

    for (const nivel of ["principiante", "intermedio", "experto"] as const) {
        test(`${nivel}: el primer toque nunca es mina, abre una zona y el tablero se resuelve sin adivinar`, () => {
            const { filas, columnas, minas } = NIVELES_BUSCAMINAS[nivel];
            for (let semilla = 1; semilla <= 4; semilla++) {
                const primera = Math.floor(filas / 2) * columnas + Math.floor(columnas / 3);
                const t0 = performance.now();
                const g = generar(filas, columnas, minas, primera, azarCon(semilla));
                const ms = performance.now() - t0;
                expect(g.minas).toHaveLength(minas);
                expect(new Set(g.minas).size).toBe(minas);
                for (const z of [primera, ...vecinos(filas, columnas, primera)]) expect(g.minas).not.toContain(z);
                expect(g.sinAdivinar, `${nivel} semilla ${semilla}`).toBe(true);
                expect(resolver(filas, columnas, g.minas, primera)).toBe(true);
                expect(ms, `${nivel} semilla ${semilla}`).toBeLessThan(1500);
                const e = abrir(nuevo(filas, columnas, minas), primera, azarCon(semilla));
                expect(e.fin).toBeNull();
                expect(e.abiertas.length).toBeGreaterThanOrEqual(9);
            }
        });
    }

    test("abrir una mina pierde y deja anotada cuál explotó", () => {
        const e = abrir(armado(3, 3, [0]), 0);
        expect(e.fin).toBe("perdida");
        expect(e.explotada).toBe(0);
    });

    test("abrir todo lo seguro gana y pone bandera en las minas", () => {
        let e = armado(3, 3, [0]);
        for (const i of [1, 2, 3, 4, 5, 6, 7, 8]) if (!e.abiertas.includes(i)) e = abrir(e, i);
        expect(e.fin).toBe("ganada");
        expect(e.banderas).toEqual([0]);
    });

    test("un cero abre sus vecinas en cadena", () => {
        const e = abrir(armado(4, 4, [15]), 0);
        expect(e.abiertas).toHaveLength(15);
        expect(e.fin).toBe("ganada");
    });

    test("bandera: alterna, protege de abrir y no va sobre una casilla abierta", () => {
        let e = armado(3, 3, [0, 8]);
        e = alternarBandera(e, 0);
        expect(e.banderas).toEqual([0]);
        expect(abrir(e, 0)).toBe(e);
        e = alternarBandera(e, 0);
        expect(e.banderas).toEqual([]);
        e = abrir(e, 4);
        expect(alternarBandera(e, 4)).toBe(e);
    });

    test("acorde: con las banderas justas abre las vecinas; con una bandera mal puesta, pierde", () => {
        let e = abrir(armado(3, 3, [0]), 1);
        expect(numero(e, 1)).toBe(1);
        e = alternarBandera(e, 0);
        e = acorde(e, 1);
        expect(e.abiertas).toEqual(expect.arrayContaining([2, 3, 4, 5]));
        let m = abrir(armado(3, 3, [0]), 1);
        m = alternarBandera(m, 2);
        m = acorde(m, 1);
        expect(m.fin).toBe("perdida");
        // Sin las banderas justas, el acorde no hace nada.
        const s = abrir(armado(3, 3, [0]), 1);
        expect(acorde(s, 1)).toBe(s);
    });

    test("el validador rechaza guardados raros", () => {
        expect(esEstadoBuscaminas(nuevo(9, 9, 10))).toBe(true);
        expect(esEstadoBuscaminas({ ...nuevo(9, 9, 10), abiertas: [81] })).toBe(false);
        expect(esEstadoBuscaminas({ ...nuevo(9, 9, 10), mapa: [1, 1, 2, 3, 4, 5, 6, 7, 8, 9] })).toBe(false);
        expect(esEstadoBuscaminas({ ...nuevo(9, 9, 10), minas: 90 })).toBe(false);
        expect(esEstadoBuscaminas(null)).toBe(false);
    });
});
