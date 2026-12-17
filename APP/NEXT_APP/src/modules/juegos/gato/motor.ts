/**
 * El Gato: reglas y bot, sin DOM. La persona juega con X y el bot con O; empieza quien se elija.
 *
 * Modos:
 * - clasico: el 3 × 3 de siempre.
 * - infinito: cada jugador tiene como máximo tres fichas; al poner la cuarta desaparece su ficha más antigua. Si la
 *   misma posición, con el mismo jugador por mover, se repite tres veces, es empate (con juego perfecto puede ciclar).
 *
 * Niveles: facil (al azar entre las jugadas que no pierden de inmediato, con un 30 % de errores), medio (minimax a dos
 * jugadas) e imbatible (minimax completo en clásico, donde nunca pierde; ocho jugadas en infinito, donde es el nivel más
 * fuerte pero no una garantía).
 */
export type Ficha = "X" | "O";
export type ModoGato = "clasico" | "infinito";
export type NivelGato = "facil" | "medio" | "imbatible";

export interface EstadoGato {
    modo: ModoGato;
    casillas: (Ficha | null)[];
    turno: Ficha;
    /** Las casillas ocupadas, de la ficha más antigua a la más nueva. */
    orden: number[];
    /** Cuántas veces se vio cada posición (solo en infinito, para el empate por repetición). */
    vistas: Record<string, number>;
}

export type ResultadoGato = { fin: false } | { fin: true; ganador: Ficha | null; linea?: [number, number, number] };

export const LINEAS: readonly [number, number, number][] = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6],
];

const otra = (f: Ficha): Ficha => (f === "X" ? "O" : "X");

export function nuevaPartida(modo: ModoGato, empieza: Ficha): EstadoGato {
    return { modo, casillas: Array<Ficha | null>(9).fill(null), turno: empieza, orden: [], vistas: {} };
}

function lineaGanadora(casillas: (Ficha | null)[]): { ficha: Ficha; linea: [number, number, number] } | null {
    for (const [a, b, c] of LINEAS) {
        const f = casillas[a];
        if (f && f === casillas[b] && f === casillas[c]) return { ficha: f, linea: [a, b, c] };
    }
    return null;
}

/** La posición como texto: quién mueve y las fichas de cada uno, de la más antigua a la más nueva. */
function clave(e: Pick<EstadoGato, "casillas" | "orden" | "turno">): string {
    const de = (f: Ficha) => e.orden.filter((c) => e.casillas[c] === f).join("");
    return `${e.turno}${de("X")}-${de("O")}`;
}

export function resultado(e: EstadoGato): ResultadoGato {
    const g = lineaGanadora(e.casillas);
    if (g) return { fin: true, ganador: g.ficha, linea: g.linea };
    if (e.modo === "clasico" && e.casillas.every((c) => c !== null)) return { fin: true, ganador: null };
    // Una posición llega a tres vistas recién al jugarse: basta mirar la actual.
    if (e.modo === "infinito" && (e.vistas[clave(e)] ?? 0) >= 3) return { fin: true, ganador: null };
    return { fin: false };
}

export function legales(e: EstadoGato): number[] {
    if (resultado(e).fin) return [];
    const libres: number[] = [];
    e.casillas.forEach((c, i) => { if (c === null) libres.push(i); });
    return libres;
}

/** En infinito, la ficha de `f` que se irá cuando vuelva a jugar (null si aún no tiene tres, o en clásico). */
export function proximaEnDesaparecer(e: Pick<EstadoGato, "modo" | "casillas" | "orden">, f: Ficha): number | null {
    if (e.modo !== "infinito") return null;
    const propias = e.orden.filter((c) => e.casillas[c] === f);
    return propias.length >= 3 ? propias[0] : null;
}

/** Pone la ficha de quien tiene el turno (sin revisar si es legal: lo hace jugar). */
function aplicar(e: EstadoGato, casilla: number, contarVistas: boolean): EstadoGato {
    const casillas = e.casillas.slice();
    let orden = e.orden;
    const sale = proximaEnDesaparecer(e, e.turno);
    if (sale !== null) {
        casillas[sale] = null;
        orden = orden.filter((c) => c !== sale);
    }
    casillas[casilla] = e.turno;
    const nuevo: EstadoGato = { modo: e.modo, casillas, turno: otra(e.turno), orden: [...orden, casilla], vistas: e.vistas };
    if (contarVistas && e.modo === "infinito") {
        const k = clave(nuevo);
        nuevo.vistas = { ...e.vistas, [k]: (e.vistas[k] ?? 0) + 1 };
    }
    return nuevo;
}

/**
 * La partida que resulta de jugar `jugadas` desde el principio, revisando cada una como jugar(). En una sola pasada:
 * jugar() copia las vistas en cada jugada, y un historial de infinito puede tener miles.
 */
export function repetir(modo: ModoGato, empieza: Ficha, jugadas: readonly number[]): EstadoGato {
    let e = nuevaPartida(modo, empieza);
    const vistas: Record<string, number> = {};
    e.vistas = vistas;
    for (const c of jugadas) {
        if (!Number.isInteger(c) || c < 0 || c > 8 || e.casillas[c] !== null || resultado(e).fin) throw new Error(`Jugada no permitida: ${c}`);
        e = aplicar(e, c, false);
        if (modo === "infinito") {
            const k = clave(e);
            vistas[k] = (vistas[k] ?? 0) + 1;
        }
    }
    return e;
}

export function jugar(e: EstadoGato, casilla: number): EstadoGato {
    if (!Number.isInteger(casilla) || casilla < 0 || casilla > 8 || e.casillas[casilla] !== null || resultado(e).fin) {
        throw new Error(`Jugada no permitida: ${casilla}`);
    }
    return aplicar(e, casilla, true);
}

// ── El bot ───────────────────────────────────────────────────────────────────────────────────────────────────────

const GANAR = 100;

/** Valor de una posición sin terminar para quien mueve: líneas con dos fichas propias y la tercera libre, menos las del rival. */
function heuristica(e: EstadoGato): number {
    let v = 0;
    for (const linea of LINEAS) {
        let mias = 0, suyas = 0;
        for (const c of linea) {
            if (e.casillas[c] === e.turno) mias++;
            else if (e.casillas[c] !== null) suyas++;
        }
        if (mias === 2 && suyas === 0) v++;
        else if (suyas === 2 && mias === 0) v--;
    }
    return v;
}

/**
 * Negamax con poda alfa-beta, desde quien mueve. Gana antes y pierde después (el puntaje baja con la distancia).
 * `camino` lleva las posiciones de la línea que se está mirando: volver a una cuenta como empate (evita ciclos en
 * infinito), y también llegar a tres vistas contando las de la partida real.
 */
function negamax(e: EstadoGato, prof: number, alfa: number, beta: number, distancia: number, camino: Map<string, number>): number {
    if (lineaGanadora(e.casillas)) return -(GANAR - distancia);
    const libres: number[] = [];
    e.casillas.forEach((c, i) => { if (c === null) libres.push(i); });
    if (libres.length === 0) return 0;
    if (prof === 0) return heuristica(e);
    let mejor = -Infinity;
    for (const c of ordenar(libres)) {
        const hijo = aplicar(e, c, false);
        let v: number;
        if (e.modo === "infinito") {
            const k = clave(hijo);
            const veces = (camino.get(k) ?? 0) + 1;
            if (veces > 1 || (e.vistas[k] ?? 0) + veces >= 3) v = 0;
            else {
                camino.set(k, veces);
                v = -negamax(hijo, prof - 1, -beta, -alfa, distancia + 1, camino);
                camino.delete(k);
            }
        } else {
            v = -negamax(hijo, prof - 1, -beta, -alfa, distancia + 1, camino);
        }
        if (v > mejor) mejor = v;
        if (mejor > alfa) alfa = mejor;
        if (alfa >= beta) break;
    }
    return mejor;
}

/** Centro, esquinas y lados: la poda corta antes si se mira primero lo que suele ser mejor. */
const PREFERENCIA = [4, 0, 2, 6, 8, 1, 3, 5, 7];
const ordenar = (libres: number[]) => PREFERENCIA.filter((c) => libres.includes(c));

/** ¿Puede quien mueve en `e` ganar con una sola ficha? */
function ganaEnUna(e: EstadoGato): boolean {
    if (lineaGanadora(e.casillas)) return false;
    return e.casillas.some((c, i) => c === null && lineaGanadora(aplicar(e, i, false).casillas)?.ficha === e.turno);
}

/**
 * La jugada del bot. Con `alInformar`, los niveles que buscan lo hacen por profundidades crecientes y avisan la mejor
 * jugada de cada una terminada: si el tiempo se acaba antes del final, queda una respuesta sensata.
 */
export function elegirJugada(
    e: EstadoGato, nivel: NivelGato, azar: () => number = Math.random, alInformar?: (jugada: number, profundidad: number) => void,
): number {
    const jugadas = legales(e);
    if (jugadas.length === 0) throw new Error("La partida terminó");
    const alAzar = (lista: number[]) => lista[Math.min(lista.length - 1, Math.floor(azar() * lista.length))];

    if (nivel === "facil") {
        if (azar() < 0.3) return alAzar(jugadas);
        const seguras = jugadas.filter((c) => {
            const hijo = aplicar(e, c, false);
            return lineaGanadora(hijo.casillas) !== null || !ganaEnUna(hijo);
        });
        return alAzar(seguras.length > 0 ? seguras : jugadas);
    }

    const prof = nivel === "medio" ? 2 : e.modo === "clasico" ? 9 : 8;
    const mejoresA = (p: number) => {
        let mejor = -Infinity;
        let mejores: number[] = [];
        for (const c of ordenar(jugadas)) {
            const hijo = aplicar(e, c, true);
            let v: number;
            if (resultado(hijo).fin && !lineaGanadora(hijo.casillas)) v = 0;
            else v = -negamax(hijo, p - 1, -Infinity, Infinity, 1, new Map([[clave(hijo), 1]]));
            if (v > mejor) { mejor = v; mejores = [c]; }
            else if (v === mejor) mejores.push(c);
        }
        return mejores;
    };
    if (alInformar) {
        // En clásico, mirar más allá de las casillas libres no cambia nada.
        const tope = e.modo === "clasico" ? Math.min(prof, jugadas.length) : prof;
        for (let p = 1; p < tope; p++) alInformar(mejoresA(p)[0], p);
    }
    const final = alAzar(mejoresA(prof));
    alInformar?.(final, prof);
    return final;
}

// ── Validar lo guardado ──────────────────────────────────────────────────────────────────────────────────────────

export function esEstadoGato(x: unknown): x is EstadoGato {
    if (typeof x !== "object" || x === null) return false;
    const e = x as Record<string, unknown>;
    if (e.modo !== "clasico" && e.modo !== "infinito") return false;
    if (e.turno !== "X" && e.turno !== "O") return false;
    if (!Array.isArray(e.casillas) || e.casillas.length !== 9 || !e.casillas.every((c) => c === null || c === "X" || c === "O")) return false;
    if (!Array.isArray(e.orden) || !e.orden.every((c) => Number.isInteger(c) && c >= 0 && c <= 8)) return false;
    if (new Set(e.orden).size !== e.orden.length) return false;
    const ocupadas = (e.casillas as (Ficha | null)[]).flatMap((c, i) => (c ? [i] : []));
    if (ocupadas.length !== e.orden.length || !ocupadas.every((c) => (e.orden as number[]).includes(c))) return false;
    if (typeof e.vistas !== "object" || e.vistas === null || Array.isArray(e.vistas)) return false;
    return Object.values(e.vistas).every((n) => Number.isInteger(n) && (n as number) >= 1);
}
