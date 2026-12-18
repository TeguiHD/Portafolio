/**
 * Reversi con las reglas estándar, sin DOM: 8 × 8, las negras empiezan, una jugada debe encerrar en línea recta (en
 * cualquiera de las 8 direcciones) fichas del rival, que se dan vuelta. Quien no puede jugar pasa; si nadie puede, termina
 * y gana quien tiene más fichas. Casillas 0–63 fila por fila desde arriba; 1 = negras, 2 = blancas.
 */
export type Disco = 0 | 1 | 2;
export interface EstadoReversi { tablero: Disco[]; turno: 1 | 2 }
export type NivelReversi = "facil" | "medio" | "dificil";
export const PASAR = -1;

export interface OpcionesBusqueda { profundidad: number; limiteMs?: number; ruido?: number; /** Con tantas vacías o menos, se calcula el final exacto. */ exacto?: number; azar?: () => number; alInformar?(j: number, profundidad: number): void }

export const NIVELES_REVERSI: Record<NivelReversi, OpcionesBusqueda> = {
    facil: { profundidad: 1, ruido: 60, limiteMs: 400 },
    medio: { profundidad: 4, ruido: 6, limiteMs: 1000 },
    dificil: { profundidad: 12, limiteMs: 1500, exacto: 14 },
};

const DIRS = [-9, -8, -7, -1, 1, 7, 8, 9];
const otro = (t: 1 | 2): 1 | 2 => (t === 1 ? 2 : 1);

export function inicial(): EstadoReversi {
    const tablero = new Array<Disco>(64).fill(0);
    tablero[27] = 1; tablero[28] = 2; tablero[35] = 2; tablero[36] = 1;
    return { tablero, turno: 1 };
}

/** Un tablero escrito a mano, de arriba abajo («.», «n» negras, «b» blancas). */
export function tableroDe(filas: string[], turno: 1 | 2): EstadoReversi {
    return { tablero: filas.join("").split("").map((x) => (x === "n" ? 1 : x === "b" ? 2 : 0)), turno };
}

/** Las fichas que daría vuelta jugar en `i` (vacío si la jugada no vale). */
export function volteos(e: EstadoReversi, i: number): number[] {
    if (e.tablero[i]) return [];
    const yo = e.turno, el = otro(yo), salida: number[] = [];
    for (const d of DIRS) {
        const linea: number[] = [];
        let j = i + d;
        while (j >= 0 && j < 64 && Math.abs((j % 8) - ((j - d) % 8)) <= 1 && e.tablero[j] === el) { linea.push(j); j += d; }
        if (linea.length && j >= 0 && j < 64 && Math.abs((j % 8) - ((j - d) % 8)) <= 1 && e.tablero[j] === yo) salida.push(...linea);
    }
    return salida;
}

export function jugadas(e: EstadoReversi): number[] {
    const js: number[] = [];
    for (let i = 0; i < 64; i++) if (!e.tablero[i] && volteos(e, i).length) js.push(i);
    return js;
}

/** Quien tiene el turno no puede jugar pero el rival sí. */
export const debePasar = (e: EstadoReversi) => !jugadas(e).length && jugadas({ ...e, turno: otro(e.turno) }).length > 0;

export function aplicar(e: EstadoReversi, i: number): EstadoReversi {
    if (i === PASAR) return { tablero: e.tablero, turno: otro(e.turno) };
    const t = e.tablero.slice();
    t[i] = e.turno;
    for (const v of volteos(e, i)) t[v] = e.turno;
    return { tablero: t, turno: otro(e.turno) };
}

export function resultado(e: EstadoReversi): { fin: boolean; negras: number; blancas: number; ganador: 1 | 2 | null } {
    const negras = e.tablero.filter((x) => x === 1).length, blancas = e.tablero.filter((x) => x === 2).length;
    const fin = !jugadas(e).length && !jugadas({ ...e, turno: otro(e.turno) }).length;
    return { fin, negras, blancas, ganador: !fin || negras === blancas ? null : negras > blancas ? 1 : 2 };
}

/** Pesos clásicos por casilla: las esquinas valen mucho; las casillas junto a ellas (X y C), poco, si la esquina está libre. */
const PESOS = [
    100, -20, 10, 5, 5, 10, -20, 100,
    -20, -50, -2, -2, -2, -2, -50, -20,
    10, -2, 1, 1, 1, 1, -2, 10,
    5, -2, 1, 0, 0, 1, -2, 5,
    5, -2, 1, 0, 0, 1, -2, 5,
    10, -2, 1, 1, 1, 1, -2, 10,
    -20, -50, -2, -2, -2, -2, -50, -20,
    100, -20, 10, 5, 5, 10, -20, 100,
];
const ESQUINAS: [number, number[]][] = [[0, [1, 8, 9]], [7, [6, 14, 15]], [56, [48, 49, 57]], [63, [54, 55, 62]]];

function evaluar(e: EstadoReversi): number {
    const yo = e.turno, el = otro(yo);
    let pos = 0;
    for (let i = 0; i < 64; i++) if (e.tablero[i]) pos += (e.tablero[i] === yo ? 1 : -1) * PESOS[i];
    // Junto a una esquina ya tomada, las casillas X y C dejan de ser peligrosas.
    for (const [esq, junto] of ESQUINAS) if (e.tablero[esq]) for (const j of junto) if (e.tablero[j]) pos -= (e.tablero[j] === yo ? 1 : -1) * PESOS[j];
    const mias = jugadas(e).length, suyas = jugadas({ ...e, turno: el }).length;
    const movilidad = mias + suyas ? (100 * (mias - suyas)) / (mias + suyas) : 0;
    return pos + movilidad;
}

const GANA = 10_000;

export function buscar(e: EstadoReversi, op: OpcionesBusqueda): number {
    const legales = jugadas(e);
    if (!legales.length) return PASAR;
    if (legales.length === 1) { op.alInformar?.(legales[0], 1); return legales[0]; }
    const azar = op.azar ?? Math.random;
    const limite = op.limiteMs ? Date.now() + op.limiteMs : Infinity;
    const vacias = e.tablero.filter((x) => !x).length;
    const exacto = op.exacto !== undefined && vacias <= op.exacto;
    let cortado = false, nodos = 0;

    const final = (s: EstadoReversi) => {
        const r = resultado(s), dif = (s.turno === 1 ? r.negras - r.blancas : r.blancas - r.negras);
        return dif > 0 ? GANA + dif : dif < 0 ? -GANA + dif : 0;
    };
    const negamax = (s: EstadoReversi, prof: number, alfa: number, beta: number, paso: boolean): number => {
        if ((++nodos & 511) === 0 && Date.now() > limite) { cortado = true; return 0; }
        const js = jugadas(s);
        if (!js.length) {
            if (paso) return final(s);
            return -negamax({ ...s, turno: otro(s.turno) }, prof, -beta, -alfa, true);
        }
        if (prof <= 0) return evaluar(s);
        // Las esquinas primero: cortan antes.
        js.sort((a, b) => PESOS[b] - PESOS[a]);
        let mejor = -Infinity;
        for (const j of js) {
            const v = -negamax(aplicar(s, j), prof - 1, -beta, -alfa, false);
            if (cortado) return 0;
            if (v > mejor) mejor = v;
            if (v > alfa) alfa = v;
            if (alfa >= beta) break;
        }
        return mejor;
    };

    let elegida = legales[0], orden = legales.slice().sort((a, b) => PESOS[b] - PESOS[a]);
    // Cada jugada llena una casilla: buscar tantas jugadas como casillas libres ya es el final exacto. Se llega a él
    // profundizando de a uno, así un corte por tiempo deja la mejor jugada de la vuelta anterior.
    const tope = Math.min(exacto ? Math.max(op.profundidad, vacias) : op.profundidad, vacias);
    const ruido = op.ruido ?? 0;
    for (let prof = 1; prof <= tope; prof++) {
        const puntajes: { j: number; v: number }[] = [];
        let alfa = -Infinity;
        for (const j of orden) {
            // La ventana deja exactas las jugadas hasta `ruido` bajo la mejor (las que se pueden elegir); las peores
            // salen como cota y quedan fuera del sorteo.
            const v = -negamax(aplicar(e, j), prof - 1, -Infinity, -(alfa - ruido) + 1, false);
            if (cortado) break;
            puntajes.push({ j, v });
            if (v > alfa) alfa = v;
        }
        if (cortado) break;
        puntajes.sort((a, b) => b.v - a.v);
        orden = puntajes.map((p) => p.j);
        const cerca = puntajes.filter((p) => p.v >= puntajes[0].v - ruido * azar());
        elegida = cerca[Math.floor(azar() * cerca.length)].j;
        op.alInformar?.(elegida, prof);
    }
    return elegida;
}

/** Una partida guardada válida: las jugadas (o PASAR), todas legales en orden desde el inicio. */
export function esPartidaReversi(x: unknown): x is number[] {
    if (!Array.isArray(x) || x.length > 130) return false;
    let e = inicial();
    for (const j of x) {
        if (j === PASAR) { if (!debePasar(e)) return false; }
        else if (!Number.isInteger(j) || !jugadas(e).includes(j)) return false;
        e = aplicar(e, j);
    }
    return true;
}

export const reconstruir = (js: number[]) => js.reduce(aplicar, inicial());
