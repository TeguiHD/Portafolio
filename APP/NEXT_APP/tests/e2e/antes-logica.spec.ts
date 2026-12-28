import { expect, test } from "@playwright/test";
import cartas from "../../src/modules/juegos/antes/cartas.json" with { type: "json" };
import fuentes from "../../src/modules/juegos/antes/fuentes.json" with { type: "json" };
import { aciertos, ano, anotar, armar, calza, type Carta, compartirDia, deCodigo, delDia, destino, dicho, enlaceReto, leerMarca, POR_MAZO, POR_UBICAR, VACIAS, valen, veredicto } from "../../src/modules/juegos/antes/motor";

/** Antes o después: las reglas, el mazo del día y el de un reto, y que cada fecha tenga dos fuentes que digan lo mismo. */
const TODAS = cartas as Carta[];
const c = (i: string, a: number, d: 1 | 2 | 3 = 1): Carta => ({ i, t: i, a, d, w: i });
const fecha = (n: number) => new Date(Date.UTC(2027, 0, 1 + n)).toISOString().slice(0, 10);

test("una carta va donde su año calza; si hay otra del mismo año, valen los dos lados", () => {
    const linea = [c("a", 1900), c("b", 1950)];
    expect([0, 1, 2].map((l) => calza(linea, c("x", 1920), l))).toEqual([false, true, false]);
    expect([0, 1, 2].map((l) => calza(linea, c("x", 1950), l))).toEqual([false, true, true]);
    expect(destino(linea, c("x", 1990), 0)).toBe(2); expect(destino(linea, c("x", 1800), 2)).toBe(0);
    expect(destino(linea, c("x", 1950), 2)).toBe(2); expect(destino(linea, c("x", 1950), 0)).toBe(1);
});

test("mal puesta, se corre a su lugar y no cuenta; la línea siempre queda en orden", () => {
    const mazo = [c("medio", 1900), c("antes", 1800), c("despues", 1950), c("entre", 1850)];
    const m = armar(mazo, [0, 0, 1]);
    expect(m.linea.map((x) => x.i)).toEqual(["antes", "entre", "medio", "despues"]);
    expect(m.salio).toEqual([true, false, true]); expect(aciertos(m.salio)).toBe(2); expect(m.toca).toBeNull();
    expect(dicho(armar(mazo, [0, 0]))).toBe("Fue en 1950: después de «medio»."); expect(dicho(armar(mazo, [1]))).toBe("Fue en 1800: antes de «medio»."); expect(dicho(m)).toBe("Bien: fue en 1850.");
});

test("lo guardado a medias o cambiado a mano no se acepta", () => {
    expect(valen([0, 2, 3])).toBe(true); expect(valen([])).toBe(true);
    for (const x of [[2], [0, 3], [-1], [0.5], ["0"], null, Array(POR_UBICAR + 1).fill(0)]) expect(valen(x), JSON.stringify(x)).toBe(false);
});

test("la del día es la misma para todos y no repite hechos hasta que salen todos", () => {
    const dias = Math.floor(TODAS.length / POR_MAZO), vistas = new Set<string>();
    for (let n = 0; n < dias; n++) {
        const mazo = delDia(TODAS, fecha(n)); expect(mazo).toHaveLength(POR_MAZO); expect(delDia(TODAS, fecha(n))).toEqual(mazo);
        for (const x of mazo) { expect(vistas.has(x.i), `${x.i} se repite el ${fecha(n)}`).toBe(false); vistas.add(x.i); }
    }
    expect(delDia(TODAS, "2026-12-28")).toHaveLength(POR_MAZO);
});

test("en una partida casi nunca hay dos hechos del mismo año, y siempre hay lugar a los dos lados de la primera", () => {
    let repetidos = 0;
    for (let n = 0; n < 200; n++) {
        const mazo = deCodigo(TODAS, `CODIGO${n}`), anos = mazo.map((x) => x.a);
        expect(new Set(anos).size).toBe(POR_MAZO); expect(anos.filter((a) => a < anos[0]!)).toHaveLength(4); expect(mazo.slice(1).map((x) => x.d)).toEqual(mazo.slice(1).map((x) => x.d).sort());
    }
    for (let n = 0; n < Math.floor(TODAS.length / POR_MAZO); n++) repetidos += +(new Set(delDia(TODAS, fecha(n)).map((x) => x.a)).size < POR_MAZO);
    expect(repetidos).toBeLessThanOrEqual(2);
});

test("un reto lleva el mismo mazo y la marca; una dirección cambiada a mano no rompe nada", () => {
    expect(deCodigo(TODAS, "K7M2QX")).toEqual(deCodigo(TODAS, "K7M2QX")); expect(deCodigo(TODAS, "K7M2QX")).not.toEqual(deCodigo(TODAS, "K7M2QY"));
    expect(enlaceReto({ codigo: "K7M2QX", marca: 6 })).toBe("https://devnico.cl/juegos/antes-o-despues?mazo=K7M2QX&marca=6");
    expect(["0", "8", "9", "-1", "1.5", "", null].map(leerMarca)).toEqual([0, 8, null, null, null, null, null]);
    expect([veredicto(7, 6), veredicto(2, 6), veredicto(5, 5)]).toEqual(["Ganaste: 7 contra 6", "Te ganaron: 6 contra 2", "Empate a 5"]);
});

test("la cuenta del día suma una vez y la racha se corta al saltarse uno", () => {
    let q = anotar(VACIAS, "2026-12-31", 8); expect(q).toEqual({ jugadas: 1, racha: 1, mejor: 1, perfectas: 1, ultima: "2026-12-31" }); expect(anotar(q, "2026-12-31", 2)).toBe(q);
    q = anotar(q, "2027-01-01", 3); expect(q.racha).toBe(2); q = anotar(q, "2027-01-03", 3); expect([q.racha, q.mejor, q.perfectas]).toEqual([1, 2, 1]);
    expect(compartirDia("2026-12-31", [true, false, true, true, true, true, true, false])).toBe("Antes o después del 31-12-2026: 6 de 8\n🟩🟥🟩🟩🟩🟩🟩🟥\nhttps://devnico.cl/juegos/antes-o-despues"); expect(ano(-44)).toBe("44 a. C.");
});

test("cada fecha del mazo tiene dos fuentes distintas que dicen el mismo año", () => {
    const F = fuentes as Record<string, { ano: number; fuentes: { url: string; cita: string }[] }>;
    expect(TODAS.length).toBeGreaterThanOrEqual(200); expect(Object.keys(F).sort()).toEqual(TODAS.map((x) => x.i).sort()); expect(new Set(TODAS.map((x) => x.t)).size).toBe(TODAS.length);
    for (const x of TODAS) {
        const f = F[x.i]!; expect(f.ano, x.i).toBe(x.a); expect(new Set(f.fuentes.map((y) => y.url)).size, x.i).toBeGreaterThanOrEqual(2);
        for (const y of f.fuentes) { expect(y.url, x.i).toMatch(/^https:\/\//); expect(y.cita, `${x.i}: ${y.url}`).toMatch(new RegExp(`(?<!\\d)${Math.abs(x.a)}(?!\\d)`)); }
        expect(x.t.length, x.t).toBeLessThanOrEqual(64); expect(x.t, "sin dígitos que delaten el año").not.toMatch(/\d{3,4}/); expect(x.t).not.toMatch(/[.·—]$/); expect([1, 2, 3]).toContain(x.d);
    }
});
