import { expect, test } from "@playwright/test";
import { anotarReto, leerRetos, rachaDe, RETOS, textoRetos } from "../../src/modules/juegos/comun/retos";

/** Los retos del día (src/modules/juegos/comun/retos.ts): qué se guarda, la racha y el texto para compartir. */
function almacen(inicial?: string) {
    const m = new Map<string, string>(inicial ? [["juegos:retos", inicial]] : []);
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
}

test("anota el resultado de cada juego por día y vale el último", () => {
    const a = almacen();
    anotarReto(a, "sudoku", "2027-01-02", "En 4:12"); anotarReto(a, "comuna", "2027-01-02", "En 3 intentos"); anotarReto(a, "la-feria", "2027-01-02", "900 puntos"); anotarReto(a, "la-feria", "2027-01-02", "1.200 puntos");
    expect(leerRetos(a)).toEqual({ "2027-01-02": { sudoku: "En 4:12", comuna: "En 3 intentos", "la-feria": "1.200 puntos" } });
});

test("la racha cuenta días seguidos, cruza de año y sigue viva hasta que termine el día", () => {
    const a = almacen();
    for (const f of ["2026-12-28", "2026-12-30", "2026-12-31", "2027-01-01"]) anotarReto(a, "empalme", f, "En 5 uniones");
    expect(rachaDe(leerRetos(a), "2027-01-01")).toBe(3);
    expect(rachaDe(leerRetos(a), "2027-01-02")).toBe(3);
    expect(rachaDe(leerRetos(a), "2027-01-03")).toBe(0);
    expect(rachaDe({}, "2027-01-01")).toBe(0);
});

test("lo guardado a medias o ajeno no rompe nada", () => {
    for (const malo of ["{", "null", "[]", '{"v":2,"dias":{}}', '{"v":1,"dias":null}', '{"v":1,"dias":{"ayer":{"sudoku":"x"},"2027-01-02":{"sudoku":7,"ajedrez":"x"}}}']) expect(leerRetos(almacen(malo))).toEqual({});
    expect(leerRetos(null)).toEqual({});
    const lleno = { ...almacen(), setItem() { throw new Error("QuotaExceededError"); } };
    expect(() => anotarReto(lleno, "sudoku", "2027-01-02", "En 4:12")).not.toThrow();
});

test("guarda poco más de un año", () => {
    const a = almacen();
    for (let i = 0; i < 450; i++) anotarReto(a, "sudoku", new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10), "En 4:12");
    const dias = Object.keys(leerRetos(a)).sort();
    expect(dias).toHaveLength(400);
    expect(dias.at(-1)).toBe("2028-03-25");
});

test("el texto para compartir dice cuántos, cuáles y la racha, sin contar la respuesta", () => {
    const dias = { "2027-01-01": { sudoku: "En 5:00" }, "2027-01-02": { sudoku: "En 4:12", comuna: "En 3 intentos" } };
    expect(textoRetos(dias, "2027-01-02", "https://devnico.cl")).toBe("Retos de hoy (2-01-2027): 2 de 7\n💡⚫💡⚫⚫⚫⚫\nSudoku: En 4:12\nComuna: En 3 intentos\n2 días seguidos\nhttps://devnico.cl/juegos#hoy");
    expect(RETOS).toHaveLength(7);
});
