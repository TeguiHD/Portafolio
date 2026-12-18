/**
 * Sudoku, sin DOM. La grilla son 81 números fila por fila (0 = vacía); las notas, una máscara de 9 bits por casilla.
 *
 * Generar: una solución completa al azar; después se quitan cifras de a pares simétricos mientras la solución siga
 * siendo única y el sudoku se pueda resolver con las técnicas del nivel. La dificultad se mide como la mediría una
 * persona: qué técnicas hacen falta (fácil: únicos; medio: además pares desnudos y bloqueos caja-línea; difícil:
 * además tríos desnudos, pares ocultos, X-wing y XY-wing), nunca probando al azar.
 */
import { azarCon, barajar, semillaDe } from "../comun/azar";

export type NivelSudoku = "facil" | "medio" | "dificil";
export type Grilla = number[];

export interface EstadoSudoku {
    puzzle: Grilla;
    solucion: Grilla;
    /** Lo que hay en cada casilla: las pistas y lo que puso quien juega. */
    valores: Grilla;
    notas: number[];
}

const fila = (i: number) => Math.floor(i / 9), col = (i: number) => i % 9;
const caja = (i: number) => Math.floor(fila(i) / 3) * 3 + Math.floor(col(i) / 3);
const TODOS = 0x1ff;
const bit = (v: number) => 1 << (v - 1);
const cuenta = (m: number) => { let n = 0; while (m) { m &= m - 1; n++; } return n; };
const unico = (m: number) => 31 - Math.clz32(m) + 1; // la cifra de una máscara de un solo bit

/** Las 27 unidades (9 filas, 9 columnas, 9 cajas) y, por casilla, sus 20 compañeras. */
const UNIDADES: number[][] = [
    ...Array.from({ length: 9 }, (_, f) => Array.from({ length: 9 }, (_, c) => f * 9 + c)),
    ...Array.from({ length: 9 }, (_, c) => Array.from({ length: 9 }, (_, f) => f * 9 + c)),
    ...Array.from({ length: 9 }, (_, b) => Array.from({ length: 9 }, (_, k) => (Math.floor(b / 3) * 3 + Math.floor(k / 3)) * 9 + (b % 3) * 3 + (k % 3))),
];
const COMPANERAS: number[][] = Array.from({ length: 81 }, (_, i) => {
    const s = new Set<number>();
    for (let j = 0; j < 81; j++) if (j !== i && (fila(j) === fila(i) || col(j) === col(i) || caja(j) === caja(i))) s.add(j);
    return [...s];
});

/** Soluciones que tiene, contando hasta `tope` (2 basta para saber si es única). */
export function contarSoluciones(g: Grilla, tope = 2): number {
    const filas = new Array(9).fill(0), cols = new Array(9).fill(0), cajas = new Array(9).fill(0), v = g.slice();
    for (let i = 0; i < 81; i++) {
        if (!v[i]) continue;
        const b = bit(v[i]);
        if (filas[fila(i)] & b || cols[col(i)] & b || cajas[caja(i)] & b) return 0;
        filas[fila(i)] |= b; cols[col(i)] |= b; cajas[caja(i)] |= b;
    }
    let n = 0;
    const buscar = (): void => {
        if (n >= tope) return;
        let mejor = -1, mejorM = 0, menos = 10;
        for (let i = 0; i < 81; i++) {
            if (v[i]) continue;
            const m = TODOS & ~(filas[fila(i)] | cols[col(i)] | cajas[caja(i)]);
            const k = cuenta(m);
            if (k < menos) { menos = k; mejor = i; mejorM = m; if (k <= 1) break; }
        }
        if (mejor < 0) { n++; return; }
        for (let m = mejorM; m && n < tope; m &= m - 1) {
            const b = m & -m, f = fila(mejor), c = col(mejor), k = caja(mejor);
            v[mejor] = unico(b); filas[f] |= b; cols[c] |= b; cajas[k] |= b;
            buscar();
            v[mejor] = 0; filas[f] &= ~b; cols[c] &= ~b; cajas[k] &= ~b;
        }
    };
    buscar();
    return n;
}

/** Una grilla completa y válida, al azar. */
function solucionAlAzar(azar: () => number): Grilla {
    const v = new Array(81).fill(0);
    const llenar = (i: number): boolean => {
        if (i === 81) return true;
        const usados = new Set(COMPANERAS[i].map((j) => v[j]));
        for (const d of barajar([1, 2, 3, 4, 5, 6, 7, 8, 9], azar)) {
            if (usados.has(d)) continue;
            v[i] = d;
            if (llenar(i + 1)) return true;
        }
        v[i] = 0;
        return false;
    };
    llenar(0);
    return v;
}

/** Quita `m` de los candidatos de las casillas de `celdas` salvo `menos`; devuelve si cambió algo. */
function quitar(cand: number[], celdas: number[], m: number, menos: (i: number) => boolean): boolean {
    let cambio = false;
    for (const i of celdas) if (!menos(i) && cand[i] & m) { cand[i] &= ~m; cambio = true; }
    return cambio;
}

/**
 * Resuelve como una persona y dice qué nivel de técnicas hizo falta. «imposible» si con todas no alcanza (o si la
 * grilla se contradice).
 */
export function calificar(g: Grilla): { nivel: NivelSudoku | "imposible"; resuelta: Grilla } {
    const v = g.slice();
    const cand = v.map((x) => (x ? 0 : TODOS));
    for (let i = 0; i < 81; i++) if (v[i]) for (const j of COMPANERAS[i]) cand[j] &= ~bit(v[i]);
    let nivel = 0;

    const poner = (i: number, d: number) => {
        v[i] = d; cand[i] = 0;
        for (const j of COMPANERAS[i]) cand[j] &= ~bit(d);
    };
    const unicos = (): boolean => {
        for (let i = 0; i < 81; i++) if (!v[i] && cuenta(cand[i]) === 1) { poner(i, unico(cand[i])); return true; }
        for (const u of UNIDADES) for (let d = 1; d <= 9; d++) {
            const b = bit(d);
            let donde = -1, n = 0;
            for (const i of u) { if (v[i] === d) { n = -1; break; } if (cand[i] & b) { donde = i; n++; } }
            if (n === 1) { poner(donde, d); return true; }
        }
        return false;
    };
    const desnudos = (k: 2 | 3): boolean => {
        for (const u of UNIDADES) {
            const libres = u.filter((i) => !v[i] && cuenta(cand[i]) >= 2 && cuenta(cand[i]) <= k);
            const grupos = (desde: number, elegidas: number[], m: number): boolean => {
                if (elegidas.length === k) {
                    if (cuenta(m) !== k) return false;
                    return quitar(cand, u.filter((i) => !v[i]), m, (i) => elegidas.includes(i));
                }
                for (let a = desde; a < libres.length; a++) if (cuenta(m | cand[libres[a]]) <= k && grupos(a + 1, [...elegidas, libres[a]], m | cand[libres[a]])) return true;
                return false;
            };
            if (grupos(0, [], 0)) return true;
        }
        return false;
    };
    const cajaLinea = (): boolean => {
        for (let d = 1; d <= 9; d++) {
            const b = bit(d);
            for (let k = 0; k < 9; k++) {
                // Apuntados: en la caja, la cifra solo cabe en una fila (o columna): sale del resto de esa fila.
                const enCaja = UNIDADES[18 + k].filter((i) => !v[i] && cand[i] & b);
                if (enCaja.length >= 2) {
                    if (enCaja.every((i) => fila(i) === fila(enCaja[0])) && quitar(cand, UNIDADES[fila(enCaja[0])], b, (i) => caja(i) === k)) return true;
                    if (enCaja.every((i) => col(i) === col(enCaja[0])) && quitar(cand, UNIDADES[9 + col(enCaja[0])], b, (i) => caja(i) === k)) return true;
                }
                // Al revés: en una fila (o columna), la cifra solo cabe en una caja: sale del resto de la caja.
                for (const linea of [UNIDADES[k], UNIDADES[9 + k]]) {
                    const en = linea.filter((i) => !v[i] && cand[i] & b);
                    if (en.length >= 2 && en.every((i) => caja(i) === caja(en[0])) && quitar(cand, UNIDADES[18 + caja(en[0])], b, (i) => linea.includes(i))) return true;
                }
            }
        }
        return false;
    };
    const paresOcultos = (): boolean => {
        for (const u of UNIDADES) {
            const donde = (d: number) => u.filter((i) => !v[i] && cand[i] & bit(d));
            for (let a = 1; a <= 8; a++) for (let b = a + 1; b <= 9; b++) {
                const da = donde(a), db = donde(b);
                if (da.length !== 2 || db.length !== 2 || da[0] !== db[0] || da[1] !== db[1]) continue;
                const m = bit(a) | bit(b);
                if (da.some((i) => cand[i] & ~m)) { for (const i of da) cand[i] &= m; return true; }
            }
        }
        return false;
    };
    const xWing = (): boolean => {
        for (let d = 1; d <= 9; d++) {
            const b = bit(d);
            for (const [base, otra] of [[0, 9], [9, 0]] as const) {
                const pos = Array.from({ length: 9 }, (_, k) => UNIDADES[base + k].filter((i) => !v[i] && cand[i] & b).map((i) => (base === 0 ? col(i) : fila(i))));
                for (let r1 = 0; r1 < 8; r1++) {
                    if (pos[r1].length !== 2) continue;
                    for (let r2 = r1 + 1; r2 < 9; r2++) {
                        if (pos[r2].length !== 2 || pos[r2][0] !== pos[r1][0] || pos[r2][1] !== pos[r1][1]) continue;
                        const enLas = (i: number) => (base === 0 ? fila(i) : col(i)) === r1 || (base === 0 ? fila(i) : col(i)) === r2;
                        if (quitar(cand, UNIDADES[otra + pos[r1][0]], b, enLas) || quitar(cand, UNIDADES[otra + pos[r1][1]], b, enLas)) return true;
                    }
                }
            }
        }
        return false;
    };

    // XY-wing: un pivote {A,B} que ve a {A,C} y a {B,C}: C sale de toda casilla que vea a las dos pinzas.
    const xyWing = (): boolean => {
        for (let p = 0; p < 81; p++) {
            if (v[p] || cuenta(cand[p]) !== 2) continue;
            const pinzas = COMPANERAS[p].filter((i) => !v[i] && cuenta(cand[i]) === 2 && cuenta(cand[i] & cand[p]) === 1);
            for (let a = 0; a < pinzas.length; a++) for (let b = a + 1; b < pinzas.length; b++) {
                const x = pinzas[a], y = pinzas[b];
                const c = cand[x] & cand[y] & ~cand[p];
                if (cuenta(c) !== 1 || (cand[x] & cand[p]) === (cand[y] & cand[p])) continue;
                const ven = COMPANERAS[x].filter((i) => i !== y && i !== p && COMPANERAS[y].includes(i));
                if (quitar(cand, ven, c, () => false)) return true;
            }
        }
        return false;
    };

    for (;;) {
        if (v.every((x) => x)) break;
        if (v.some((x, i) => !x && !cand[i])) return { nivel: "imposible", resuelta: v };
        if (unicos()) continue;
        if (desnudos(2) || cajaLinea()) { nivel = Math.max(nivel, 1); continue; }
        if (desnudos(3) || paresOcultos() || xWing() || xyWing()) { nivel = Math.max(nivel, 2); continue; }
        return { nivel: "imposible", resuelta: v };
    }
    return { nivel: (["facil", "medio", "dificil"] as const)[nivel], resuelta: v };
}

const RANGO: Record<NivelSudoku, number> = { facil: 0, medio: 1, dificil: 2 };
/** Las pistas mínimas por nivel: en fácil se deja de quitar antes, para que sea amable. */
const MIN_PISTAS: Record<NivelSudoku, number> = { facil: 36, medio: 27, dificil: 22 };
/** Intentos por nivel: los difíciles salen en ~1 de cada 100 tableros mínimos (cada intento toma unos 4 ms). */
const MAX_INTENTOS: Record<NivelSudoku, number> = { facil: 20, medio: 120, dificil: 900 };

/**
 * Tableros ya calificados, por nivel (salieron de este mismo generador y las pruebas los vuelven a calificar). Si el
 * sorteo no llega al nivel, se usa uno de estos, disfrazado: las cifras renombradas, bandas, pilas, filas y columnas
 * barajadas y a veces traspuesto. Esos cambios no cambian qué técnicas hacen falta, así que el nivel sigue siendo el pedido.
 */
const RESPALDOS: Record<NivelSudoku, readonly string[]> = {
    facil: [
        "...3.....63..1.2.79..5674.1.7..4.32..64.2.71..93.7..6.3.9751..61.8.3..72.....9...",
        "768.9...39..3....53..1..82.6.37..41...5...2...27..85.6.71..3..42....9..18...1.362",
        "9.681.57.7.....89..5.7..1.23...4.2....81.74....9.6...31.7..9.4..32.....1.95.813.7",
    ],
    medio: [
        "..1......6...37..484.....3.967..52.....9.6.....53..967.7.....422..56...9......8..",
        ".......4..214.6.3.8...3.12.2..1..7....7...9....8..3..2.52.1...4.4.7.235..8.......",
        ".27.8......53.7.....8..5..2..4.6.98..5..4..6..79.3.4..2..4..6.....2.61......9.23.",
    ],
    dificil: [
        "9.......5.234.71....6.8....38....57.4.......1.57....34....6.7....93.562.2.......3",
        "..4..5.1..3....75.8....6...142.7..6.7.......2.5..6.347...3....1.16....9..2.6..8..",
        "..9..3.12....9.......2.7.4.4.67...8.1..9.6..5.3...12.9.5.6.9.......7....76.8..5..",
    ],
};

/** Resuelve un sudoku de solución única (la búsqueda de contarSoluciones, quedándose con la grilla). */
function resolverUnica(g: Grilla): Grilla {
    const v = g.slice();
    const libre = (i: number, d: number) => COMPANERAS[i].every((j) => v[j] !== d);
    const buscar = (): boolean => {
        let mejor = -1, opciones: number[] = [];
        for (let i = 0; i < 81; i++) {
            if (v[i]) continue;
            const o = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => libre(i, d));
            if (mejor < 0 || o.length < opciones.length) { mejor = i; opciones = o; if (o.length <= 1) break; }
        }
        if (mejor < 0) return true;
        for (const d of opciones) { v[mejor] = d; if (buscar()) return true; }
        v[mejor] = 0;
        return false;
    };
    buscar();
    return v;
}

/** Uno de los respaldos del nivel, disfrazado con el azar: mismo nivel, otra cara. */
export function respaldo(nivel: NivelSudoku, azar: () => number): { puzzle: Grilla; solucion: Grilla } {
    const base = RESPALDOS[nivel][Math.floor(azar() * RESPALDOS[nivel].length)];
    const pistas = [...base].map((c) => (c === "." ? 0 : Number(c)));
    const cifras = [0, ...barajar([1, 2, 3, 4, 5, 6, 7, 8, 9], azar)];
    const orden = () => barajar([0, 1, 2], azar).flatMap((b) => barajar([0, 1, 2], azar).map((k) => b * 3 + k));
    const filas = orden(), cols = orden(), girar = azar() < 0.5;
    const disfrazar = (g: Grilla) => Array.from({ length: 81 }, (_, i) => {
        const f = filas[fila(i)], c = cols[col(i)];
        return cifras[girar ? g[c * 9 + f] : g[f * 9 + c]];
    });
    const puzzle = disfrazar(pistas);
    return { puzzle, solucion: resolverUnica(puzzle) };
}

export function generar(nivel: NivelSudoku, azar: () => number): { puzzle: Grilla; solucion: Grilla } {
    for (let intento = 0; intento < MAX_INTENTOS[nivel]; intento++) {
        const solucion = solucionAlAzar(azar);
        const puzzle = solucion.slice();
        let pistas = 81;
        for (const i of barajar(Array.from({ length: 41 }, (_, k) => k), azar)) {
            const par = 80 - i, quita = i === par ? 1 : 2;
            if (pistas - quita < MIN_PISTAS[nivel]) continue;
            const a = puzzle[i], b = puzzle[par];
            puzzle[i] = 0; puzzle[par] = 0;
            const c = calificar(puzzle).nivel;
            if (c === "imposible" || RANGO[c] > RANGO[nivel] || contarSoluciones(puzzle) !== 1) { puzzle[i] = a; puzzle[par] = b; continue; }
            pistas -= quita;
        }
        if (calificar(puzzle).nivel === nivel) return { puzzle, solucion };
    }
    // Sin el nivel justo tras todos los intentos: uno ya calificado, para que el rótulo y los récords digan la verdad.
    return respaldo(nivel, azar);
}

/** La fecha de Chile (AAAA-MM-DD) de ese instante, armada pieza por pieza (el formato completo cambia según el navegador). */
export function fechaChile(ms = Date.now()): string {
    const partes = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(ms));
    const v = (t: Intl.DateTimeFormatPartTypes) => partes.find((p) => p.type === t)?.value ?? "";
    return `${v("year").padStart(4, "0")}-${v("month").padStart(2, "0")}-${v("day").padStart(2, "0")}`;
}

/** El Sudoku del día: el mismo para todos el mismo día de Chile, de nivel medio. */
export function delDia(fecha: string): { puzzle: Grilla; solucion: Grilla } {
    return generar("medio", azarCon(semillaDe(`sudoku-${fecha}`)));
}

/** Lo que el Worker responde a { nivel, semilla } o { dia }: el del día sale de la fecha tal como llega, sin reinterpretarla. */
export function tableroPedido(m: { nivel?: unknown; semilla?: unknown; dia?: unknown }): { puzzle: Grilla; solucion: Grilla } {
    if (typeof m.dia === "string") return delDia(m.dia);
    const nivel = m.nivel === "facil" || m.nivel === "dificil" ? m.nivel : "medio";
    return generar(nivel, azarCon(typeof m.semilla === "number" ? m.semilla : Date.now()));
}

/** Las casillas con una cifra repetida en su fila, columna o caja. */
export function repetidos(g: Grilla): Set<number> {
    const r = new Set<number>();
    for (const u of UNIDADES) {
        const vistos = new Map<number, number[]>();
        for (const i of u) if (g[i]) { const l = vistos.get(g[i]); if (l) l.push(i); else vistos.set(g[i], [i]); }
        for (const l of vistos.values()) if (l.length > 1) for (const i of l) r.add(i);
    }
    return r;
}

const esGrilla = (x: unknown): x is Grilla => Array.isArray(x) && x.length === 81 && x.every((n) => Number.isInteger(n) && n >= 0 && n <= 9);

export function esEstadoSudoku(x: unknown): x is EstadoSudoku {
    if (typeof x !== "object" || x === null) return false;
    const e = x as Record<string, unknown>;
    if (!esGrilla(e.puzzle) || !esGrilla(e.solucion) || !esGrilla(e.valores)) return false;
    if (!Array.isArray(e.notas) || e.notas.length !== 81 || !e.notas.every((n) => Number.isInteger(n) && n >= 0 && n <= TODOS)) return false;
    const { puzzle, solucion, valores } = e as unknown as EstadoSudoku;
    if (solucion.some((v) => v === 0) || repetidos(solucion).size) return false;
    return puzzle.every((v, i) => v === 0 || (v === solucion[i] && valores[i] === v));
}
