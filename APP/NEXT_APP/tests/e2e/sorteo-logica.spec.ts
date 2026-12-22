import { expect, test } from "@playwright/test";
import { actaDeSorteo, contarRepetidos, gruposDe, leerNombres, numerosAlAzar, repartirEnGrupos } from "../../src/lib/tools/sorteo";

test("la lista acepta líneas, comas y filas de planilla; quitar repetidos ignora mayúsculas y espacios", () => {
    expect(leerNombres("Ana\n Beto ; Cata,\tDani\n\n")).toEqual(["Ana", "Beto", "Cata", "Dani"]);
    expect(leerNombres("Ana\nana \nJosé  Luis\nJosé Luis\nÑandú\nñandú")).toHaveLength(6);
    expect(leerNombres("Ana\nana \nJosé  Luis\nJosé Luis\nÑandú\nñandú", true)).toEqual(["Ana", "José Luis", "Ñandú"]);
    expect(contarRepetidos(["Ana", "ana", "Beto"])).toBe(1);
    expect(leerNombres("O'Higgins")).toEqual(["O'Higgins"]);
    expect(leerNombres(Array.from({ length: 1500 }, (_, i) => `p${i}`).join("\n"))).toHaveLength(1000);
});
test("los grupos quedan parejos y nadie falta ni se repite", () => {
    const gente = Array.from({ length: 23 }, (_, i) => `p${i}`);
    const grupos = repartirEnGrupos(gente, 5);
    expect(grupos.map((g) => g.length).sort()).toEqual([4, 4, 5, 5, 5]);
    expect(new Set(grupos.flat()).size).toBe(23);
    expect(gruposDe(23, 5)).toBe(5);
    expect(gruposDe(20, 5)).toBe(4);
    expect(repartirEnGrupos(["Ana"], 4)).toEqual([["Ana"]]);
});
test("los números salen dentro del rango, sin repetir y parejos", () => {
    const todos = numerosAlAzar(1, 10, 99);
    expect([...todos].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(numerosAlAzar(5, -5, 11).sort((a, b) => a - b)).toEqual([-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5]);
    // Un rango enorme no arma la lista en memoria.
    const grandes = numerosAlAzar(1, 1_000_000_000, 100);
    expect(new Set(grandes).size).toBe(100);
    expect(Math.max(...grandes)).toBeLessThanOrEqual(1_000_000_000);
    const veces = new Map<number, number>();
    for (let i = 0; i < 6000; i++) for (const n of numerosAlAzar(1, 6, 1)) veces.set(n, (veces.get(n) ?? 0) + 1);
    for (let n = 1; n <= 6; n++) expect(veces.get(n)!, `cara ${n}`).toBeGreaterThan(820); // esperado 1.000, desviación 29
});
test("el acta trae la fecha, los ganadores en orden y la lista completa", () => {
    const acta = actaDeSorteo({ cuando: new Date(2026, 11, 22, 18, 30, 5), participantes: ["Ana", "Beto", "Cata"], ganadores: ["Cata", "Ana"] });
    expect(acta).toContain("22 de diciembre de 2026");
    expect(acta).toContain("Ganadores, en el orden en que salieron (2)\n1. Cata\n2. Ana");
    expect(acta).toContain("Participantes (3)\n1. Ana\n2. Beto\n3. Cata");
});
