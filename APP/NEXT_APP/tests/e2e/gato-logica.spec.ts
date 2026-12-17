import { expect, test } from "@playwright/test";
import {
    elegirJugada, esEstadoGato, jugar, legales, nuevaPartida, proximaEnDesaparecer, repetir, resultado, type EstadoGato, type Ficha, type ModoGato,
} from "../../src/modules/juegos/gato/motor";

/** La persona juega con X y el bot con O. */
const PERSONA: Ficha = "X", BOT: Ficha = "O";
const partida = (modo: ModoGato, empieza: Ficha, jugadas: number[]) => jugadas.reduce(jugar, nuevaPartida(modo, empieza));
/** Un azar que devuelve los valores dados en orden (y después repite el último). */
const azarFijo = (...v: number[]) => { let i = 0; return () => v[Math.min(i++, v.length - 1)]; };

test.describe("gato: reglas", () => {
    test("tres en línea gana y marca la línea; el tablero lleno sin línea es empate", () => {
        const g = partida("clasico", "X", [0, 3, 1, 4, 2]);
        expect(resultado(g)).toEqual({ fin: true, ganador: "X", linea: [0, 1, 2] });
        const e = partida("clasico", "X", [0, 1, 2, 4, 3, 5, 7, 6, 8]);
        expect(resultado(e)).toEqual({ fin: true, ganador: null });
        expect(resultado(nuevaPartida("clasico", "O"))).toEqual({ fin: false });
    });

    test("jugar en una casilla ocupada, o con la partida terminada, lanza", () => {
        const g = partida("clasico", "X", [4]);
        expect(() => jugar(g, 4)).toThrow();
        expect(() => jugar(g, 9)).toThrow();
        expect(() => jugar(partida("clasico", "X", [0, 3, 1, 4, 2]), 8)).toThrow();
        expect(legales(g)).toEqual([0, 1, 2, 3, 5, 6, 7, 8]);
    });

    test("en infinito, la cuarta ficha borra la más antigua del que juega, y se ve antes cuál se va", () => {
        let g = partida("infinito", "X", [0, 4, 8, 2, 1]);
        // X tiene 0, 8 y 1: la próxima que ponga borra la 0.
        expect(proximaEnDesaparecer(g, "X")).toBe(0);
        expect(proximaEnDesaparecer(g, "O")).toBeNull();
        g = jugar(g, 6);           // O pone su tercera (4, 2, 6): ganó con la diagonal 2-4-6
        expect(resultado(g)).toEqual({ fin: true, ganador: "O", linea: [2, 4, 6] });

        let h = partida("infinito", "X", [0, 4, 8, 2, 1, 5]);
        expect(proximaEnDesaparecer(h, "O")).toBe(4);
        h = jugar(h, 7);           // X pone su cuarta: se va la 0
        expect(h.casillas[0]).toBeNull();
        expect(h.casillas[7]).toBe("X");
        expect(h.casillas.filter((c) => c === "X")).toHaveLength(3);
        expect(proximaEnDesaparecer(h, "X")).toBe(8);
    });

    test("en infinito, la misma posición con el mismo jugador por mover tres veces es empate", () => {
        // X da vueltas por 0, 1, 5, 6 y O por 2, 3, 7, 8: ningún trío de esos es una línea.
        const vuelta = [6, 8, 0, 2, 1, 3, 5, 7];
        const jugadas = [0, 2, 1, 3, 5, 7, ...vuelta, ...vuelta];
        const antes = partida("infinito", "X", jugadas.slice(0, -1));
        expect(resultado(antes)).toEqual({ fin: false });
        expect(resultado(jugar(antes, jugadas.at(-1)!))).toEqual({ fin: true, ganador: null });
    });

    test("esEstadoGato acepta una partida real y rechaza basura", () => {
        expect(esEstadoGato(partida("infinito", "O", [4, 0, 8]))).toBe(true);
        expect(esEstadoGato(JSON.parse(JSON.stringify(partida("clasico", "X", [4, 0]))))).toBe(true);
        for (const malo of [null, 3, "x", {}, { modo: "clasico", casillas: [], turno: "X", orden: [], vistas: {} },
            { ...nuevaPartida("clasico", "X"), turno: "Z" }, { ...nuevaPartida("clasico", "X"), modo: "otro" },
            { ...partida("clasico", "X", [4]), orden: [5] }, { ...nuevaPartida("clasico", "X"), vistas: { a: "b" } }]) {
            expect(esEstadoGato(malo), JSON.stringify(malo)).toBe(false);
        }
    });
});

test.describe("gato: el bot", () => {
    test("imbatible en clásico no pierde contra ninguna secuencia, empiece quien empiece", () => {
        let partidas = 0;
        const recorrer = (e: EstadoGato) => {
            const r = resultado(e);
            if (r.fin) {
                partidas++;
                expect(r.ganador, e.orden.join(",")).not.toBe(PERSONA);
                return;
            }
            if (e.turno === BOT) recorrer(jugar(e, elegirJugada(e, "imbatible", () => 0.5)));
            else for (const c of legales(e)) recorrer(jugar(e, c));
        };
        recorrer(nuevaPartida("clasico", PERSONA));
        recorrer(nuevaPartida("clasico", BOT));
        expect(partidas).toBeGreaterThan(100);
    });

    test("gana cuando puede en una y si no, bloquea la amenaza (imbatible y medio, en ambos modos)", () => {
        for (const modo of ["clasico", "infinito"] as const) {
            for (const nivel of ["imbatible", "medio"] as const) {
                // O O _ / X X _ / X _ _ — juega O: gana en 2 (y además X amenazaba en 5).
                const gana = partida(modo, "X", [3, 0, 4, 1, 6]);
                expect(elegirJugada(gana, nivel, () => 0.5), `${modo} ${nivel} gana`).toBe(2);
                // X X _ / _ O _ / _ _ _ — juega O: bloquea en 2.
                const bloquea = partida(modo, "X", [0, 4, 1]);
                expect(elegirJugada(bloquea, nivel, () => 0.5), `${modo} ${nivel} bloquea`).toBe(2);
            }
        }
    });

    test("fácil no elige una jugada que pierde de inmediato, salvo cuando cae en su 30 % de errores", () => {
        const g = partida("clasico", "X", [0, 4, 1]);   // solo la 2 no pierde
        expect(elegirJugada(g, "facil", azarFijo(0.5, 0.99))).toBe(2);
        expect(elegirJugada(g, "facil", azarFijo(0.31, 0.0))).toBe(2);
        // En el 30 %, cualquier casilla libre.
        expect(elegirJugada(g, "facil", azarFijo(0.1, 0.99))).toBe(8);
        // Sin peligro, elige al azar entre todas.
        const libre = nuevaPartida("clasico", "O");
        expect(legales(libre)).toContain(elegirJugada(libre, "facil", azarFijo(0.9, 0.6)));
    });

    test("imbatible informa la mejor jugada de cada profundidad terminada, y desde la segunda ya bloquea", () => {
        // X en 2 y 5 amenaza la columna 2-5-8: si el tiempo se acaba, la última respuesta parcial tiene que bloquear.
        const e = partida("clasico", PERSONA, [2, 4, 5]);
        const informes: [number, number][] = [];
        expect(elegirJugada(e, "imbatible", () => 0.5, (c, p) => informes.push([c, p]))).toBe(8);
        const profundidades = informes.map(([, p]) => p);
        expect(profundidades.length).toBeGreaterThan(1);
        expect(profundidades).toEqual([...profundidades].sort((a, b) => a - b));
        expect(informes.filter(([, p]) => p >= 2).every(([c]) => c === 8)).toBe(true);
    });

    test("repetir rehace miles de jugadas de infinito en una pasada, igual que jugarlas una por una", () => {
        let semilla = 11;
        const azar = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647);
        let e = nuevaPartida("infinito", PERSONA);
        const lista: number[] = [];
        while (lista.length < 2000) {
            const sigue = legales(e).filter((c) => !resultado(jugar(e, c)).fin);
            expect(sigue.length, `jugada ${lista.length}`).toBeGreaterThan(0);
            const c = sigue[Math.floor(azar() * sigue.length)];
            e = jugar(e, c);
            lista.push(c);
        }
        const t0 = performance.now();
        const r = repetir("infinito", PERSONA, lista);
        expect(performance.now() - t0).toBeLessThan(60);
        expect(r).toEqual(e);
        expect(() => repetir("infinito", PERSONA, [...lista, lista.at(-1)!])).toThrow();
        expect(() => repetir("clasico", PERSONA, [0, 3, 1, 4, 2, 5])).toThrow();
    });

    test("en infinito, imbatible contesta rápido desde cualquier momento de la partida", () => {
        for (const jugadas of [[], [4], [0, 4, 8, 2, 1, 5], [0, 2, 1, 3, 5, 7, 6]]) {
            const e = partida("infinito", jugadas.length % 2 === 0 ? "O" : "X", jugadas);
            const t0 = performance.now();
            const c = elegirJugada(e, "imbatible", () => 0.5);
            expect(performance.now() - t0, jugadas.join(",")).toBeLessThan(1200);
            expect(legales(e)).toContain(c);
        }
    });
});
