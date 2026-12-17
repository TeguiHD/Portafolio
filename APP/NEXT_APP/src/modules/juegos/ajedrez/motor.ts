/**
 * Stockfish en un Worker, del lado de la página. El Worker se carga desde el propio sitio (public/motores/, ver
 * scripts/stockfish.mjs) y su respuesta trae su propia CSP con 'wasm-unsafe-eval' (src/proxy.ts): la CSP de las páginas
 * no cambia.
 *
 * Los pedidos se atienden de a uno (el motor busca una posición a la vez). Si el Worker no carga o no contesta a tiempo,
 * la promesa se rechaza y quien juega usa una jugada de respaldo.
 */
import { elegirCandidata, NIVELES_AJEDREZ, type NivelAjedrez } from "./niveles";
import { leerInfo, leerMejor } from "./uci";

import { ARCHIVO_MOTOR } from "@/lib/stockfish";

export { ARCHIVO_MOTOR, RUTA_MOTOR, VERSION_STOCKFISH } from "@/lib/stockfish";
/** Lo que baja el Worker al empezar: el .js (28 KB) y el .wasm (1,85 MB). */
export const PESO_MOTOR_MB = 1.9;
/** La pista analiza a fuerza completa durante un segundo. */
const PISTA_MS = 1000;

/** Lo mínimo de un Worker que usa el motor (en las pruebas, uno de mentira). */
export interface TrabajadorUci {
    postMessage(m: string): void;
    addEventListener(t: "message" | "error", f: (e: { data?: unknown }) => void): void;
    removeEventListener(t: "message" | "error", f: (e: { data?: unknown }) => void): void;
    terminate(): void;
}

export interface Motor {
    listo: Promise<void>;
    /** La jugada del bot en UCI («e7e5», «e7e8q»). */
    jugada(fen: string, nivel: NivelAjedrez): Promise<string>;
    /** La mejor jugada a fuerza completa, para la pista. */
    pista(fen: string): Promise<string>;
    cerrar(): void;
}

export interface OpcionesMotor {
    fabrica?: (url: string) => TrabajadorUci;
    azar?: () => number;
    /** Cuánto esperar a que cargue, y la holgura sobre el tiempo de cada búsqueda. */
    esperaMs?: number;
}

const MATE = 100_000;

export function crearMotor(base: string, o: OpcionesMotor = {}): Motor {
    const espera = o.esperaMs ?? 20_000;
    const url = `${base}${ARCHIVO_MOTOR}`;
    let w: TrabajadorUci | null = null;
    let roto: Error | null = null;
    const oyentes = new Set<(linea: string) => void>();
    const fallas = new Set<(e: Error) => void>();

    const caer = (e: Error) => {
        if (roto) return;
        roto = e;
        for (const f of fallas) f(e);
        w?.terminate();
    };
    try {
        w = o.fabrica ? o.fabrica(url) : (new Worker(url) as unknown as TrabajadorUci);
        w.addEventListener("message", (e) => { if (typeof e.data === "string") for (const f of [...oyentes]) f(e.data); });
        w.addEventListener("error", () => caer(new Error("El motor no cargó")));
    } catch {
        roto = new Error("No se pudo crear el Worker del motor");
    }

    /** Manda comandos y espera la primera línea que cumpla `fin`, o se rinde a los `ms`. */
    const esperar = <T>(comandos: string[], leer: (linea: string) => T | undefined, ms: number, alLinea?: (l: string) => void) =>
        new Promise<T>((resolver, rechazar) => {
            if (roto || !w) return rechazar(roto ?? new Error("Sin motor"));
            const limpiar = () => { clearTimeout(reloj); oyentes.delete(oir); fallas.delete(fallar); };
            const oir = (l: string) => {
                alLinea?.(l);
                const v = leer(l);
                if (v !== undefined) { limpiar(); resolver(v); }
            };
            const fallar = (e: Error) => { limpiar(); rechazar(e); };
            // Vencido, el motor queda fuera: su respuesta tardía no debe tomarse como la del pedido siguiente.
            const reloj = setTimeout(() => { limpiar(); caer(new Error("El motor no respondió a tiempo")); rechazar(roto!); }, ms);
            oyentes.add(oir);
            fallas.add(fallar);
            for (const c of comandos) w.postMessage(c);
        });

    const listo = esperar(["uci"], (l) => (l === "uciok" ? true : undefined), espera)
        .then(() => esperar(["isready"], (l) => (l === "readyok" ? true : undefined), espera))
        .then(() => undefined);
    listo.catch(() => {});

    // Ajustes ya enviados: solo se manda lo que cambia.
    const ajustes = new Map<string, string>();
    const fijar = (nombre: string, valor: string | number) => {
        if (ajustes.get(nombre) === String(valor)) return [];
        ajustes.set(nombre, String(valor));
        return [`setoption name ${nombre} value ${valor}`];
    };

    let cola: Promise<unknown> = listo;
    const enCola = <T>(tarea: () => Promise<T>): Promise<T> => {
        const p = cola.then(tarea);
        cola = p.catch(() => {});
        return p;
    };

    const buscar = (fen: string, opciones: string[], ms: number, multipv: number) => {
        // La última línea de cada variante, de la profundidad más alta que llegó completa.
        const ultimas = new Map<number, { profundidad: number; cp: number; jugada: string }>();
        const alLinea = (l: string) => {
            const i = leerInfo(l);
            if (!i || i.multipv > multipv) return;
            const cp = i.cp ?? (i.mate! > 0 ? MATE - i.mate! : -MATE - i.mate!);
            ultimas.set(i.multipv, { profundidad: i.profundidad, cp, jugada: i.jugada });
        };
        return esperar([...opciones, `position fen ${fen}`, `go movetime ${ms}`], (l) => (l.startsWith("bestmove") ? leerMejor(l) : undefined), ms + espera, alLinea)
            .then((mejor) => {
                if (!mejor) throw new Error("El motor no encontró jugada");
                return { mejor, ultimas };
            });
    };

    return {
        listo,
        jugada: (fen, nivel) => enCola(async () => {
            const n = NIVELES_AJEDREZ[nivel];
            const multipv = n.multipv ?? 1;
            const opciones = [
                ...fijar("MultiPV", multipv),
                ...fijar("UCI_LimitStrength", n.elo ? "true" : "false"),
                ...(n.elo ? fijar("UCI_Elo", n.elo) : []),
                ...fijar("Skill Level", n.skill ?? 20),
            ];
            const { mejor, ultimas } = await buscar(fen, opciones, n.movetimeMs, multipv);
            if (multipv === 1) return mejor;
            const tope = Math.max(...[...ultimas.values()].map((u) => u.profundidad));
            const candidatas = [...ultimas.values()].filter((u) => u.profundidad >= tope - 1);
            return candidatas.length ? elegirCandidata(candidatas, nivel, o.azar) : mejor;
        }),
        pista: (fen) => enCola(async () => {
            const opciones = [...fijar("MultiPV", 1), ...fijar("UCI_LimitStrength", "false"), ...fijar("Skill Level", 20)];
            return (await buscar(fen, opciones, PISTA_MS, 1)).mejor;
        }),
        cerrar: () => {
            caer(new Error("Motor cerrado"));
            oyentes.clear();
        },
    };
}
