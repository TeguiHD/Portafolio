import { expect, test } from "@playwright/test";
import { almacenSeguro, anotarTiempo, formatoTiempo, guardarEstado, leerEstado, leerMarcador, mejorTiempo, sumarResultado, type Almacen } from "../../src/modules/juegos/comun/marcador";
import { pedirJugada, type CanalBot } from "../../src/modules/juegos/comun/bot";

/** Un localStorage de mentira sobre un Map; dos «pestañas» pueden compartir el mismo Map. */
function almacen(mapa = new Map<string, string>()): Almacen & { mapa: Map<string, string> } {
    return { mapa, getItem: (k) => mapa.get(k) ?? null, setItem: (k, v) => { mapa.set(k, v); } };
}

/** Un reloj que solo avanza cuando la prueba lo pide. */
function relojFalso() {
    let t = 0;
    const esperas: { hasta: number; listo: () => void }[] = [];
    const vaciar = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
    return {
        ahora: () => t,
        esperar: (ms: number) => new Promise<void>((listo) => { esperas.push({ hasta: t + ms, listo }); }),
        async avanzar(ms: number) {
            const fin = t + ms;
            for (;;) {
                esperas.sort((a, b) => a.hasta - b.hasta);
                const s = esperas[0];
                if (!s || s.hasta > fin) break;
                esperas.shift();
                t = s.hasta;
                s.listo();
                await vaciar();
            }
            t = fin;
            await vaciar();
        },
    };
}

/** Un Worker de mentira: guarda lo pedido y deja a la prueba contestar cuando quiera (con el id del pedido). */
function canalFalso() {
    const oyentes = new Set<(e: MessageEvent) => void>();
    const pedidos: { id?: number }[] = [];
    const canal: CanalBot = {
        postMessage: (m) => { pedidos.push(m as { id?: number }); },
        addEventListener: (_t, f) => { oyentes.add(f); },
        removeEventListener: (_t, f) => { oyentes.delete(f); },
    };
    const responder = (datos: Record<string, unknown>) => {
        const id = pedidos.at(-1)?.id;
        for (const f of [...oyentes]) f({ data: { ...datos, id } } as MessageEvent);
    };
    return { canal, pedidos, responder, oyentes };
}

test.describe("marcador", () => {
    test("sumar tres resultados da uno de cada uno en su clave, sin tocar las demás", () => {
        const a = almacen();
        sumarResultado(a, "gato", "infinito:medio", "ganada");
        sumarResultado(a, "gato", "clasico:facil", "ganada");
        sumarResultado(a, "gato", "clasico:facil", "perdida");
        const final = sumarResultado(a, "gato", "clasico:facil", "empate");
        expect(final).toEqual({ ganadas: 1, perdidas: 1, empates: 1 });
        expect(leerMarcador(a, "gato", "clasico:facil")).toEqual({ ganadas: 1, perdidas: 1, empates: 1 });
        expect(leerMarcador(a, "gato", "infinito:medio")).toEqual({ ganadas: 1, perdidas: 0, empates: 0 });
        expect(leerMarcador(a, "cuatro-en-linea", "facil")).toEqual({ ganadas: 0, perdidas: 0, empates: 0 });
        expect([...a.mapa.keys()]).toEqual(["juegos:gato:marcador"]);
    });

    test("dos pestañas que leyeron el marcador al abrir suman ambas partidas", () => {
        const comun = new Map<string, string>();
        const p1 = almacen(comun), p2 = almacen(comun);
        // Las dos abren y leen 0 a 0; cada una termina una partida.
        expect(leerMarcador(p1, "cuatro-en-linea", "medio").ganadas).toBe(0);
        expect(leerMarcador(p2, "cuatro-en-linea", "medio").ganadas).toBe(0);
        sumarResultado(p1, "cuatro-en-linea", "medio", "ganada");
        const despues = sumarResultado(p2, "cuatro-en-linea", "medio", "ganada");
        expect(despues.ganadas).toBe(2);
    });

    test("sin almacenamiento se juega igual y el marcador cuenta las partidas de esta visita", () => {
        const roto: Almacen = { getItem: () => { throw new Error("bloqueado"); }, setItem: () => { throw new Error("bloqueado"); } };
        expect(() => sumarResultado(roto, "gato", "clasico:facil", "ganada")).not.toThrow();
        sumarResultado(roto, "gato", "clasico:facil", "perdida");
        expect(sumarResultado(roto, "gato", "clasico:facil", "perdida")).toEqual({ ganadas: 1, perdidas: 2, empates: 0 });
        expect(leerMarcador(roto, "gato", "clasico:facil")).toEqual({ ganadas: 1, perdidas: 2, empates: 0 });
        expect(() => guardarEstado(roto, "gato", { a: 1 })).not.toThrow();
        expect(leerEstado(roto, "gato", (x): x is { a: number } => true)).toEqual({ a: 1 });
        // Sin localStorage del todo (almacenSeguro dio null), lo mismo.
        sumarResultado(null, "cuatro-en-linea", "medio", "empate");
        expect(sumarResultado(null, "cuatro-en-linea", "medio", "empate")).toEqual({ ganadas: 0, perdidas: 0, empates: 2 });
        expect(leerMarcador(null, "cuatro-en-linea", "medio")).toEqual({ ganadas: 0, perdidas: 0, empates: 2 });
    });

    test("con el espacio lleno se lee el marcador de antes y se le suman las partidas nuevas", () => {
        const mapa = new Map([["juegos:ajedrez:marcador", JSON.stringify({ v: 1, cuentas: { club: { ganadas: 3, perdidas: 1, empates: 0 } } })]]);
        const lleno = { getItem: (k: string) => mapa.get(k) ?? null, setItem: () => { throw new DOMException("lleno", "QuotaExceededError"); }, removeItem: () => {} };
        const a = almacenSeguro(() => lleno as unknown as Storage);
        expect(a).not.toBeNull();
        expect(leerMarcador(a, "ajedrez", "club").ganadas).toBe(3);
        sumarResultado(a, "ajedrez", "club", "ganada");
        expect(leerMarcador(a, "ajedrez", "club")).toEqual({ ganadas: 4, perdidas: 1, empates: 0 });
        expect(almacenSeguro(() => { throw new DOMException("cookies bloqueadas", "SecurityError"); })).toBeNull();
    });

    test("la partida guardada vuelve tal cual, y se descarta si está rota o tiene otra forma", () => {
        const a = almacen();
        const esNumeros = (x: unknown): x is { jugadas: number[] } =>
            typeof x === "object" && x !== null && Array.isArray((x as { jugadas?: unknown }).jugadas);
        guardarEstado(a, "cuatro-en-linea", { jugadas: [3, 3, 4] });
        expect(leerEstado(a, "cuatro-en-linea", esNumeros)).toEqual({ jugadas: [3, 3, 4] });
        a.mapa.set("juegos:cuatro-en-linea:partida", "{rota");
        expect(leerEstado(a, "cuatro-en-linea", esNumeros)).toBeNull();
        a.mapa.set("juegos:cuatro-en-linea:partida", JSON.stringify({ otra: true }));
        expect(leerEstado(a, "cuatro-en-linea", esNumeros)).toBeNull();
        // Un marcador con basura cuenta como vacío en esa clave.
        a.mapa.set("juegos:gato:marcador", JSON.stringify({ v: 1, cuentas: { "clasico:facil": { ganadas: "mucho" } } }));
        expect(leerMarcador(a, "gato", "clasico:facil")).toEqual({ ganadas: 0, perdidas: 0, empates: 0 });
    });
});

test.describe("pedir una jugada al bot", () => {
    const pedido = { posicion: { x: 1 }, nivel: "medio", limiteMs: 1000 };

    test("si el bot contesta a los 100 ms, la jugada se entrega recién a los 350", async () => {
        const reloj = relojFalso();
        const { canal, responder, oyentes } = canalFalso();
        let entregada: number | null = null, cuando = -1;
        void pedirJugada(canal, pedido, { respaldo: 0, reloj }).then((j) => { entregada = j; cuando = reloj.ahora(); });
        await reloj.avanzar(100);
        responder({ tipo: "final", jugada: 4 });
        await reloj.avanzar(200);
        expect(entregada).toBeNull();
        await reloj.avanzar(50);
        expect(entregada).toBe(4);
        expect(cuando).toBe(350);
        expect(oyentes.size).toBe(0);
    });

    test("si solo llegan parciales, al cumplirse el tiempo se usa la última", async () => {
        const reloj = relojFalso();
        const { canal, responder } = canalFalso();
        let entregada: number | null = null, cuando = -1;
        void pedirJugada(canal, pedido, { respaldo: 0, reloj }).then((j) => { entregada = j; cuando = reloj.ahora(); });
        await reloj.avanzar(200);
        responder({ tipo: "parcial", jugada: 2, profundidad: 1 });
        await reloj.avanzar(300);
        responder({ tipo: "parcial", jugada: 5, profundidad: 2 });
        await reloj.avanzar(499);
        expect(entregada).toBeNull();
        await reloj.avanzar(1);
        expect(entregada).toBe(5);
        expect(cuando).toBe(1000);
    });

    test("un bot mudo, o sin Worker, deja la jugada de respaldo al cumplirse el tiempo", async () => {
        for (const canal of [canalFalso().canal, null]) {
            const reloj = relojFalso();
            let entregada: number | null = null, cuando = -1;
            void pedirJugada(canal, pedido, { respaldo: 3, reloj }).then((j) => { entregada = j; cuando = reloj.ahora(); });
            await reloj.avanzar(999);
            expect(entregada).toBeNull();
            await reloj.avanzar(1);
            expect(entregada).toBe(3);
            expect(cuando).toBe(1000);
        }
    });

    test("una respuesta tardía de un pedido anterior no se toma como la del pedido nuevo", async () => {
        const reloj = relojFalso();
        const { canal, pedidos, oyentes } = canalFalso();
        let entregada: number | null = null;
        void pedirJugada(canal, pedido, { respaldo: 0, reloj }).then((j) => { entregada = j; });
        const idNuevo = pedidos.at(-1)?.id;
        expect(typeof idNuevo).toBe("number");
        for (const f of [...oyentes]) f({ data: { tipo: "final", jugada: 8, id: (idNuevo as number) - 1 } } as MessageEvent);
        await reloj.avanzar(1000);
        expect(entregada).toBe(0);
    });
});

test.describe("mejores tiempos", () => {
    test("el mejor tiempo solo baja, y por nivel", () => {
        const a = almacen();
        expect(mejorTiempo(a, "buscaminas", "principiante")).toBeNull();
        expect(anotarTiempo(a, "buscaminas", "principiante", 95)).toEqual({ mejor: 95, nuevo: true });
        expect(anotarTiempo(a, "buscaminas", "principiante", 120)).toEqual({ mejor: 95, nuevo: false });
        expect(anotarTiempo(a, "buscaminas", "principiante", 61)).toEqual({ mejor: 61, nuevo: true });
        expect(mejorTiempo(a, "buscaminas", "intermedio")).toBeNull();
        expect(mejorTiempo(a, "buscaminas", "principiante")).toBe(61);
        expect(JSON.parse(a.mapa.get("juegos:buscaminas:tiempos") ?? "{}")).toEqual({ v: 1, mejores: { principiante: 61 } });
    });

    test("un guardado roto o raro no cuenta", () => {
        const a = almacen(new Map([["juegos:sudoku:tiempos", "{roto"]]));
        expect(mejorTiempo(a, "sudoku", "facil")).toBeNull();
        a.mapa.set("juegos:sudoku:tiempos", JSON.stringify({ v: 1, mejores: { facil: -3, medio: "9", dificil: 4.5 } }));
        expect(mejorTiempo(a, "sudoku", "facil")).toBeNull();
        expect(mejorTiempo(a, "sudoku", "medio")).toBeNull();
        expect(mejorTiempo(a, "sudoku", "dificil")).toBeNull();
        expect(anotarTiempo(a, "sudoku", "facil", 300)).toEqual({ mejor: 300, nuevo: true });
    });

    test("formato m:ss y h:mm:ss", () => {
        expect(formatoTiempo(0)).toBe("0:00");
        expect(formatoTiempo(65)).toBe("1:05");
        expect(formatoTiempo(3599)).toBe("59:59");
        expect(formatoTiempo(3725)).toBe("1:02:05");
    });
});
