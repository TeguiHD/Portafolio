import { expect, test } from "@playwright/test";
import { azarCon } from "../../src/modules/juegos/comun/azar";
import { aplicar, buscar, esPartidaDamas, inicial, jugadas, jugadasCanonicas, LIMITE_SIN_AVANCE, NIVELES_DAMAS, resultado, tableroDe, type EstadoDamas, type Jugada } from "../../src/modules/juegos/damas/motor";

/** Casilla por coordenada: a1 abajo a la izquierda (lado de quien juega con las claras). */
const c = (n: string) => (8 - Number(n[1])) * 8 + (n.charCodeAt(0) - 97);
/**
 * Partidas legales armadas al azar (con semilla) que duran: se evita dejar piezas para que el rival coma, y con damas en
 * juego se prefieren sus jugadas sin comer, que no cuentan como avance. Con `alargar`, antes del empate se avanza
 * (mover un peón o comer) si se puede.
 */
function partidaAlAzar(semilla: number, tope: number, alargar: boolean): { js: Jugada[]; e: EstadoDamas } {
    const r = azarCon(semilla);
    let e = inicial("b");
    const js: Jugada[] = [];
    while (js.length < tope && !resultado(e).fin) {
        const ls = jugadas(e);
        const dama = (j: Jugada) => e.tablero[j.camino[0]!] === "B" || e.tablero[j.camino[0]!] === "N";
        const segura = (j: Jugada) => !jugadas(aplicar(e, j)).some((k) => k.capturas.length);
        const primera = (...grupos: Jugada[][]) => grupos.find((g) => g.length) ?? ls;
        const seguras = ls.filter(segura);
        const quietas = seguras.filter((j) => !j.capturas.length && dama(j));
        const avanzan = seguras.filter((j) => j.capturas.length || !dama(j));
        const pool = alargar && e.sinAvance >= LIMITE_SIN_AVANCE - 10 ? primera(avanzan, quietas, seguras) : primera(quietas, seguras);
        const j = pool[Math.floor(r() * pool.length)]!;
        js.push(j);
        e = aplicar(e, j);
    }
    return { js, e };
}

const caminos = (js: Jugada[]) => js.map((j) => j.camino.map((i) => String.fromCharCode(97 + (i % 8)) + (8 - Math.floor(i / 8))).join("-")).sort();

test.describe("damas: motor", () => {
    test("posición inicial: 12 por lado en casillas oscuras y 7 jugadas de apertura", () => {
        const e = inicial("b");
        expect(e.tablero.filter((p) => p === "b")).toHaveLength(12);
        expect(e.tablero.filter((p) => p === "n")).toHaveLength(12);
        e.tablero.forEach((p, i) => { if (p) expect((Math.floor(i / 8) + (i % 8)) % 2).toBe(1); });
        expect(jugadas(e)).toHaveLength(7);
        expect(jugadas(inicial("n"))).toHaveLength(7);
    });

    test("comer es obligatorio", () => {
        const e = tableroDe([
            "........",
            "........",
            "........",
            "........",
            "...n....",
            "....b...",
            "........",
            "b.......",
        ], "b");
        expect(caminos(jugadas(e))).toEqual(["e3-c5"]);
    });

    test("hay que tomar la secuencia que más come", () => {
        const e = tableroDe([
            "........",
            "........",
            ".n......",
            "........",
            "...n.n..",
            "....b...",
            "........",
            "........",
        ], "b");
        // Por d4 sigue a b6 (dos piezas); por f4 come una sola.
        expect(caminos(jugadas(e))).toEqual(["e3-c5-a7"]);
        const tras = aplicar(e, jugadas(e)[0]);
        expect(tras.tablero.filter((p) => p === "n")).toHaveLength(1);
        expect(tras.turno).toBe("n");
    });

    test("el peón no come hacia atrás; la dama sí, y vuela", () => {
        const peon = tableroDe(["........", "........", "........", "........", "........", "....b...", "...n....", "........"], "b");
        expect(jugadas(peon).every((j) => j.capturas.length === 0)).toBe(true);
        const vuela = tableroDe([
            ".B......",
            "........",
            "........",
            "....n...",
            "........",
            "........",
            "........",
            "........",
        ], "b");
        // La dama de b8 salta la ficha de e5 desde lejos y puede caer en f4, g3 o h2.
        expect(caminos(jugadas(vuela))).toEqual(["b8-f4", "b8-g3", "b8-h2"]);
    });

    test("una pieza comida no se salta dos veces ni deja pasar", () => {
        const e = tableroDe([
            "........",
            "........",
            "...n.n..",
            "........",
            "...n.n..",
            "....B...",
            "........",
            "........",
        ], "b");
        const js = jugadas(e);
        expect(Math.max(...js.map((j) => j.capturas.length))).toBe(4);
        for (const j of js) expect(new Set(j.capturas).size).toBe(j.capturas.length);
    });

    test("corona al terminar en la última fila", () => {
        const e = tableroDe(["........", "b.......", "........", "........", "........", "........", "........", "n......."], "b");
        const j = jugadas(e).find((x) => x.camino[1] === c("b8"))!;
        expect(aplicar(e, j).tablero[c("b8")]).toBe("B");
    });

    test("sin jugadas pierde; 50 jugadas sin comer ni mover peones es empate", () => {
        const sinJugadas = tableroDe(["........", "........", "........", "........", "........", "........", "........", "n......."], "n");
        expect(resultado({ ...sinJugadas, tablero: sinJugadas.tablero.map((p) => (p === "n" ? "" : p)) })).toEqual({ fin: true, ganador: "b" });
        const damas = tableroDe([".B......", "........", "........", "........", "........", "........", "........", "......N."], "b");
        expect(resultado({ ...damas, sinAvance: 50 })).toEqual({ fin: true, ganador: null });
        expect(resultado({ ...damas, sinAvance: 49 }).fin).toBe(false);
    });

    test("el bot devuelve una jugada legal en todos los niveles y ve una ganancia de material", () => {
        const azar = azarCon(3);
        let e = inicial("b");
        for (let k = 0; k < 20 && !resultado(e).fin; k++) {
            const nivel = (["facil", "medio", "dificil"] as const)[k % 3];
            const j = buscar(e, { ...NIVELES_DAMAS[nivel], limiteMs: 300, azar });
            expect(caminos(jugadas(e))).toContain(caminos([j])[0]);
            e = aplicar(e, j);
        }
        // Con una captura doble obligada, el bot la encuentra entera: c5 come d4 y después f2.
        const gana = tableroDe(["........", "........", "........", "..n.....", "...b....", "........", ".....b..", "........"], "n");
        const j = buscar(gana, { ...NIVELES_DAMAS.medio, azar });
        expect(j.capturas).toHaveLength(2);
    });

    test("el validador rehace la partida y rechaza jugadas ilegales", () => {
        let e = inicial("b");
        const hechas: Jugada[] = [];
        for (let k = 0; k < 6; k++) { const j = jugadas(e)[0]; hechas.push(j); e = aplicar(e, j); }
        expect(esPartidaDamas({ empieza: "b", jugadas: hechas })).toBe(true);
        expect(esPartidaDamas({ empieza: "b", jugadas: [{ camino: [c("a3"), c("a4")], capturas: [] }] })).toBe(false);
        expect(esPartidaDamas({ empieza: "x", jugadas: [] })).toBe(false);
    });

    test("el validador no acepta casillas escritas como texto ni campos sueltos", () => {
        const legal = jugadas(inicial("b"))[0];
        // ["40,33"] se lee igual que [40, 33] al unirlo con comas: antes pasaba y cambiaba el turno sin mover la pieza.
        expect(esPartidaDamas({ empieza: "b", jugadas: [{ camino: [legal.camino.join(",")], capturas: [] }] })).toBe(false);
        expect(esPartidaDamas({ empieza: "b", jugadas: [{ camino: legal.camino.map(String), capturas: [] }] })).toBe(false);
        expect(esPartidaDamas({ empieza: "b", jugadas: [{ camino: [...legal.camino, 1.5], capturas: [] }] })).toBe(false);
        expect(esPartidaDamas({ empieza: "b", jugadas: [null] })).toBe(false);
    });

    test("la partida se rehace con las jugadas legales del motor, no con lo guardado", () => {
        const e = inicial("b");
        const [j] = jugadas(e);
        const guardada = { camino: [...j.camino], capturas: [], extra: "<img>" } as unknown as Jugada;
        const canon = jugadasCanonicas("b", [guardada])!;
        expect(canon).toHaveLength(1);
        expect(canon[0]).toEqual(j);
        expect(canon[0]).not.toHaveProperty("extra");
        expect(jugadasCanonicas("b", [{ camino: [0, 1], capturas: [] }])).toBeNull();
    });

    test("después de un empate no se acepta ninguna jugada más", () => {
        let p: { js: Jugada[]; e: EstadoDamas } | null = null;
        for (let s = 1; s <= 300 && !p; s++) {
            const q = partidaAlAzar(s, 3000, false);
            const fin = resultado(q.e);
            if (fin.fin && fin.ganador === null) p = q;
        }
        expect(p, "alguna semilla llega al empate").not.toBeNull();
        expect(jugadasCanonicas("b", p!.js)).not.toBeNull();
        const otra = jugadas(p!.e)[0];
        expect(otra).toBeDefined();
        expect(jugadasCanonicas("b", [...p!.js, otra])).toBeNull();
    });

    test("una partida legal larga (más de 600 jugadas) se puede recuperar", () => {
        let js: Jugada[] | null = null;
        for (let s = 1; s <= 300 && !js; s++) {
            const q = partidaAlAzar(s, 700, true);
            if (q.js.length >= 700 && !resultado(q.e).fin) js = q.js;
        }
        expect(js, "alguna semilla pasa de 600 jugadas sin terminar").not.toBeNull();
        expect(jugadasCanonicas("b", js)).toHaveLength(700);
    });
});
