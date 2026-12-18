import { expect, test } from "@playwright/test";
import { azarCon } from "../../src/modules/juegos/comun/azar";
import { aplicar, buscar, debePasar, esPartidaReversi, inicial, jugadas, NIVELES_REVERSI, PASAR, resultado, tableroDe, volteos } from "../../src/modules/juegos/reversi/motor";

const c = (n: string) => (8 - Number(n[1])) * 8 + (n.charCodeAt(0) - 97);

test.describe("reversi: motor", () => {
    test("inicio: cuatro fichas y las negras tienen cuatro jugadas", () => {
        const e = inicial();
        expect(e.tablero.filter(Boolean)).toHaveLength(4);
        expect(e.turno).toBe(1);
        expect(jugadas(e).sort((a, b) => a - b)).toEqual([c("e6"), c("f5"), c("c4"), c("d3")].sort((a, b) => a - b));
        const tras = aplicar(e, c("d3"));
        expect(tras.tablero[c("d4")]).toBe(1);
        expect(tras.turno).toBe(2);
    });

    test("voltea en las ocho direcciones a la vez", () => {
        const e = tableroDe([
            "n..n..n.",
            ".b.b.b..",
            "..bbb...",
            "nbb.bbn.",
            "..bbb...",
            ".b.b.b..",
            "n..n..n.",
            "........",
        ], 1);
        expect(volteos(e, c("d5")).length).toBe(16);
        const tras = aplicar(e, c("d5"));
        expect(tras.tablero.filter((x) => x === 2)).toHaveLength(0);
    });

    test("sin jugadas se pasa; cuando nadie puede, termina", () => {
        const pasa = tableroDe([
            "nnnnnnnn",
            "nnnnnnnn",
            "nnnnnnnn",
            "nnnnnnnn",
            "nnnnnnnn",
            "nnnnnnnn",
            "nnnnnnb.",
            "nnnnnnn.",
        ], 2);
        // Las blancas no pueden jugar (h1 no encierra nada para ellas) pero las negras sí: pasan.
        expect(jugadas(pasa)).toEqual([]);
        expect(debePasar(pasa)).toBe(true);
        const tras = aplicar(pasa, PASAR);
        expect(tras.turno).toBe(1);
        expect(jugadas(tras).length).toBeGreaterThan(0);
        const lleno = tableroDe(["nnnnnnnn", "nnnnnnnn", "nnnnnnnn", "nnnnnnnn", "bbbbbbbb", "bbbbbbbb", "bbbbbbbb", "bbbbbbbn"], 2);
        expect(resultado(lleno)).toEqual({ fin: true, negras: 33, blancas: 31, ganador: 1 });
        // Quedan casillas, pero las blancas no tienen fichas: nadie puede jugar.
        expect(resultado(tableroDe(["nnnnnnnn", "nnnnnnnn", "........", "........", "........", "........", "........", "........"], 2)).fin).toBe(true);
    });

    test("el bot juega legal en los tres niveles y el difícil toma la esquina", () => {
        const azar = azarCon(9);
        let e = inicial();
        for (let k = 0; k < 24 && !resultado(e).fin; k++) {
            if (debePasar(e)) { e = aplicar(e, PASAR); continue; }
            const nivel = (["facil", "medio", "dificil"] as const)[k % 3];
            const j = buscar(e, { ...NIVELES_REVERSI[nivel], limiteMs: 250, azar });
            expect(jugadas(e)).toContain(j);
            e = aplicar(e, j);
        }
        // Sin un final forzado a la vista, el medio toma la esquina que se le ofrece.
        const esquina = tableroDe([
            "........",
            ".b......",
            "..b.....",
            "...bn...",
            "...bn...",
            "........",
            "........",
            "........",
        ], 1);
        for (const k of [0.1, 0.5, 0.9]) expect(buscar(esquina, { ...NIVELES_REVERSI.medio, azar: () => k })).toBe(c("a8"));
    });

    /** El valor exacto de una posición (para quien mueve), por búsqueda completa. */
    const exacto = (s: ReturnType<typeof inicial>, paso = false): number => {
        const js = jugadas(s);
        if (!js.length) {
            if (!paso) return -exacto({ ...s, turno: s.turno === 1 ? 2 : 1 }, true);
            const r = resultado(s);
            return s.turno === 1 ? r.negras - r.blancas : r.blancas - r.negras;
        }
        return Math.max(...js.map((j) => -exacto(aplicar(s, j))));
    };
    /** Finales a mano con `libres` casillas vacías, jugados al azar desde el inicio. */
    const finales = (libres: number, cuantos: number, semilla: number) => {
        const azar = azarCon(semilla), salida: ReturnType<typeof inicial>[] = [];
        for (let p = 0; p < cuantos * 3 && salida.length < cuantos; p++) {
            let s = inicial();
            while (s.tablero.filter((x) => !x).length > libres && !resultado(s).fin) {
                if (debePasar(s)) { s = aplicar(s, PASAR); continue; }
                const js = jugadas(s);
                s = aplicar(s, js[Math.floor(azar() * js.length)]);
            }
            if (!resultado(s).fin && !debePasar(s)) salida.push(s);
        }
        return salida;
    };

    test("sin límite de tiempo, el difícil juega el final perfecto", () => {
        test.setTimeout(120_000);
        const casos = finales(10, 4, 5);
        expect(casos.length).toBeGreaterThan(1);
        for (const s of casos) {
            const j = buscar(s, { ...NIVELES_REVERSI.dificil, limiteMs: 0 });
            expect(-exacto(aplicar(s, j))).toBe(exacto(s));
        }
    });

    test("con su presupuesto real, el difícil contesta a tiempo con una jugada legal", () => {
        // El tope del nivel (1,5 s) más un margen por la carga de la máquina; con 14 libres no alcanza a llegar al final.
        for (const libres of [10, 14, 20]) {
            for (const s of finales(libres, 2, 11)) {
                const t0 = Date.now();
                const j = buscar(s, { ...NIVELES_REVERSI.dificil, azar: azarCon(1) });
                const ms = Date.now() - t0;
                expect(jugadas(s), `${libres} libres`).toContain(j);
                expect(ms, `${libres} libres`).toBeLessThan(NIVELES_REVERSI.dificil.limiteMs! + 600);
            }
        }
    });

    test("el nivel medio se equivoca a propósito, pero nunca más que su ruido", () => {
        // Con 4 casillas libres la búsqueda del medio (profundidad 4) llega al final: sus puntajes deben ser exactos, y
        // una jugada podada (una cota, no un valor) no puede pasar por «cercana a la mejor».
        const exacto = (s: ReturnType<typeof inicial>, paso = false): number => {
            const js = jugadas(s);
            if (!js.length) {
                if (!paso) return -exacto({ ...s, turno: s.turno === 1 ? 2 : 1 }, true);
                const r = resultado(s);
                return s.turno === 1 ? r.negras - r.blancas : r.blancas - r.negras;
            }
            return Math.max(...js.map((j) => -exacto(aplicar(s, j))));
        };
        let probadas = 0;
        for (let semilla = 1; semilla <= 400; semilla++) {
            const azar = azarCon(semilla);
            let s = inicial();
            while (s.tablero.filter((x) => !x).length > 4 && !resultado(s).fin) {
                if (debePasar(s)) { s = aplicar(s, PASAR); continue; }
                const js = jugadas(s);
                s = aplicar(s, js[Math.floor(azar() * js.length)]);
            }
            if (resultado(s).fin || debePasar(s) || jugadas(s).length < 2) continue;
            const valores = new Map(jugadas(s).map((j) => [j, -exacto(aplicar(s, j))]));
            const mejor = Math.max(...valores.values());
            for (const k of [0.5, 0.99]) {
                const j = buscar(s, { ...NIVELES_REVERSI.medio, limiteMs: 5000, azar: () => k });
                expect(valores.get(j)!, `semilla ${semilla}, azar ${k}`).toBeGreaterThanOrEqual(mejor - NIVELES_REVERSI.medio.ruido!);
            }
            probadas++;
        }
        expect(probadas).toBeGreaterThan(100);
    });

    test("el validador rehace la partida y rechaza jugadas ilegales", () => {
        let e = inicial();
        const hechas: number[] = [];
        for (let k = 0; k < 8; k++) { const j = jugadas(e)[0]; hechas.push(j); e = aplicar(e, j); }
        expect(esPartidaReversi(hechas)).toBe(true);
        expect(esPartidaReversi([c("a1")])).toBe(false);
        expect(esPartidaReversi([PASAR])).toBe(false);
        expect(esPartidaReversi("x")).toBe(false);
    });
});
