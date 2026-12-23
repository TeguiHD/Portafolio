/**
 * Damas con las reglas habituales en Chile y Latinoamérica, sin DOM: tablero de 8 × 8 con las piezas en las casillas
 * oscuras, 12 por lado; el peón avanza y come solo hacia adelante; la dama es voladora (se mueve y come a cualquier
 * distancia en diagonal); comer es obligatorio y hay que elegir la secuencia que come más piezas. Las piezas comidas se
 * retiran al terminar la secuencia: mientras tanto estorban y no se pueden saltar dos veces.
 *
 * Casillas 0–63 fila por fila desde arriba (fila 0 = la última fila de quien juega con las claras). «b» son las claras
 * (abajo, suben) y «n» las oscuras (arriba, bajan); en mayúscula, las damas.
 */
export type Color = "b" | "n";
export type Pieza = "" | "b" | "B" | "n" | "N";
export interface EstadoDamas { tablero: Pieza[]; turno: Color; /** Jugadas seguidas sin comer ni mover un peón. */ sinAvance: number }
export interface Jugada { camino: number[]; capturas: number[] }
export type NivelDamas = "facil" | "medio" | "dificil";

export interface OpcionesBusqueda { profundidad: number; limiteMs?: number; /** Margen de error en centésimas de peón (los niveles bajos se equivocan). */ ruido?: number; azar?: () => number; alInformar?(j: Jugada, profundidad: number): void }

export const NIVELES_DAMAS: Record<NivelDamas, OpcionesBusqueda> = {
    facil: { profundidad: 2, ruido: 90, limiteMs: 600 },
    medio: { profundidad: 6, ruido: 12, limiteMs: 1000 },
    dificil: { profundidad: 14, limiteMs: 1500 },
};

/** 25 jugadas de cada uno sin comer ni mover un peón: empate. */
export const LIMITE_SIN_AVANCE = 50;

const fila = (i: number) => i >> 3, col = (i: number) => i & 7;
const oscura = (i: number) => ((fila(i) + col(i)) & 1) === 1;
const colorDe = (p: Pieza): Color | null => (p === "b" || p === "B" ? "b" : p === "n" || p === "N" ? "n" : null);
const esDama = (p: Pieza) => p === "B" || p === "N";
const rival = (c: Color): Color => (c === "b" ? "n" : "b");
const DIRS: [number, number][] = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const adelante = (c: Color) => (c === "b" ? -1 : 1);
const dentro = (f: number, k: number) => f >= 0 && f < 8 && k >= 0 && k < 8;

export function inicial(empieza: Color): EstadoDamas {
    const tablero: Pieza[] = Array.from({ length: 64 }, (_, i) => (!oscura(i) ? "" : fila(i) <= 2 ? "n" : fila(i) >= 5 ? "b" : ""));
    return { tablero, turno: empieza, sinAvance: 0 };
}

/** Un tablero escrito a mano, de arriba abajo («.», «b», «B», «n», «N»): para las pruebas y las capturas. */
export function tableroDe(filas: string[], turno: Color, sinAvance = 0): EstadoDamas {
    return { tablero: filas.join("").split("").map((x) => (x === "." ? "" : (x as Pieza))), turno, sinAvance };
}

/** Las secuencias de captura desde `desde`, de la pieza `p`. Las comidas siguen en el tablero hasta el final. */
function capturasDesde(t: Pieza[], desde: number, p: Pieza): Jugada[] {
    const yo = colorDe(p)!, dama = esDama(p), salida: Jugada[] = [];
    const seguir = (en: number, camino: number[], comidas: number[]) => {
        let siguio = false;
        for (const [df, dk] of DIRS) {
            if (!dama && df !== adelante(yo)) continue;
            let f = fila(en) + df, k = col(en) + dk;
            if (dama) while (dentro(f, k) && (t[f * 8 + k] === "" || f * 8 + k === desde)) { f += df; k += dk; }
            if (!dentro(f, k)) continue;
            const v = f * 8 + k;
            if (colorDe(t[v]) !== rival(yo) || comidas.includes(v)) continue;
            // Dónde puede caer: la casilla siguiente (peón) o cualquiera libre detrás (dama).
            let lf = f + df, lk = k + dk;
            while (dentro(lf, lk) && (t[lf * 8 + lk] === "" || lf * 8 + lk === desde)) {
                siguio = true;
                seguir(lf * 8 + lk, [...camino, lf * 8 + lk], [...comidas, v]);
                if (!dama) break;
                lf += df; lk += dk;
            }
        }
        if (!siguio && comidas.length) salida.push({ camino, capturas: comidas });
    };
    seguir(desde, [desde], []);
    return salida;
}

/** Las jugadas legales: si se puede comer, solo las secuencias que más comen. */
export function jugadas(e: EstadoDamas): Jugada[] {
    const t = e.tablero;
    let capturas: Jugada[] = [], max = 0;
    for (let i = 0; i < 64; i++) {
        if (colorDe(t[i]) !== e.turno) continue;
        for (const j of capturasDesde(t, i, t[i])) {
            if (j.capturas.length > max) { max = j.capturas.length; capturas = [j]; }
            else if (j.capturas.length === max) capturas.push(j);
        }
    }
    if (max) {
        // Dos caminos distintos pueden terminar igual comiendo lo mismo: queda uno.
        const vistos = new Set<string>();
        return capturas.filter((j) => { const k = `${j.camino[0]}>${j.camino.at(-1)}:${[...j.capturas].sort((a, b) => a - b).join(",")}`; if (vistos.has(k)) return false; vistos.add(k); return true; });
    }
    const simples: Jugada[] = [];
    for (let i = 0; i < 64; i++) {
        const p = t[i];
        if (colorDe(p) !== e.turno) continue;
        for (const [df, dk] of DIRS) {
            if (!esDama(p) && df !== adelante(e.turno)) continue;
            let f = fila(i) + df, k = col(i) + dk;
            while (dentro(f, k) && t[f * 8 + k] === "") {
                simples.push({ camino: [i, f * 8 + k], capturas: [] });
                if (!esDama(p)) break;
                f += df; k += dk;
            }
        }
    }
    return simples;
}

export function aplicar(e: EstadoDamas, j: Jugada): EstadoDamas {
    const t = e.tablero.slice(), de = j.camino[0], a = j.camino[j.camino.length - 1];
    let p = t[de];
    const peon = !esDama(p);
    t[de] = "";
    for (const x of j.capturas) t[x] = "";
    if (p === "b" && fila(a) === 0) p = "B";
    if (p === "n" && fila(a) === 7) p = "N";
    t[a] = p;
    return { tablero: t, turno: rival(e.turno), sinAvance: j.capturas.length || peon ? 0 : e.sinAvance + 1 };
}

export function resultado(e: EstadoDamas): { fin: false } | { fin: true; ganador: Color | null } {
    if (!jugadas(e).length) return { fin: true, ganador: rival(e.turno) };
    if (e.sinAvance >= LIMITE_SIN_AVANCE) return { fin: true, ganador: null };
    return { fin: false };
}

/** Cuánto vale la posición para quien juega: material, avance de los peones, la última fila cubierta y el centro. */
function evaluar(e: EstadoDamas): number {
    let s = 0, piezas = 0;
    for (let i = 0; i < 64; i++) {
        const p = e.tablero[i];
        if (!p) continue;
        piezas++;
        const c = colorDe(p)!, signo = c === e.turno ? 1 : -1;
        let v: number;
        if (esDama(p)) v = 330 + (3 - Math.abs(3.5 - col(i))) * 2;
        else {
            const avance = c === "b" ? 7 - fila(i) : fila(i);
            v = 100 + avance * 5 + (avance === 0 ? 8 : 0) + (col(i) >= 2 && col(i) <= 5 ? 4 : 0);
        }
        s += signo * v;
    }
    // Con pocas piezas, quien va adelante quiere cambiar: se premia la diferencia relativa.
    return piezas <= 8 ? Math.round(s * (1 + (8 - piezas) / 16)) : s;
}

const GANA = 100_000;

/** La mejor jugada según una búsqueda alfa-beta con profundización iterativa (y las capturas siempre hasta el final). */
export function buscar(e: EstadoDamas, op: OpcionesBusqueda): Jugada {
    const legales = jugadas(e);
    if (legales.length === 1) { op.alInformar?.(legales[0], 1); return legales[0]; }
    const azar = op.azar ?? Math.random;
    const limite = op.limiteMs ? Date.now() + op.limiteMs : Infinity;
    let cortado = false, nodos = 0;

    const negamax = (s: EstadoDamas, prof: number, alfa: number, beta: number, extra: number): number => {
        if ((++nodos & 1023) === 0 && Date.now() > limite) { cortado = true; return 0; }
        if (s.sinAvance >= LIMITE_SIN_AVANCE) return 0;
        const js = jugadas(s);
        if (!js.length) return -GANA - prof;
        const comer = js[0].capturas.length > 0;
        // Sin profundidad, se sigue solo mientras haya capturas obligadas (hasta 8 jugadas más).
        if (prof <= 0 && (!comer || extra >= 8)) return evaluar(s);
        let mejor = -Infinity;
        for (const j of js) {
            const v = -negamax(aplicar(s, j), prof - 1, -beta, -alfa, prof <= 0 ? extra + 1 : extra);
            if (cortado) return 0;
            if (v > mejor) mejor = v;
            if (v > alfa) alfa = v;
            if (alfa >= beta) break;
        }
        return mejor;
    };

    let elegida = legales[0];
    let orden = legales.slice();
    const ruido = op.ruido ?? 0;
    for (let prof = 1; prof <= op.profundidad; prof++) {
        const puntajes: { j: Jugada; v: number }[] = [];
        let alfa = -Infinity;
        for (const j of orden) {
            // La ventana deja exactas las jugadas hasta `ruido` bajo la mejor (las que se pueden elegir); las peores
            // salen como cota y quedan fuera del sorteo.
            const v = -negamax(aplicar(e, j), prof - 1, -Infinity, -(alfa - ruido) + 1, 0);
            if (cortado) break;
            puntajes.push({ j, v });
            if (v > alfa) alfa = v;
        }
        if (cortado) break;
        puntajes.sort((a, b) => b.v - a.v);
        orden = puntajes.map((p) => p.j);
        // Los niveles bajos eligen entre las jugadas que quedan cerca de la mejor.
        const cerca = puntajes.filter((p) => p.v >= puntajes[0].v - ruido * azar());
        elegida = cerca[Math.floor(azar() * cerca.length)].j;
        op.alInformar?.(elegida, prof);
        if (Math.abs(puntajes[0].v) >= GANA) break;
    }
    return elegida;
}

/**
 * Cuántas jugadas puede durar una partida: cada avance (comer o mover un peón) se agota, a lo más 23 capturas y 7 pasos
 * por cada uno de los 24 peones, y entre dos avances caben menos de LIMITE_SIN_AVANCE jugadas.
 */
const MAX_JUGADAS = (23 + 24 * 7 + 1) * LIMITE_SIN_AVANCE;

const esCasillas = (x: unknown): x is number[] => Array.isArray(x) && x.every((n) => Number.isInteger(n) && n >= 0 && n < 64);
const claveJugada = (j: Jugada) => j.camino.join(",") + "|" + [...j.capturas].sort((a, b) => a - b).join(",");

/**
 * Las jugadas guardadas, cambiadas por las mismas jugadas tal como las genera el motor (o null si alguna no es legal en
 * su turno). Así lo que se rehace nunca depende de lo que traía el almacenamiento.
 */
export function jugadasCanonicas(empieza: unknown, js: unknown): Jugada[] | null {
    if ((empieza !== "b" && empieza !== "n") || !Array.isArray(js) || js.length > MAX_JUGADAS) return null;
    let e = inicial(empieza);
    const salida: Jugada[] = [];
    for (const j of js) {
        // Tras el empate no se sigue jugando (sin jugadas, ninguna es legal: eso lo ve la búsqueda de abajo).
        if (typeof j !== "object" || j === null || e.sinAvance >= LIMITE_SIN_AVANCE) return null;
        const { camino, capturas } = j as { camino?: unknown; capturas?: unknown };
        if (!esCasillas(camino) || !esCasillas(capturas)) return null;
        const k = claveJugada({ camino, capturas });
        const legal = jugadas(e).find((l) => claveJugada(l) === k);
        if (!legal) return null;
        salida.push(legal);
        e = aplicar(e, legal);
    }
    return salida;
}

/** Una partida guardada válida: quien empezó y las jugadas, todas legales en orden. */
export function esPartidaDamas(x: unknown): x is { empieza: Color; jugadas: Jugada[] } {
    if (typeof x !== "object" || x === null) return false;
    const { empieza, jugadas: js } = x as { empieza?: unknown; jugadas?: unknown };
    return jugadasCanonicas(empieza, js) !== null;
}

/** Rehace la partida desde el principio. */
/** Las jugadas escritas como sus casillas («42-33», «40-26-12»), o null si alguna no se puede hacer. */
export function jugadasDeTextos(empieza: Color, textos: readonly string[]): Jugada[] | null {
    let e = inicial(empieza);
    const hechas: Jugada[] = [];
    for (const t of textos) {
        const j = resultado(e).fin ? undefined : jugadas(e).find((x) => x.camino.join("-") === t);
        if (!j) return null;
        hechas.push(j); e = aplicar(e, j);
    }
    return hechas;
}

export function reconstruir(empieza: Color, js: Jugada[]): EstadoDamas {
    return js.reduce(aplicar, inicial(empieza));
}
