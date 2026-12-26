import { azarCon, barajar } from "../comun/azar";

/**
 * El solitario de siempre (Klondike): siete columnas, un mazo del que se saca una carta o tres, y cuatro montones que suben del as al
 * rey. Una carta es un número de 0 a 51: la pinta es c / 13 (corazón, pica, diamante, trébol) y el valor, de 1 a 13. Sin DOM.
 */
export type Saca = 1 | 3;
export interface Columna { /** Cuántas de abajo siguen tapadas. */ tapadas: number; cartas: readonly number[] }
export interface Mesa {
    saca: Saca;
    /** La última es la de arriba. */
    mazo: readonly number[]; pozo: readonly number[];
    columnas: readonly Columna[];
    /** Hasta qué valor va cada pinta. */
    montones: readonly number[];
}
/** m: sacar del mazo, o dar vuelta el pozo si se acabó. Lo demás: de dónde, cuántas cartas y a dónde. */
export type Lugar = "p" | `c${number}` | `f${number}`;
export type Jugada = "m" | { de: Lugar; n: number; a: Lugar };

export const pinta = (c: number) => Math.floor(c / 13);
export const valor = (c: number) => (c % 13) + 1;
export const roja = (c: number) => pinta(c) % 2 === 0;
/** ¿Se puede poner `c` sobre `sobre` en una columna? */
export const calza = (c: number, sobre: number | undefined) => (sobre === undefined ? valor(c) === 13 : valor(sobre) === valor(c) + 1 && roja(sobre) !== roja(c));

export function repartir(semilla: number, saca: Saca): Mesa {
    const b = barajar(Array.from({ length: 52 }, (_, i) => i), azarCon(semilla)), columnas: Columna[] = [];
    let k = 0; for (let i = 0; i < 7; i++) { columnas.push({ tapadas: i, cartas: b.slice(k, k + i + 1) }); k += i + 1; }
    return { saca, mazo: b.slice(k), pozo: [], columnas, montones: [0, 0, 0, 0] };
}
const num = (l: Lugar) => Number(l.slice(1));
/** Las cartas que se llevarían, o null si esa parte no se puede mover. */
export function tomar(m: Mesa, de: Lugar, n: number): readonly number[] | null {
    if (de === "p") return n === 1 && m.pozo.length ? m.pozo.slice(-1) : null;
    if (de[0] === "f") { const p = num(de), v = m.montones[p]; return n === 1 && v ? [p * 13 + v - 1] : null; }
    const c = m.columnas[num(de)]; return c && n >= 1 && n <= c.cartas.length - c.tapadas ? c.cartas.slice(-n) : null;
}
export function puede(m: Mesa, j: Jugada): boolean {
    if (j === "m") return m.mazo.length + m.pozo.length > 0;
    const van = tomar(m, j.de, j.n); if (!van || j.de === j.a) return false;
    if (j.a[0] === "f") return j.n === 1 && pinta(van[0]!) === num(j.a) && j.de[0] !== "f" && m.montones[num(j.a)] === valor(van[0]!) - 1;
    const c = m.columnas[num(j.a)]; return j.a[0] === "c" && !!c && calza(van[0]!, c.cartas.at(-1));
}
/** La mesa después de la jugada. La jugada tiene que valer. */
export function jugar(m: Mesa, j: Jugada): Mesa {
    if (j === "m") {
        if (!m.mazo.length) return { ...m, mazo: [...m.pozo].reverse(), pozo: [] };
        const n = Math.min(m.saca, m.mazo.length); return { ...m, mazo: m.mazo.slice(0, -n), pozo: [...m.pozo, ...m.mazo.slice(-n).reverse()] };
    }
    const van = tomar(m, j.de, j.n)!, columnas = [...m.columnas], montones = [...m.montones]; let pozo = m.pozo;
    if (j.de === "p") pozo = pozo.slice(0, -1);
    else if (j.de[0] === "f") montones[num(j.de)]!--;
    else { const c = columnas[num(j.de)]!, cartas = c.cartas.slice(0, -j.n); columnas[num(j.de)] = { cartas, tapadas: Math.min(c.tapadas, Math.max(0, cartas.length - 1)) }; }
    if (j.a[0] === "f") montones[num(j.a)]!++;
    else { const c = columnas[num(j.a)]!; columnas[num(j.a)] = { ...c, cartas: [...c.cartas, ...van] }; }
    return { ...m, pozo, columnas, montones };
}
export const gano = (m: Mesa) => m.montones.every((v) => v === 13);
/** Ya no queda nada tapado: lo que falta es solo ir subiendo cartas. */
export const todoALaVista = (m: Mesa) => !gano(m) && m.columnas.every((c) => !c.tapadas);
/** Dónde está una carta que se puede mover, y con cuántas encima. Null si está tapada, bajo otra del pozo o en el mazo. */
export function donde(m: Mesa, c: number): { de: Lugar; n: number } | null {
    if (m.pozo.at(-1) === c) return { de: "p", n: 1 };
    if (m.montones[pinta(c)] === valor(c)) return { de: `f${pinta(c)}`, n: 1 };
    for (let i = 0; i < 7; i++) { const x = m.columnas[i]!, k = x.cartas.indexOf(c); if (k >= x.tapadas) return { de: `c${i}`, n: x.cartas.length - k }; }
    return null;
}

/** A dónde puede ir esa parte: primero su montón, después las columnas con cartas y al final las vacías. */
export function destinos(m: Mesa, de: Lugar, n: number): Lugar[] {
    const van = tomar(m, de, n); if (!van) return [];
    const lugares: Lugar[] = [`f${pinta(van[0]!)}`, ...[0, 1, 2, 3, 4, 5, 6].filter((i) => m.columnas[i]!.cartas.length).map((i): Lugar => `c${i}`), ...[0, 1, 2, 3, 4, 5, 6].filter((i) => !m.columnas[i]!.cartas.length).map((i): Lugar => `c${i}`)];
    // Pasar un rey solo de una columna vacía a otra no cambia nada.
    const inutil = (a: Lugar) => a[0] === "c" && de[0] === "c" && !m.columnas[num(a)]!.cartas.length && m.columnas[num(de)]!.cartas.length === n;
    return lugares.filter((a) => puede(m, { de, n, a }) && !inutil(a));
}
/** ¿Queda algo que hacer además de dar vueltas al mazo? */
export function hayJugadas(m: Mesa): boolean {
    for (let i = 0; i < 7; i++) { const c = m.columnas[i]!; for (let n = 1; n <= c.cartas.length - c.tapadas; n++) if (destinos(m, `c${i}`, n).length) return true; }
    // Con el mazo entero: cada carta que alguna vuelta deja arriba.
    let v = m; const vueltas = Math.ceil((m.mazo.length + m.pozo.length) / m.saca) + 2;
    for (let k = 0; k <= vueltas * 2; k++) { if (destinos(v, "p", 1).length) return true; if (!puede(v, "m")) break; v = jugar(v, "m"); }
    return false;
}

export const escribir = (j: Jugada) => (j === "m" ? "m" : `${j.de}${j.a}${j.n}`);
export function leer(t: string): Jugada | null {
    if (t === "m") return "m";
    const x = /^(p|c[0-6]|f[0-3])(c[0-6]|f[0-3])(\d{1,2})$/.exec(t); return x ? { de: x[1] as Lugar, a: x[2] as Lugar, n: Number(x[3]) } : null;
}
/** Rehace una partida guardada; null si alguna jugada no vale. */
export function rehacer(semilla: number, saca: Saca, jugadas: readonly string[]): Mesa[] | null {
    const mesas = [repartir(semilla, saca)];
    for (const t of jugadas) { const j = leer(t), m = mesas.at(-1)!; if (!j || !puede(m, j)) return null; mesas.push(jugar(m, j)); }
    return mesas;
}
