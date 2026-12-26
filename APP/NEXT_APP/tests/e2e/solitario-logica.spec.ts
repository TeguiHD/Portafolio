import { expect, test } from "@playwright/test";
import { acomodar, bajoLaCarta, haciaDonde } from "../../src/modules/juegos/solitario/lugares";
import { calza, destinos, donde, escribir, gano, hayJugadas, jugar, leer, puede, rehacer, repartir, todoALaVista, type Jugada, type Mesa } from "../../src/modules/juegos/solitario/motor";
import { GANABLES } from "../../src/modules/juegos/solitario/semillas";
import { resolver } from "../../src/modules/juegos/solitario/solucion";

const cartas = (m: Mesa) => [...m.mazo, ...m.pozo, ...m.columnas.flatMap((c) => c.cartas), ...m.montones.flatMap((v, p) => Array.from({ length: v }, (_, k) => p * 13 + k))];
const vacia: Mesa = { saca: 1, mazo: [], pozo: [], columnas: Array.from({ length: 7 }, () => ({ tapadas: 0, cartas: [] })), montones: [0, 0, 0, 0] };
const con = (x: Partial<Mesa>, cols: Record<number, { tapadas?: number; cartas: number[] }> = {}): Mesa => ({ ...vacia, ...x, columnas: vacia.columnas.map((c, i) => (cols[i] ? { tapadas: cols[i]!.tapadas ?? 0, cartas: cols[i]!.cartas } : c)) });

test("reparte 28 cartas en escalera y deja 24 en el mazo", () => {
    const m = repartir(5, 1); expect(m.columnas.map((c) => [c.cartas.length, c.tapadas])).toEqual([1, 2, 3, 4, 5, 6, 7].map((n, i) => [n, i])); expect(m.mazo).toHaveLength(24);
    expect(new Set(cartas(m)).size).toBe(52); expect(repartir(5, 1)).toEqual(m); expect(repartir(6, 1)).not.toEqual(m);
});

test("en una columna van bajando de a uno y cambiando de color; al hueco, solo un rey", () => {
    // 0–12 corazón, 13–25 pica, 26–38 diamante, 39–51 trébol.
    expect(calza(4, 18)).toBe(true); expect(calza(4, 5)).toBe(false); expect(calza(4, 31)).toBe(false); expect(calza(4, 17)).toBe(false); expect(calza(12, undefined)).toBe(true); expect(calza(11, undefined)).toBe(false);
});

test("mover una columna destapa la que queda, y sacar del mazo se puede deshacer dando la vuelta", () => {
    const m = con({}, { 0: { tapadas: 1, cartas: [40, 4] }, 1: { cartas: [18] } }), n = jugar(m, { de: "c0", n: 1, a: "c1" });
    expect(n.columnas[0]).toEqual({ tapadas: 0, cartas: [40] }); expect(n.columnas[1]!.cartas).toEqual([18, 4]);
    let v = con({ saca: 3, mazo: [1, 2, 3, 4, 5] }); v = jugar(v, "m"); expect(v.pozo).toEqual([5, 4, 3]); v = jugar(v, "m"); expect(v.pozo).toEqual([5, 4, 3, 2, 1]); v = jugar(v, "m"); expect([v.mazo, v.pozo]).toEqual([[1, 2, 3, 4, 5], []]);
});

test("a los montones se sube del as al rey, cada pinta en el suyo", () => {
    const m = con({ montones: [1, 0, 0, 0], pozo: [1] }, { 0: { cartas: [14] } });
    expect(puede(m, { de: "p", n: 1, a: "f0" })).toBe(true); expect(puede(m, { de: "p", n: 1, a: "f1" })).toBe(false); expect(puede(m, { de: "c0", n: 1, a: "f1" })).toBe(false);
    expect(donde(m, 0)).toEqual({ de: "f0", n: 1 }); expect(donde(m, 1)).toEqual({ de: "p", n: 1 }); expect(donde(m, 30)).toBeNull();
    // Un rey solo no se pasea de un hueco a otro.
    expect(destinos(con({}, { 0: { cartas: [12] } }), "c0", 1)).toEqual([]);
});

test("avisa cuando no queda nada que hacer y cuando ya todo está a la vista", () => {
    expect(hayJugadas(con({}, { 0: { tapadas: 1, cartas: [9, 4] }, 1: { cartas: [6] } }))).toBe(false);
    expect(hayJugadas(con({ mazo: [5, 0, 7] }, { 0: { cartas: [4] } }))).toBe(true); expect(hayJugadas(con({ saca: 3, mazo: [5, 0, 7] }, { 0: { cartas: [4] } }))).toBe(false);
    expect(todoALaVista(con({ montones: [12, 13, 13, 13] }, { 0: { cartas: [12] } }))).toBe(true); expect(todoALaVista(con({}, { 0: { tapadas: 1, cartas: [3, 4] } }))).toBe(false);
});

test("una partida guardada se rehace jugada por jugada, y una alterada se descarta", () => {
    for (const j of ["m", { de: "p", n: 1, a: "f2" }, { de: "c3", n: 11, a: "c0" }] as Jugada[]) expect(leer(escribir(j))).toEqual(j);
    expect(leer("c9f12")).toBeNull(); expect(rehacer(GANABLES[1][0]!, 1, ["m", "m"])).toHaveLength(3); expect(rehacer(GANABLES[1][0]!, 1, ["m", "pf01", "pf01"])).toBeNull();
});

test("los repartos ofrecidos se pueden ganar", () => {
    for (const saca of [1, 3] as const) {
        const l = GANABLES[saca]; expect(new Set(l).size).toBe(600);
        for (const s of [l[0]!, l[77]!, l[300]!, l[599]!]) { let m = repartir(s, saca); const sol = resolver(m, 12_000); expect(sol, `semilla ${s}`).not.toBeNull(); for (const j of sol!) { expect(puede(m, j)).toBe(true); m = jugar(m, j); } expect(gano(m)).toBe(true); }
    }
});

test("las cartas caben en la mesa, hasta en la columna más larga", () => {
    const larga = con({}, { 6: { tapadas: 6, cartas: [1, 2, 3, 4, 5, 6, 12, 24, 10, 22, 8, 20, 6 + 26, 18, 4 + 26, 16, 2 + 26, 14, 26] } });
    for (const [W, H] of [[320, 444], [343, 476], [760, 613], [980, 790]] as const) for (const m of [larga, repartir(1, 3)]) {
        const p = acomodar(m, W, H); for (const s of p.cartas.values()) { expect(s.x).toBeGreaterThanOrEqual(0); expect(s.x + p.w).toBeLessThanOrEqual(W + 0.5); expect(s.y + p.h).toBeLessThanOrEqual(H + 0.5); }
        expect(p.lugares.p!.x + p.w).toBeLessThanOrEqual(p.lugares.f0!.x);
    }
});

test("la carta cae donde más tapa, y las flechas van a la más cercana de ese lado", () => {
    const p = acomodar(repartir(1, 1), 760, 613), c2 = p.lugares.c2!;
    expect(bajoLaCarta(p, ["c1", "c2", "f0"], c2.x + 12, c2.y + 30)).toBe("c2"); expect(bajoLaCarta(p, ["f0"], c2.x, c2.y + 200)).toBeNull();
    const l = [{ id: "a", x: 0, y: 0 }, { id: "b", x: 100, y: 10 }, { id: "c", x: 0, y: 120 }]; expect(haciaDonde(l.slice(1), l[0]!, "ArrowRight")).toBe("b"); expect(haciaDonde(l.slice(1), l[0]!, "ArrowDown")).toBe("c"); expect(haciaDonde(l.slice(1), l[0]!, "ArrowLeft")).toBeNull();
});
