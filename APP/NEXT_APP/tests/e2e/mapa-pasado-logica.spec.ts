import { expect, test } from "@playwright/test";
import { aDia, aniosAntes, resume, type Periodo, type Valor } from "../../src/modules/mapa/pagina/periodos";
import { filaDeChile, filaDeLugar, enPeriodo, tiraDoble, zonasDePeriodo, type Diaria } from "../../src/modules/mapa/pagina/pasado";
import { trazaDoble } from "../../src/modules/mapa/pagina/tiras";
import { escribeEnlace, leeEnlace } from "../../src/modules/mapa/pagina/enlace";

const p = (de: string, a: string): Periodo => ({ de: aDia(de)!, a: aDia(a)! });
const CENTROS = new Map([[1, { n: "Arica", la: -18.48, lo: -70.3 }], [2, { n: "Temuco", la: -38.73, lo: -72.6 }], [3, { n: "Osorno", la: -40.57, lo: -73.1 }], [4, { n: "Castro", la: -42.48, lo: -73.8 }]]);
const ABRIL = p("2026-04-01", "2026-04-30"), ANTES = aniosAntes(ABRIL, 1);
/** Temuco: 3 mm diarios contra 6. Osorno: 5 contra 2. Castro: igual. Arica: sin dato el año anterior. */
const con = (v: Valor): Diaria["en"] => (c, x) => resume(v, c, x, "suma");
const lluvia: Diaria = { id: "lluvia", desde: aDia("2025-01-01")!, hasta: aDia("2026-12-27")!, provisorio: aDia("2026-12-01")!, umbral: { absoluto: 10, relativo: 0.2, dias: 1 }, dia: "lluvia", estimadas: new Set(), sinCobertura: new Set(), comunas: [1, 2, 3, 4], fuente: { n: "DMC", url: "https://climatologia.meteochile.gob.cl/" }, faltan: () => 0,
    en: con((c, d) => { const y = d >= aDia("2026-01-01")!; return c === 1 ? (y ? 0 : null) : c === 2 ? (y ? 3 : 6) : c === 3 ? (y ? 5 : 2) : 4; }) };

test("un período se nombra como lo diría una persona", () => {
    const dice = (de: string, a: string) => enPeriodo(p(de, a));
    expect(dice("2025-04-01", "2025-04-30")).toBe("en abril de 2025"); expect(dice("2024-02-01", "2024-02-29")).toBe("en febrero de 2024"); expect(dice("2025-01-01", "2025-12-31")).toBe("en 2025");
    expect(dice("2025-04-03", "2025-04-03")).toBe("el 3 de abril de 2025"); expect(dice("2025-04-03", "2025-04-09")).toBe("entre el 3 y el 9 de abril de 2025");
    expect(dice("2025-03-01", "2025-05-31")).toBe("entre marzo y mayo de 2025"); expect(dice("2025-03-28", "2025-04-03")).toBe("entre el 28 de marzo y el 3 de abril de 2025");
    expect(dice("2024-12-20", "2025-01-05")).toBe("entre el 20 de diciembre de 2024 y el 5 de enero de 2025"); expect(dice("2024-11-01", "2025-01-31")).toBe("entre noviembre de 2024 y enero de 2025");
});

test("Chile: la fila cuenta comunas, y las que no tienen dato no cuentan en ninguna", () => {
    expect(filaDeChile(lluvia, ABRIL, ANTES, CENTROS)).toMatchObject({ id: "lluvia", cifra: "1", unidad: "de 3 comunas con menos lluvia", nota: "Con más, 1. Parecido, 1. Sin datos completos, 1" });
    expect(filaDeChile({ ...lluvia, en: () => null }, ABRIL, ANTES, CENTROS)).toMatchObject({ cifra: null, unidad: "Sin datos para esas fechas" });
    const focos: Diaria = { ...lluvia, id: "fuego", en: con((c, d) => (c === 2 && d >= aDia("2026-01-01")! ? 2 : 0)) };
    expect(filaDeChile(focos, ABRIL, ANTES, CENTROS), "lo que se cuenta se suma en todo Chile").toMatchObject({ cifra: "60", unidad: "focos de calor", nota: "Ninguno en abril de 2025" });
    expect(filaDeChile(focos, ANTES, ABRIL, CENTROS)).toMatchObject({ cifra: "0", unidad: "focos de calor", nota: "60 en abril de 2026" });
});

test("un lugar: las dos cifras y si fue más, menos o parecido", () => {
    const en = (c: number) => filaDeLugar(lluvia, c, ABRIL, ANTES, null, CENTROS);
    expect(en(2)).toMatchObject({ cifra: "90", unidad: "mm", nota: "Menos que en abril de 2025: 180 mm" }); expect(en(3)).toMatchObject({ cifra: "150", nota: "Más que en abril de 2025: 60 mm" });
    expect(en(4)).toMatchObject({ cifra: "120", nota: "Parecido a abril de 2025: 120 mm" }); expect(en(1), "hay dato de un solo lado").toMatchObject({ cifra: "0", unidad: "mm", nota: "Sin datos en abril de 2025" });
    expect(filaDeLugar(lluvia, 4, ABRIL, p("2025-04-03", "2025-04-09"), null, CENTROS).nota).toBe("Más que entre el 3 y el 9 de abril de 2025: 28 mm");
});

test("las comunas se ordenan por cuánto cambiaron; sin comparar, por cuánto hubo", () => {
    const z = zonasDePeriodo(lluvia, ABRIL, ANTES, CENTROS)!; expect(z.lista.map((x) => [x.n, x.dice])).toEqual([["Osorno", "150 mm, antes 60"], ["Temuco", "90 mm, antes 180"]]);
    expect(z.regla).toBe("Con 10 mm y 20 % o más de diferencia");
    const sola = zonasDePeriodo(lluvia, ABRIL, null, CENTROS)!; expect(sola.lista.map((x) => x.n)).toEqual(["Osorno", "Castro", "Temuco"]); expect(sola.lista[0]).toMatchObject({ dice: "150 mm", peso: 1 });
    expect(zonasDePeriodo({ ...lluvia, en: () => null }, ABRIL, ANTES, CENTROS)).toBeNull();
});

test("sin un umbral medido, o en un tramo demasiado corto, van las dos cifras y no se dice más ni menos", () => {
    const viento: Diaria = { ...lluvia, id: "viento", umbral: null }, corto: Diaria = { ...lluvia, umbral: { absoluto: 10, relativo: 0.2, dias: 7 } }, dias = p("2026-04-01", "2026-04-03");
    expect(filaDeLugar(viento, 2, ABRIL, ANTES, null, CENTROS)).toMatchObject({ cifra: "90", unidad: "km/h de máxima, en promedio", nota: "En abril de 2025, 180 km/h" });
    expect(filaDeChile(viento, ABRIL, ANTES, CENTROS)).toMatchObject({ cifra: "150", nota: "Lo más alto, en Osorno" });
    expect(zonasDePeriodo(viento, ABRIL, ANTES, CENTROS)!.lista.every((z) => z.juicio === null)).toBe(true);
    expect(filaDeLugar(corto, 2, dias, aniosAntes(dias, 1), null, CENTROS).nota).toBe("Entre el 1 y el 3 de abril de 2025, 18 mm"); expect(filaDeChile(corto, dias, aniosAntes(dias, 1), CENTROS).nota).toBe("Lo más alto, en Osorno. Para comparar hacen falta 7 días");
});

test("un mismo sismo está en varias comunas: en todo Chile no se suman", () => {
    const s: Diaria = { ...lluvia, id: "sismos", umbral: { absoluto: 3, relativo: 0, dias: 1 }, en: (c) => (c === 1 ? 5 : c === 2 ? 1 : 0) };
    expect(filaDeChile(s, ABRIL, null, CENTROS)).toMatchObject({ cifra: "5", unidad: "sismos de 4,2 o más a menos de 100 km", nota: "Lo más alto, en Arica" });
    expect(filaDeLugar(s, 2, ABRIL, null, null, CENTROS)).toMatchObject({ cifra: "1", unidad: "sismo de 4,2 o más a menos de 100 km" }); expect(filaDeChile({ ...s, en: () => 0 }, ABRIL, null, CENTROS)).toMatchObject({ cifra: "0", nota: "En ninguna comuna" });
});

test("a una suma con días sin dato le falta lluvia, y se dice", () => {
    expect(filaDeLugar({ ...lluvia, faltan: (_, x) => (x.de === ABRIL.de ? 2 : 0) }, 3, ABRIL, ANTES, null, CENTROS).nota).toBe("Más que en abril de 2025: 60 mm. Faltan 2 de 30 días");
    expect(filaDeLugar({ ...lluvia, faltan: () => 1 }, 3, ABRIL, null, null, CENTROS).nota).toBe("Falta 1 de 30 días");
    // Al menor le faltan días: podría haber llovido tanto como en el otro. Van las dos cifras y no se dice «menos».
    expect(filaDeLugar({ ...lluvia, faltan: (_, x) => (x.de === ABRIL.de ? 2 : 0) }, 2, ABRIL, ANTES, null, CENTROS).nota).toBe("En abril de 2025, 180 mm. Faltan 2 de 30 días");
    expect(filaDeLugar({ ...lluvia, faltan: (_, x) => (x.de === ABRIL.de ? 0 : 3) }, 3, ABRIL, ANTES, null, CENTROS).nota).toBe("En abril de 2025, 60 mm con 3 días sin dato");
    expect(filaDeLugar({ ...lluvia, faltan: (_, x) => (x.de === ABRIL.de ? 0 : 1) }, 2, ABRIL, ANTES, null, CENTROS).nota).toBe("Menos que en abril de 2025: 180 mm con 1 día sin dato");
    // En el país entran solo las que tienen todos los días, y la lista dice lo mismo que el conteo.
    const huecos: Diaria = { ...lluvia, faltan: (c) => (c === 2 ? 1 : 0) }; expect(filaDeChile(huecos, ABRIL, ANTES, CENTROS)).toMatchObject({ cifra: "1", unidad: "de 2 comunas con más lluvia", nota: "Con menos, 0. Parecido, 1. Sin datos completos, 2" });
    expect(zonasDePeriodo(huecos, ABRIL, ANTES, CENTROS)!.lista.map((x) => x.n)).toEqual(["Osorno"]);
});

test("sin estación propia va la de la comuna más cercana, con su nombre y su distancia; lejos, no", () => {
    // Padre Las Casas, al lado de Temuco, y Curarrehue, a más de 100 km de las demás.
    const vecinas = new Map([...CENTROS, [5, { n: "Padre Las Casas", la: -38.77, lo: -72.59 }], [6, { n: "Curarrehue", la: -39.36, lo: -71.59 }]]), en = (d: Diaria, c: number, b = true) => filaDeLugar({ ...d, en: (k, x) => (k > 4 ? null : d.en(k, x)) }, c, ABRIL, b ? ANTES : null, null, vecinas);
    expect(en(lluvia, 5)).toMatchObject({ cifra: "90", unidad: "mm", nota: "Medido en Temuco, a unos 5 km. Menos que en abril de 2025: 180 mm" }); expect(en(lluvia, 5, false).nota).toBe("Medido en Temuco, a unos 5 km");
    expect(en(lluvia, 6)).toMatchObject({ cifra: null, unidad: "Sin datos para esas fechas" });
    // Lo que no mide una estación no se le pide a la de al lado.
    expect(en({ ...lluvia, id: "luz" }, 5)).toMatchObject({ cifra: null }); expect(en({ ...lluvia, id: "fuego" }, 5)).toMatchObject({ cifra: null });
});

test("una cifra estimada lo dice", () => {
    expect(filaDeLugar({ ...lluvia, en: () => null, sinCobertura: new Set([3]) }, 3, ABRIL, ANTES, null, CENTROS)).toMatchObject({ cifra: null, unidad: "Esta fuente no cubre la comuna" });
    expect(filaDeLugar({ ...lluvia, estimadas: new Set([3]) }, 3, ABRIL, ANTES, null, CENTROS).nota).toBe("Más que en abril de 2025: 60 mm. Estimado con las estaciones vecinas");
});

test("si cada período lo midió otra estación, van las dos cifras y no se comparan", () => {
    const d: Diaria = { ...lluvia, otra: (c) => c === 2 }, sin = zonasDePeriodo(lluvia, ABRIL, ANTES, CENTROS)!, con2 = zonasDePeriodo(d, ABRIL, ANTES, CENTROS)!;
    expect(filaDeLugar(d, 2, ABRIL, ANTES, null, CENTROS).nota).toMatch(/^En abril de 2025, .*\. Midió otra estación: no se puede comparar$/);
    expect(filaDeChile(d, ABRIL, ANTES, CENTROS).nota).toContain("Con otra estación, 1");
    expect(con2.lista.map((x) => x.comuna)).toEqual(sin.lista.map((x) => x.comuna).filter((c) => c !== 2));
});

test("la tira lleva los dos períodos en la misma escala y deja cortado lo que no se sabe", () => {
    const t = tiraDoble(lluvia, ABRIL, ANTES, CENTROS), hay = (l: (number | null)[]) => l.filter((x) => x !== null);
    expect(t.max).toBe(180); expect(trazaDoble(t).a.startsWith("M")).toBe(true); expect(trazaDoble({ ...t, a: [10, 20], b: [10, null, 20], min: 10, max: 20 }, true).b.match(/M/g), "un hueco corta la línea").toHaveLength(2); expect(hay(t.a)).toEqual([0, 90, 150, 120]); expect(hay(t.b!)).toEqual([180, 60, 120]); expect(tiraDoble(lluvia, ABRIL, null, CENTROS).b).toBeNull();
});

test("la dirección guarda las fechas, y unas mal escritas vuelven a ahora", () => {
    const v = { ver: "lluvia" as const, en: null, paso: 0, fechas: { de: "2026-04-01", a: "2026-04-30", contra: "anio" as const }, fondo: "relieve" as const };
    const e = escribeEnlace(v); expect(e).toBe("#ver=lluvia&de=2026-04-01&a=2026-04-30"); expect(leeEnlace(e)).toEqual(v); expect(leeEnlace(`${e}&contra=nada`).fechas).toEqual({ ...v.fechas, contra: "nada" });
    for (const x of ["de=2026-04-31&a=2026-05-02", "de=2026-04-10&a=2026-04-01", "de=2026-04-10", "a=2026-04-10"]) expect(leeEnlace(`#ver=lluvia&${x}`).fechas, x).toBeNull();
});
