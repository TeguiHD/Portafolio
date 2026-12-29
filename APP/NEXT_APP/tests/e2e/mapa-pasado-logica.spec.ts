import { expect, test } from "@playwright/test";
import { aDia, aniosAntes, type Periodo } from "../../src/modules/mapa/pagina/periodos";
import { filaDeChile, filaDeLugar, enPeriodo, tiraDoble, zonasDePeriodo, type Diaria } from "../../src/modules/mapa/pagina/pasado";
import { trazaDoble } from "../../src/modules/mapa/pagina/tiras";
import { escribeEnlace, leeEnlace } from "../../src/modules/mapa/pagina/enlace";

const p = (de: string, a: string): Periodo => ({ de: aDia(de)!, a: aDia(a)! });
const CENTROS = new Map([[1, { n: "Arica", la: -18.48, lo: -70.3 }], [2, { n: "Temuco", la: -38.73, lo: -72.6 }], [3, { n: "Osorno", la: -40.57, lo: -73.1 }], [4, { n: "Castro", la: -42.48, lo: -73.8 }]]);
const ABRIL = p("2026-04-01", "2026-04-30"), ANTES = aniosAntes(ABRIL, 1);
/** Temuco: 3 mm diarios contra 6. Osorno: 5 contra 2. Castro: igual. Arica: sin dato el año anterior. */
const lluvia: Diaria = { id: "lluvia", modo: "suma", desde: aDia("2025-01-01")!, hasta: aDia("2026-12-27")!, umbral: { absoluto: 10, relativo: 0.2 }, comunas: [1, 2, 3, 4], fuente: { n: "DMC", url: "https://climatologia.meteochile.gob.cl/" },
    valor: (c, d) => { const y = d >= aDia("2026-01-01")!; return c === 1 ? (y ? 0 : null) : c === 2 ? (y ? 3 : 6) : c === 3 ? (y ? 5 : 2) : 4; } };

test("un período se nombra como lo diría una persona", () => {
    const dice = (de: string, a: string) => enPeriodo(p(de, a));
    expect(dice("2025-04-01", "2025-04-30")).toBe("en abril de 2025"); expect(dice("2024-02-01", "2024-02-29")).toBe("en febrero de 2024"); expect(dice("2025-01-01", "2025-12-31")).toBe("en 2025");
    expect(dice("2025-04-03", "2025-04-03")).toBe("el 3 de abril de 2025"); expect(dice("2025-04-03", "2025-04-09")).toBe("entre el 3 y el 9 de abril de 2025");
    expect(dice("2025-03-01", "2025-05-31")).toBe("entre marzo y mayo de 2025"); expect(dice("2025-03-28", "2025-04-03")).toBe("entre el 28 de marzo y el 3 de abril de 2025");
    expect(dice("2024-12-20", "2025-01-05")).toBe("entre el 20 de diciembre de 2024 y el 5 de enero de 2025"); expect(dice("2024-11-01", "2025-01-31")).toBe("entre noviembre de 2024 y enero de 2025");
});

test("Chile: la fila cuenta comunas, y las que no tienen dato no cuentan en ninguna", () => {
    expect(filaDeChile(lluvia, ABRIL, ANTES, CENTROS)).toMatchObject({ id: "lluvia", cifra: "1", unidad: "de 3 comunas con menos lluvia", nota: "Con más, 1. Parecido, 1. Sin dato, 1" });
    expect(filaDeChile({ ...lluvia, valor: () => null }, ABRIL, ANTES, CENTROS)).toMatchObject({ cifra: null, unidad: "Sin datos para esas fechas" });
    const focos: Diaria = { ...lluvia, id: "fuego", valor: (c, d) => (c === 2 && d >= aDia("2026-01-01")! ? 2 : 0) };
    expect(filaDeChile(focos, ABRIL, ANTES, CENTROS), "lo que se cuenta se suma en todo Chile").toMatchObject({ cifra: "60", unidad: "focos de calor", nota: "Ninguno en abril de 2025" });
    expect(filaDeChile(focos, ANTES, ABRIL, CENTROS)).toMatchObject({ cifra: "0", unidad: "focos de calor", nota: "60 en abril de 2026" });
});

test("un lugar: las dos cifras y si fue más, menos o parecido", () => {
    const en = (c: number) => filaDeLugar(lluvia, c, ABRIL, ANTES, null);
    expect(en(2)).toMatchObject({ cifra: "90", unidad: "mm", nota: "Menos que en abril de 2025: 180 mm" }); expect(en(3)).toMatchObject({ cifra: "150", nota: "Más que en abril de 2025: 60 mm" });
    expect(en(4)).toMatchObject({ cifra: "120", nota: "Parecido a abril de 2025: 120 mm" }); expect(en(1), "hay dato de un solo lado").toMatchObject({ cifra: "0", unidad: "mm", nota: "Sin datos en abril de 2025" });
    expect(filaDeLugar(lluvia, 4, ABRIL, p("2025-04-03", "2025-04-09"), null).nota).toBe("Más que entre el 3 y el 9 de abril de 2025: 28 mm");
});

test("las comunas se ordenan por cuánto cambiaron; sin comparar, por cuánto hubo", () => {
    const z = zonasDePeriodo(lluvia, ABRIL, ANTES, CENTROS)!; expect(z.lista.map((x) => [x.n, x.dice])).toEqual([["Osorno", "150 mm, antes 60"], ["Temuco", "90 mm, antes 180"]]);
    expect(z.regla).toBe("Con 10 mm y 20 % o más de diferencia");
    const sola = zonasDePeriodo(lluvia, ABRIL, null, CENTROS)!; expect(sola.lista.map((x) => x.n)).toEqual(["Osorno", "Castro", "Temuco"]); expect(sola.lista[0]).toMatchObject({ dice: "150 mm", peso: 1 });
    expect(zonasDePeriodo({ ...lluvia, valor: () => null }, ABRIL, ANTES, CENTROS)).toBeNull();
});

test("la tira lleva los dos períodos en la misma escala y deja cortado lo que no se sabe", () => {
    const t = tiraDoble(lluvia, ABRIL, ANTES, CENTROS), hay = (l: (number | null)[]) => l.filter((x) => x !== null);
    expect(t.max).toBe(180); expect(trazaDoble(t).a.startsWith("M")).toBe(true); expect(trazaDoble({ ...t, a: [10, 20], b: [10, null, 20], min: 10, max: 20 }, true).b.match(/M/g), "un hueco corta la línea").toHaveLength(2); expect(hay(t.a)).toEqual([0, 90, 150, 120]); expect(hay(t.b!)).toEqual([180, 60, 120]); expect(tiraDoble(lluvia, ABRIL, null, CENTROS).b).toBeNull();
});

test("la dirección guarda las fechas, y unas mal escritas vuelven a ahora", () => {
    const v = { ver: "lluvia" as const, en: null, paso: 0, fechas: { de: "2026-04-01", a: "2026-04-30", contra: "anio" as const } };
    const e = escribeEnlace(v); expect(e).toBe("#ver=lluvia&de=2026-04-01&a=2026-04-30"); expect(leeEnlace(e)).toEqual(v); expect(leeEnlace(`${e}&contra=nada`).fechas).toEqual({ ...v.fechas, contra: "nada" });
    for (const x of ["de=2026-04-31&a=2026-05-02", "de=2026-04-10&a=2026-04-01", "de=2026-04-10", "a=2026-04-10"]) expect(leeEnlace(`#ver=lluvia&${x}`).fechas, x).toBeNull();
});
