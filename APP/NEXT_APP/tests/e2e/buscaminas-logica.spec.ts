import { expect, test } from "@playwright/test";
import { azarCon } from "../../src/modules/juegos/comun/azar";
import { abrir, acorde, alternarBandera, esDelNivel, esEstadoBuscaminas, generar, NIVELES_BUSCAMINAS, nuevo, numero, resolver, respaldoSinAdivinar, trasponer, vecinos, type EstadoBuscaminas } from "../../src/modules/juegos/buscaminas/motor";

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

    test("el validador exige que el estado sea posible", () => {
        const mapa = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
        const empezada = { ...nuevo(9, 9, 10), mapa, abiertas: [40, 41], banderas: [0] };
        expect(esEstadoBuscaminas(empezada)).toBe(true);
        // Abierta y con bandera a la vez; abiertas o terminada sin minas sorteadas; una mina abierta sin haber perdido.
        expect(esEstadoBuscaminas({ ...empezada, banderas: [40] })).toBe(false);
        expect(esEstadoBuscaminas({ ...nuevo(9, 9, 10), abiertas: [40] })).toBe(false);
        expect(esEstadoBuscaminas({ ...nuevo(9, 9, 10), fin: "perdida", explotada: 3 })).toBe(false);
        expect(esEstadoBuscaminas({ ...empezada, abiertas: [40, 5] })).toBe(false);
        // Ganada exige todo lo seguro abierto; perdida, que lo que explotó sea una mina; sin fin no hay explosión.
        const seguras = Array.from({ length: 71 }, (_, k) => k + 10);
        expect(esEstadoBuscaminas({ ...empezada, abiertas: seguras, banderas: mapa, fin: "ganada" })).toBe(true);
        expect(esEstadoBuscaminas({ ...empezada, fin: "ganada" })).toBe(false);
        expect(esEstadoBuscaminas({ ...empezada, fin: "perdida", explotada: 5 })).toBe(true);
        expect(esEstadoBuscaminas({ ...empezada, fin: "perdida", explotada: 40 })).toBe(false);
        expect(esEstadoBuscaminas({ ...empezada, fin: "perdida" })).toBe(false);
        expect(esEstadoBuscaminas({ ...empezada, explotada: 5 })).toBe(false);
        // Con minas sorteadas hubo un primer toque, y ese abrió algo; lo que explotó no tenía bandera; si todo lo
        // seguro estaba abierto, la partida ya estaba ganada.
        expect(esEstadoBuscaminas({ ...nuevo(9, 9, 10), mapa })).toBe(false);
        expect(esEstadoBuscaminas({ ...empezada, banderas: [5], fin: "perdida", explotada: 5 })).toBe(false);
        expect(esEstadoBuscaminas({ ...empezada, abiertas: seguras, fin: "perdida", explotada: 5 })).toBe(false);
    });

    test("el tablero guardado tiene que ser del nivel guardado, en cualquiera de sus dos orientaciones", () => {
        expect(esDelNivel(nuevo(9, 9, 10), "principiante")).toBe(true);
        expect(esDelNivel(nuevo(16, 30, 99), "experto")).toBe(true);
        expect(esDelNivel(nuevo(30, 16, 99), "experto")).toBe(true);
        expect(esDelNivel(nuevo(16, 30, 99), "principiante")).toBe(false);
        expect(esDelNivel(nuevo(16, 16, 39), "intermedio")).toBe(false);
    });

    test("trasponer gira el tablero sin cambiar la partida: mismos números, aperturas y banderas", () => {
        let e = abrir(nuevo(16, 30, 99), 7 * 30 + 10, azarCon(3));
        e = alternarBandera(e, e.mapa![0]);
        const t = trasponer(e);
        expect([t.filas, t.columnas, t.minas]).toEqual([30, 16, 99]);
        const a = (i: number) => (i % 30) * 16 + Math.floor(i / 30);
        expect(t.abiertas.length).toBe(e.abiertas.length);
        for (const i of e.abiertas) expect(t.abiertas).toContain(a(i));
        expect(t.banderas).toEqual([a(e.mapa![0])]);
        for (let i = 0; i < 480; i++) expect(numero(t, a(i))).toBe(numero(e, i));
        expect(t.mapa).toEqual([...t.mapa!].sort((x, y) => x - y));
        expect(esEstadoBuscaminas(t)).toBe(true);
        const ida = trasponer(t);
        expect({ ...ida, abiertas: [...ida.abiertas].sort(), banderas: [...ida.banderas].sort() }).toEqual({ ...e, abiertas: [...e.abiertas].sort(), banderas: [...e.banderas].sort() });
    });

    test("si el azar no da un tablero sin adivinar, igual sale uno comprobado", () => {
        // Un azar que repite siempre la misma tanda: cada intento baraja igual y da el mismo tablero, que exige adivinar.
        const base = azarCon(35), tanda = Array.from({ length: 71 }, base);
        let k = 0;
        const ciclico = () => tanda[k++ % tanda.length];
        expect(resolver(9, 9, generar(9, 9, 10, 40, azarCon(35)).minas, 40)).toBe(true);
        const g = generar(9, 9, 10, 40, ciclico);
        expect(g.sinAdivinar).toBe(true);
        expect(resolver(9, 9, g.minas, 40)).toBe(true);
        expect(g.minas).toHaveLength(10);
    });

    test("el respaldo armado se resuelve sin adivinar desde cualquier primer toque", () => {
        for (const [filas, columnas, minas] of [[9, 9, 10], [16, 16, 40], [16, 30, 99], [30, 16, 99]]) {
            for (let primera = 0; primera < filas * columnas; primera += 7) {
                const m = respaldoSinAdivinar(filas, columnas, minas, primera);
                expect(m, `${filas}×${columnas} desde ${primera}`).toHaveLength(minas);
                expect(new Set(m).size).toBe(minas);
                for (const z of [primera, ...vecinos(filas, columnas, primera)]) expect(m).not.toContain(z);
                expect(resolver(filas, columnas, m, primera), `${filas}×${columnas} desde ${primera}`).toBe(true);
            }
        }
    });
});
