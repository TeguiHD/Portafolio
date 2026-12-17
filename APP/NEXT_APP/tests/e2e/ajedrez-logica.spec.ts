import { expect, test } from "@playwright/test";
import { elegirCandidata, NIVELES_AJEDREZ, type NivelAjedrez } from "../../src/modules/juegos/ajedrez/niveles";
import { leerInfo, leerMejor } from "../../src/modules/juegos/ajedrez/uci";
import { crearMotor, PESO_MOTOR_MB, RUTA_MOTOR, type TrabajadorUci } from "../../src/modules/juegos/ajedrez/motor";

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

test.describe("ajedrez: lo que dice Stockfish", () => {
    test("leerInfo entiende puntaje en centipeones, mate negativo y multipv; sin pv o con cota, nada", () => {
        expect(leerInfo("info depth 14 seldepth 19 multipv 1 score cp 31 nodes 182839 nps 1218926 hashfull 64 tbhits 0 time 150 pv e2e4 e7e5 g1f3 b8c6"))
            .toEqual({ multipv: 1, profundidad: 14, cp: 31, jugada: "e2e4" });
        expect(leerInfo("info depth 22 seldepth 30 multipv 1 score mate -3 nodes 1234 nps 100 hashfull 0 tbhits 0 time 12 pv h7h6 d8h4"))
            .toEqual({ multipv: 1, profundidad: 22, mate: -3, jugada: "h7h6" });
        expect(leerInfo("info depth 10 seldepth 12 multipv 3 score cp -48 wdl 50 900 50 nodes 9000 nps 300000 hashfull 3 tbhits 0 time 30 pv d7d5 e4d5"))
            .toEqual({ multipv: 3, profundidad: 10, cp: -48, jugada: "d7d5" });
        expect(leerInfo("info depth 8 score cp 12 nodes 10 pv e7e8q")).toEqual({ multipv: 1, profundidad: 8, cp: 12, jugada: "e7e8q" });
        expect(leerInfo("info depth 1 currmove e2e4 currmovenumber 1")).toBeNull();
        expect(leerInfo("info string NNUE evaluation using nn-37f18f62d772.nnue enabled")).toBeNull();
        expect(leerInfo("info depth 0 score mate 0")).toBeNull();
        expect(leerInfo("info depth 15 seldepth 20 multipv 1 score cp 25 lowerbound nodes 100 pv e2e4")).toBeNull();
        expect(leerInfo("bestmove e2e4")).toBeNull();
    });

    test("leerMejor saca la jugada, con o sin ponder; sin jugada, nada", () => {
        expect(leerMejor("bestmove e2e4 ponder e7e5")).toBe("e2e4");
        expect(leerMejor("bestmove e7e8q")).toBe("e7e8q");
        expect(leerMejor("bestmove (none)")).toBeNull();
        expect(leerMejor("info depth 1 score cp 0 pv e2e4")).toBeNull();
    });
});

test.describe("ajedrez: niveles", () => {
    const candidatas = [
        { jugada: "e2e4", cp: 50 }, { jugada: "d2d4", cp: 40 }, { jugada: "g1f3", cp: 30 }, { jugada: "c2c4", cp: 20 },
        { jugada: "a2a3", cp: -10 }, { jugada: "h2h4", cp: -60 }, { jugada: "f2f3", cp: -300 }, { jugada: "g2g4", cp: -350 },
    ];

    test("principiante a veces elige una jugada peor por más de 200 cp, y nunca una que no esté en la lista", () => {
        const azar = azarFijo(7);
        const elegidas = Array.from({ length: 300 }, () => elegirCandidata(candidatas, "principiante", azar));
        const cp = new Map(candidatas.map((c) => [c.jugada, c.cp]));
        expect(elegidas.every((j) => cp.has(j))).toBe(true);
        expect(elegidas.filter((j) => cp.get(j)! < 50 - 200).length).toBeGreaterThan(10);
        expect(elegidas.filter((j) => j === "e2e4").length).toBeGreaterThan(20);
    });

    test("aficionado se equivoca menos que principiante", () => {
        const malas = (nivel: NivelAjedrez) => {
            const azar = azarFijo(11);
            return Array.from({ length: 400 }, () => elegirCandidata(candidatas, nivel, azar)).filter((j) => j === "f2f3" || j === "g2g4").length;
        };
        expect(malas("aficionado")).toBeLessThan(malas("principiante"));
    });

    test("club y los niveles de arriba usan la fuerza del motor, no candidatas", () => {
        for (const nivel of ["club", "experto", "maestro"] as const) {
            expect(NIVELES_AJEDREZ[nivel].multipv, nivel).toBeUndefined();
            expect((NIVELES_AJEDREZ[nivel].elo ?? 0) >= 1320 || NIVELES_AJEDREZ[nivel].skill !== undefined, nivel).toBe(true);
            expect(elegirCandidata(candidatas, nivel), nivel).toBe("e2e4");
        }
        for (const nivel of ["principiante", "aficionado"] as const) expect(NIVELES_AJEDREZ[nivel].multipv, nivel).toBeGreaterThan(1);
        expect(() => elegirCandidata([], "club")).toThrow();
    });
});

/** Un Stockfish de mentira: contesta el protocolo UCI y anota lo que recibe. */
class StockfishFalso implements TrabajadorUci {
    recibidos: string[] = [];
    terminado = false;
    oyentes = new Map<string, ((e: { data?: unknown }) => void)[]>();
    constructor(public url: string, private lineas: (go: string) => string[], private mudo = false) {}
    addEventListener(t: string, f: (e: { data?: unknown }) => void) { this.oyentes.set(t, [...(this.oyentes.get(t) ?? []), f]); }
    removeEventListener(t: string, f: (e: { data?: unknown }) => void) { this.oyentes.set(t, (this.oyentes.get(t) ?? []).filter((x) => x !== f)); }
    emitir(t: string, data?: unknown) { for (const f of this.oyentes.get(t) ?? []) f({ data }); }
    terminate() { this.terminado = true; }
    postMessage(m: string) {
        this.recibidos.push(m);
        if (this.mudo) return;
        const responder = (...ls: string[]) => setTimeout(() => ls.forEach((l) => this.emitir("message", l)), 5);
        if (m === "uci") responder("id name Stockfish 19", "option name MultiPV type spin default 1 min 1 max 256", "uciok");
        else if (m === "isready") responder("readyok");
        else if (m.startsWith("go")) responder(...this.lineas(m));
    }
}

const FEN = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";

test.describe("ajedrez: el motor en su Worker", () => {
    test("la ruta lleva la versión y el peso está medido", () => {
        expect(RUTA_MOTOR).toMatch(/^\/motores\/stockfish-\d+\.\d+\.\d+\/$/);
        expect(PESO_MOTOR_MB).toBeGreaterThan(0.5);
        expect(PESO_MOTOR_MB).toBeLessThan(5);
    });

    test("club fija la fuerza por Elo y juega lo que dice bestmove; la pista va a fuerza completa por un segundo", async () => {
        let falso!: StockfishFalso;
        const motor = crearMotor(RUTA_MOTOR, {
            fabrica: (url) => (falso = new StockfishFalso(url, () => ["info depth 5 multipv 1 score cp 20 pv e7e5 g1f3", "bestmove e7e5 ponder g1f3"])),
        });
        await motor.listo;
        expect(falso.url).toBe(`${RUTA_MOTOR}stockfish-19-lite-single.js`);
        expect(await motor.jugada(FEN, "club")).toBe("e7e5");
        const tras = falso.recibidos.slice(falso.recibidos.indexOf("isready") + 1);
        expect(tras).toEqual(expect.arrayContaining([
            "setoption name MultiPV value 1", "setoption name UCI_LimitStrength value true", `setoption name UCI_Elo value ${NIVELES_AJEDREZ.club.elo}`,
            `position fen ${FEN}`, `go movetime ${NIVELES_AJEDREZ.club.movetimeMs}`,
        ]));
        falso.recibidos = [];
        expect(await motor.pista(FEN)).toBe("e7e5");
        expect(falso.recibidos).toEqual(expect.arrayContaining(["setoption name UCI_LimitStrength value false", "go movetime 1000"]));
        motor.cerrar();
        expect(falso.terminado).toBe(true);
    });

    test("principiante pide varias candidatas y elige entre las de la última profundidad", async () => {
        let falso!: StockfishFalso;
        const motor = crearMotor(RUTA_MOTOR, {
            azar: () => 0.999,
            fabrica: (url) => (falso = new StockfishFalso(url, () => [
                "info depth 1 multipv 1 score cp 10 pv a7a6", "info depth 1 multipv 2 score cp 5 pv h7h6",
                "info depth 6 multipv 1 score cp 30 pv e7e5", "info depth 6 multipv 2 score cp 20 pv c7c5", "info depth 6 multipv 3 score mate -2 pv f7f6",
                "bestmove e7e5",
            ])),
        });
        const j = await motor.jugada(FEN, "principiante");
        expect(falso.recibidos).toContain(`setoption name MultiPV value ${NIVELES_AJEDREZ.principiante.multipv}`);
        expect(["e7e5", "c7c5", "f7f6"]).toContain(j);
        motor.cerrar();
    });

    test("dos pedidos seguidos se atienden en orden, uno a la vez", async () => {
        let n = 0;
        let falso!: StockfishFalso;
        const motor = crearMotor(RUTA_MOTOR, { fabrica: (url) => (falso = new StockfishFalso(url, () => [`bestmove ${++n === 1 ? "e7e5" : "d7d5"}`])) });
        const [a, b] = await Promise.all([motor.jugada(FEN, "maestro"), motor.jugada(FEN, "experto")]);
        expect([a, b]).toEqual(["e7e5", "d7d5"]);
        expect(falso.recibidos.filter((m) => m.startsWith("go")).length).toBe(2);
        motor.cerrar();
    });

    test("si el Worker falla, listo y las jugadas se rechazan; si no contesta, se rechazan por tiempo", async () => {
        let falso!: StockfishFalso;
        const roto = crearMotor(RUTA_MOTOR, { fabrica: (url) => (falso = new StockfishFalso(url, () => [], true)), esperaMs: 200 });
        falso.emitir("error");
        await expect(roto.listo).rejects.toThrow();
        await expect(roto.jugada(FEN, "club")).rejects.toThrow();
        const mudo = crearMotor(RUTA_MOTOR, { fabrica: (url) => new StockfishFalso(url, () => [], true), esperaMs: 200 });
        await expect(mudo.listo).rejects.toThrow(/tiempo/);
    });

    test("si una búsqueda vence, el motor queda fuera: su respuesta tardía no se toma como la del pedido siguiente", async () => {
        let falso!: StockfishFalso;
        let n = 0;
        // La primera búsqueda no contesta a tiempo; la segunda contestaría d7d5.
        const motor = crearMotor(RUTA_MOTOR, { fabrica: (url) => (falso = new StockfishFalso(url, () => (++n === 1 ? [] : ["bestmove d7d5"]))), esperaMs: 100 });
        await motor.listo;
        await expect(motor.jugada(FEN, "club")).rejects.toThrow(/tiempo/);
        const segunda = motor.jugada(FEN, "club");
        await new Promise((r) => setTimeout(r, 0));
        falso.emitir("message", "bestmove e7e5"); // lo que por fin contesta la búsqueda vencida
        expect(await segunda.then((uci) => `jugó ${uci}`, () => "rechazada")).toBe("rechazada");
        expect(falso.terminado).toBe(true);
    });
});
