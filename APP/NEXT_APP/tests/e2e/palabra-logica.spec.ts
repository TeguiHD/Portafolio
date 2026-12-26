import { expect, test } from "@playwright/test";
import { azarCon } from "../../src/modules/juegos/comun/azar";
import { anotar, esCuentas, VACIAS } from "../../src/modules/juegos/comun/racha";
import { alAzar, compartir, delDia, escrita, esPalabra, leer, marcar, pistaDe, plana, RESPUESTAS, significa, teclas } from "../../src/modules/juegos/palabra/motor";
import { CHILENAS, COMUNES } from "../../src/modules/juegos/palabra/respuestas";

test("cada letra se marca tantas veces como está en la palabra", () => {
    expect(marcar("palta", "palta")).toEqual([2, 2, 2, 2, 2]);
    expect(marcar("tapar", "palta")).toEqual([1, 2, 1, 1, 0]);
    // «casas» contra «sabor»: la primera ese está en otro lugar; la segunda sobra.
    expect(marcar("casas", "sabor")).toEqual([0, 2, 1, 0, 0]);
    expect(marcar("arara", "sabor")).toEqual([1, 1, 0, 0, 0]);
    expect(marcar("ñandu", "nandu")).toEqual([0, 2, 2, 2, 2]);
});

test("las tildes no cuentan y la eñe es otra letra", () => {
    expect(plana("Ñandú")).toBe("ñandu"); expect(plana("PIÑÓN")).toBe("piñon"); expect(plana("vergüenza")).toBe("verguenza");
    expect(escrita("arbol")).toBe("árbol"); expect(escrita("piñon")).toBe("piñón");
});

test("todas las respuestas tienen cinco letras, no se repiten y se aceptan como intento", () => {
    const planas = [...COMUNES, ...Object.keys(CHILENAS)].map(plana);
    expect(planas.filter((p) => !/^[a-zñ]{5}$/.test(p))).toEqual([]);
    expect(planas.filter((p, i) => planas.indexOf(p) !== i)).toEqual([]);
    expect(RESPUESTAS.filter((p) => !esPalabra(p))).toEqual([]);
    expect(RESPUESTAS.length).toBeGreaterThan(700);
    for (const [p, que] of Object.entries(CHILENAS)) { expect(que, p).toMatch(/^[A-ZÁÉÍÓÚÑ].{4,100}\.$/); expect(significa(plana(p))).toBe(que); }
});

test("el diccionario acepta formas de uso común y rechaza lo que no es palabra", () => {
    for (const p of ["gatos", "comio", "salga", "niños", "canta", "casas", "vamos", "micro", "cueca", "abran"]) expect(esPalabra(p), p).toBe(true);
    for (const p of ["aaaaa", "xkcdq", "david", "hello", "cas"]) expect(esPalabra(p), p).toBe(false);
});

test("la del día es la misma para todos y no se repite en dos años", () => {
    const dias = Array.from({ length: 730 }, (_, i) => new Date(Date.UTC(2026, 11, 27 + i)).toISOString().slice(0, 10)), salen = dias.map(delDia);
    expect(delDia("2027-01-01")).toBe(delDia("2027-01-01")); expect(new Set(salen).size).toBe(Math.min(730, RESPUESTAS.length));
});

test("las chilenas salen con su significado y no se repite la de recién", () => {
    const azar = azarCon(7); let antes = "";
    for (let i = 0; i < 200; i++) { const p = alAzar("chilenas", azar, antes); expect(significa(p)).not.toBeNull(); expect(p).not.toBe(antes); antes = p; }
});

test("la pista muestra una letra que todavía no se ubica, y el teclado recuerda lo mejor de cada una", () => {
    expect(pistaDe([], "palta")).toBe(0); expect(pistaDe(["pasto"], "palta")).toBe(2); expect(pistaDe(["palta"], "palta")).toBe(-1);
    const t = teclas(["tapar", "palta"], "palta"); expect([t.get("p"), t.get("r"), t.get("t")]).toEqual([2, 0, 2]);
    expect(leer("pasto", "palta")).toBe("p en su lugar, a en su lugar, s no está, t en su lugar, o no está");
});

test("compartir no cuenta la palabra; la racha se corta si se salta un día", () => {
    const t = compartir("2027-01-02", "palta", ["pasto", "palta"], true);
    expect(t).toBe("Cinco letras del 02-01-2027: 2 de 6, con pista\n🟩🟩⬜🟩⬜\n🟩🟩🟩🟩🟩\nhttps://devnico.cl/juegos/cinco-letras"); expect(t).not.toContain("palta");
    let c = anotar(VACIAS, "2027-01-01", 3, true); c = anotar(c, "2027-01-01", 1, true); expect(c.jugadas).toBe(1);
    c = anotar(c, "2027-01-02", 2, true); expect([c.racha, c.mejor]).toEqual([2, 2]); c = anotar(c, "2027-01-04", 2, true); expect([c.racha, c.mejor]).toEqual([1, 2]);
    expect(esCuentas(c)).toBe(true); expect(esCuentas({ ...c, reparto: [1] })).toBe(false);
});
