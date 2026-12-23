import { cantar, enJuego, minimo, PINTAS, seCalza, seDuda, suma, tirar, ultimo, vivos, type Canto, type Mesa, type Pinta, type Respuesta } from "./motor";

/**
 * Quién juega contra ti. El bot ve solo sus dados y lo que se ha cantado: fácil calcula a ojo; medio saca la cuenta exacta de
 * qué tan probable es cada canto; difícil además supone qué tiene cada uno por lo que cantó y juega la ronda muchas veces en su
 * cabeza antes de decidir.
 */
export type NivelBot = "facil" | "medio" | "dificil";
export type Jugada = { que: "canta"; canto: Canto } | { que: Respuesta };
export interface Vista { mesa: Mesa; yo: number; mano: readonly number[] }

/** Probabilidad de que salgan k o más entre n dados, con ases comodines (1 de 3) o sin ellos (1 de 6). */
const COLA = [1 / 6, 1 / 3].map((p) => Array.from({ length: 31 }, (_, n) => {
    const justo = Array<number>(n + 2).fill(0); justo[0] = (1 - p) ** n;
    for (let k = 1; k <= n; k++) justo[k] = (justo[k - 1]! * (n - k + 1) * p) / (k * (1 - p));
    const cola = Array<number>(n + 2).fill(0); for (let k = n; k >= 0; k--) cola[k] = cola[k + 1]! + justo[k]!;
    return cola;
}));
export const alMenos = (k: number, n: number, comodin: boolean): number => (k <= 0 ? 1 : k > n ? 0 : COLA[comodin ? 1 : 0]![n]![k]!);
export const justos = (k: number, n: number, comodin: boolean): number => (k < 0 || k > n ? 0 : alMenos(k, n, comodin) - alMenos(k + 1, n, comodin));
const mios = (mano: readonly number[], p: Pinta, obliga: boolean): number => { let n = 0; for (const d of mano) if (suma(d, p, obliga)) n++; return n; };
/** Qué tan probable es que un canto sea verdad, para quien tiene esa mano. */
export const probable = (m: Mesa, mano: readonly number[], c: Canto): number => alMenos(c.cantidad - mios(mano, c.pinta, m.obliga), enJuego(m) - mano.length, c.pinta !== 1 && !m.obliga);

interface Opcion { jugada: Jugada; vale: number }
/** Todo lo que se puede hacer y cuánto conviene: 1 es no perder un dado; más, que lo pierda otro o recuperar uno. */
function opciones(v: Vista, premio: number): Opcion[] {
    const { mesa: m, mano } = v, sale: Opcion[] = [], c = ultimo(m), otros = enJuego(m) - mano.length;
    if (c && seDuda(m)) {
        sale.push({ jugada: { que: "duda" }, vale: (1 - probable(m, mano, c)) * (1 + premio) });
        if (seCalza(m)) sale.push({ jugada: { que: "calza" }, vale: justos(c.cantidad - mios(mano, c.pinta, m.obliga), otros, c.pinta !== 1 && !m.obliga) * (mano.length < 5 ? 1.9 : 1) });
    }
    for (const pinta of PINTAS) {
        const n = minimo(m, pinta); if (n === null) continue;
        const tengo = mios(mano, pinta, m.obliga), comodin = pinta !== 1 && !m.obliga;
        for (let q = n; q <= Math.min(n + 2, otros + mano.length); q++) {
            const cierto = alMenos(q - tengo, otros, comodin), afuera = alMenos(q, otros + mano.length, comodin), dudan = 1 / (1 + Math.exp((afuera - 0.42) * 7));
            sale.push({ jugada: { que: "canta", canto: { cantidad: q, pinta } }, vale: 1 - dudan * (1 - cierto) + dudan * cierto * premio });
        }
    }
    return sale;
}
const mejor = (o: Opcion[], azar: () => number, duda: number): Jugada => { let b = o[0]!, t = -Infinity; for (const x of o) { const q = x.vale + azar() * duda; if (q > t) { t = q; b = x; } } return b.jugada; };
const premioDe = (m: Mesa) => 0.5 / Math.max(1, vivos(m) - 1);
const medio = (v: Vista, azar: () => number): Jugada => mejor(opciones(v, premioDe(v.mesa)), azar, 0.05);

/** A ojo: cuenta los suyos y supone un tercio del resto, con error. Le cuesta dudar y casi nunca calza. */
function facil(v: Vista, azar: () => number): Jugada {
    const { mesa: m, mano } = v, c = ultimo(m), otros = enJuego(m) - mano.length, creo = (p: Pinta) => mios(mano, p, m.obliga) + otros / (p === 1 || m.obliga ? 6 : 3) + (azar() - 0.5) * (1.4 + otros * 0.12);
    if (c && creo(c.pinta) < c.cantidad - 0.6) return { que: "duda" };
    const puede = PINTAS.flatMap((p) => { const n = minimo(m, p); return n === null ? [] : [{ p, n, sobra: creo(p) - n }]; }).sort((a, b) => b.sobra - a.sobra), x = puede[0];
    if (!x || (c && x.sobra < -1.4)) return { que: "duda" };
    return { que: "canta", canto: { pinta: x.p, cantidad: x.n + (x.sobra > 1.6 && azar() < 0.4 ? 1 : 0) } };
}

/** Una mano posible para cada rival: quien cantó una pinta, seguramente la tiene. */
function suponer(v: Vista, azar: () => number): number[][] {
    const { mesa: m, yo } = v;
    return m.dados.map((n, p) => {
        if (p === yo) return [...v.mano]; if (!n) return [];
        const dijo = m.dichos.filter((d) => d.de === p); if (!dijo.length) return tirar(n, azar);
        // Se sortea hasta que la mano calce con lo que cantó; el tope evita quedarse pegado con quien siempre blufea.
        for (let i = 0; ; i++) { const mano = tirar(n, azar); let peso = 1; for (const d of dijo) peso *= Math.min(1, (0.45 + mios(mano, d.pinta, m.obliga)) / 2.6); if (i > 11 || azar() < peso) return mano; }
    });
}
/** Lo que le deja a `yo` una ronda jugada hasta el final desde aquí. */
function hastaElFinal(m: Mesa, manos: number[][], yo: number, primera: Jugada, azar: () => number, otro: number): number {
    let j = primera;
    for (let i = 0; i < 40; i++) {
        if (j.que === "canta") { m = cantar(m, j.canto); j = medio({ mesa: m, yo: m.turno, mano: manos[m.turno]! }, azar); continue; }
        const c = ultimo(m)!; let hay = 0; for (const x of manos) hay += mios(x, c.pinta, m.obliga);
        if (j.que === "calza") return hay === c.cantidad ? (m.turno === yo ? (manos[yo]!.length < 5 ? 0.8 : 0) : -otro) : m.turno === yo ? -1 : otro;
        return (hay >= c.cantidad ? m.turno : c.de) === yo ? -1 : otro;
    }
    return 0;
}
function dificil(v: Vista, azar: () => number, limite: number): Jugada {
    const m = v.mesa, otro = 1 / Math.max(1, vivos(m) - 1), candidatas = opciones(v, premioDe(m)).sort((a, b) => b.vale - a.vale).slice(0, 9), suma = candidatas.map((c) => c.vale * 0.02);
    if (candidatas.length === 1) return candidatas[0]!.jugada;
    const hasta = performance.now() + limite;
    // Todas las jugadas se prueban en los mismos mundos: así se comparan entre ellas y no con la suerte.
    for (let n = 0; n < 260 && (n < 24 || performance.now() < hasta); n++) { const manos = suponer(v, azar); candidatas.forEach((c, i) => { suma[i]! += hastaElFinal(m, manos, v.yo, c.jugada, azar, otro); }); }
    let b = 0; suma.forEach((s, i) => { if (s > suma[b]!) b = i; });
    return candidatas[b]!.jugada;
}
export const pensar = (v: Vista, nivel: NivelBot, azar: () => number, limite = 40): Jugada => (nivel === "facil" ? facil(v, azar) : nivel === "medio" ? medio(v, azar) : dificil(v, azar, limite));
