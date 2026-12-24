import { bajada, botables, calza, esComodin, LARGO, pinta, puedePegar, puntos, tarea, valor, type Clase, type Jugada, type Mesa } from "./motor";

/**
 * El bot de la carioca. Mira solo lo que vería una persona: su mano, el pozo, la mesa y cuántas cartas tiene cada quien. Mide qué
 * tan cerca está de la tarea de la ronda y bota lo que menos sirve. En fácil se equivoca a propósito y casi no mira el pozo.
 */
export type NivelBot = "facil" | "medio" | "dificil";

/** Cuánto aporta cada carta a lo que pide la ronda: pares para los tríos, vecinas de la misma pinta para las escalas. */
export function apego(pide: readonly Clase[], mano: readonly number[]): Map<number, number> {
    const t = pide.filter((c) => c === "trio").length, e = pide.filter((c) => c === "escala").length, sucia = pide.includes("sucia"), sale = new Map<number, number>();
    for (const c of mano) {
        if (esComodin(c)) { sale.set(c, 99); continue; }
        let n = 0; const v = valor(c), p = pinta(c), otras = mano.filter((x) => x !== c && !esComodin(x));
        if (sucia) { sale.set(c, otras.some((x) => valor(x) === v) ? 0.2 : 6); continue; }
        if (t) { const igual = otras.filter((x) => valor(x) === v).length; n += [0, 3.2, 6, 4.5][Math.min(3, igual)]! * (t >= e ? 1.15 : 1); }
        if (e) {
            // Mejor grupo de cuatro seguidas en que cabe: cuántas de las otras tres ya están.
            const hay = new Set(otras.filter((x) => pinta(x) === p).map(valor)); let mejor = 0;
            for (let de = 0; de < 4; de++) { let k = 0; for (let i = 0; i < 4; i++) { const w = ((v - 1 - de + i + 26) % 13) + 1; if (w !== v && hay.has(w)) k++; } mejor = Math.max(mejor, k); }
            n += [0, 1.5, 4, 6.4][mejor]! * (e >= t ? 1.15 : 1);
            if (otras.some((x) => pinta(x) === p && valor(x) === v)) n -= 1.1;
        }
        sale.set(c, n);
    }
    return sale;
}
/** Los mejores grupos que ya hay en la mano para cada juego que pide la ronda, sin repetir cartas ni contar comodines. */
export function mejores(pide: readonly Clase[], mano: readonly number[]): number[][] {
    const usadas = new Set<number>(), sale = pide.map((): number[] => []);
    // Las escalas primero: es lo que más cuesta juntar.
    for (const i of pide.map((_, k) => k).sort((x, y) => Number(pide[y] !== "trio") - Number(pide[x] !== "trio"))) {
        const libres = mano.filter((c) => !usadas.has(c) && !esComodin(c)), clase = pide[i]!; let mejor: number[] = [];
        if (clase === "sucia") mejor = [...new Map(libres.map((c) => [valor(c), c])).values()].sort((x, y) => valor(x) - valor(y));
        else if (clase === "trio") { const por = new Map<number, number[]>(); for (const c of libres) por.set(valor(c), [...(por.get(valor(c)) ?? []), c]); for (const cs of por.values()) if (cs.length > mejor.length) mejor = cs.slice(0, 3); }
        else for (let p = 0; p < 4; p++) { const hay = new Map(libres.filter((c) => pinta(c) === p).map((c) => [valor(c), c])); for (let de = 0; de < 13; de++) { const cs: number[] = []; for (let k = 0; k < 4; k++) { const c = hay.get(((de + k) % 13) + 1); if (c !== undefined) cs.push(c); } if (cs.length > mejor.length) mejor = cs; } }
        for (const c of mejor) usadas.add(c); sale[i] = mejor;
    }
    return sale;
}
/** Cuántas cartas lleva cada juego que pide la ronda, para los puntos bajo la mano: completos si ya alcanza para bajarse, con o sin comodín. */
export const llevas = (pide: readonly Clase[], mano: readonly number[]): number[] => (bajada(pide, mano) ? pide.map((c) => LARGO[c]) : mejores(pide, mano).map((g) => g.length));
/** Qué tan avanzada va la tarea. Mayor es mejor. */
export function avance(pide: readonly Clase[], mano: readonly number[]): number {
    const comodines = mano.filter(esComodin).length, g = mejores(pide, mano); if (pide[0] === "sucia") return g[0]!.length + Math.min(1, comodines);
    const faltan = pide.reduce((a, c, i) => a + LARGO[c] - g[i]!.length, 0);
    return g.reduce((a, x) => a + x.length ** 2, 0) + Math.min(comodines, pide.length, faltan) * 4.5 - faltan * 1.5;
}
/** Cartas que alguien podría botar en la mesa: regalarlas ayuda a quien ya se bajó. */
const regala = (m: Mesa, c: number) => m.juegos.some((j) => calza(j, c)) && m.bajo.some((b, p) => b >= 0 && p !== m.turno);

export function pensar(m: Mesa, nivel: NivelBot, azar: () => number): Jugada {
    const p = m.turno, mano = m.manos[p]!, pide = tarea(m), abajo = m.bajo[p]! >= 0, torpe = nivel === "facil" ? 0.35 : nivel === "medio" ? 0.08 : 0;
    if (m.paso === "roba") {
        const c = m.pozo.at(-1); if (c === undefined) return { que: "mazo" }; if (!m.mazo.length && m.pozo.length < 2) return { que: "pozo" };
        if (azar() < torpe) return { que: "mazo" };
        if (abajo) return { que: puedePegar(m) && m.juegos.some((j) => calza(j, c)) ? "pozo" : "mazo" };
        if (bajada(pide, [...mano, c])) return { que: "pozo" };
        const gana = avance(pide, [...mano, c]) - avance(pide, mano);
        return { que: gana >= (nivel === "dificil" ? 2.5 : 3) ? "pozo" : "mazo" };
    }
    if (!abajo) { const b = bajada(pide, mano); if (b && azar() >= torpe * 0.6) return { que: "baja", juegos: b }; }
    if (abajo && puedePegar(m)) {
        // Primero las que valen más. Los comodines al final: en una escala tapan un lugar.
        for (const c of [...mano].sort((a, b) => Number(esComodin(a)) - Number(esComodin(b)) || puntos(b) - puntos(a))) { const i = m.juegos.findIndex((j) => calza(j, c)); if (i >= 0) return { que: "pega", carta: c, juego: i }; }
    }
    const ap = apego(pide, mano), ops = botables(m), cerca = m.manos.some((x, i) => i !== p && x.length <= 4);
    if (azar() < torpe) return { que: "bota", carta: ops[Math.floor(azar() * ops.length)]! };
    const base = abajo ? 0 : avance(pide, mano);
    const nota = (c: number) => (abajo ? 0 : (base - avance(pide, mano.filter((x) => x !== c))) * 2.2 + ap.get(c)! * 0.8) - puntos(c) * (abajo ? 1 : cerca ? 0.35 : 0.09) + (nivel !== "facil" && regala(m, c) ? 4 : 0) + azar() * 0.01;
    let mejor = ops[0]!, menor = Infinity; for (const c of ops) { const n = nota(c); if (n < menor) { menor = n; mejor = c; } }
    return { que: "bota", carta: mejor };
}
