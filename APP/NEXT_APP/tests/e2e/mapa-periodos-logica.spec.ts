import { expect, test } from "@playwright/test";
import { faltan, aDia, aniosAntes, anioPorAnio, aTexto, compara, juicioCon, justoAntes, juzga, lugarDe, resume, type Periodo, type Valor } from "../../src/modules/mapa/pagina/periodos";

const p = (de: string, a: string): Periodo => ({ de: aDia(de)!, a: aDia(a)! }), t = (x: Periodo) => [aTexto(x.de), aTexto(x.a)];

test("fechas: una que no existe no es una fecha", () => {
    expect(aTexto(aDia("2026-12-28")!)).toBe("2026-12-28");
    for (const x of ["2026-04-31", "2025-02-29", "2026-13-01", "28-12-2026", "", "2026-1-1"]) expect(aDia(x), x).toBeNull();
    expect(aDia("2024-02-29")).not.toBeNull();
});

test("el año anterior es el mismo tramo del calendario, también con años bisiestos", () => {
    expect(t(aniosAntes(p("2026-04-01", "2026-04-30"), 1))).toEqual(["2025-04-01", "2025-04-30"]);
    expect(t(aniosAntes(p("2024-02-29", "2024-02-29"), 1))).toEqual(["2023-02-28", "2023-02-28"]);
    expect(t(aniosAntes(p("2025-02-01", "2025-02-28"), 1)), "febrero completo").toEqual(["2024-02-01", "2024-02-29"]);
    expect(t(aniosAntes(p("2025-12-20", "2026-01-05"), 1)), "cruza el año").toEqual(["2024-12-20", "2025-01-05"]);
});

test("el período anterior: meses completos con meses completos, y lo demás por cantidad de días", () => {
    expect(t(justoAntes(p("2026-03-01", "2026-03-31")))).toEqual(["2026-02-01", "2026-02-28"]);
    expect(t(justoAntes(p("2026-01-01", "2026-12-31")))).toEqual(["2025-01-01", "2025-12-31"]);
    expect(t(justoAntes(p("2026-01-01", "2026-01-31")))).toEqual(["2025-12-01", "2025-12-31"]);
    expect(t(justoAntes(p("2026-12-22", "2026-12-28")))).toEqual(["2026-12-15", "2026-12-21"]);
});

test("un día sin dato no es cero: con pocos huecos se suma lo que hay, con muchos no se da cifra", () => {
    const mes = p("2026-04-01", "2026-04-30"), con = (faltan: number): Valor => (_, d) => (d < mes.de + faltan ? null : 2);
    expect(resume(con(0), 1, mes, "suma")).toBe(60); expect(resume(con(3), 1, mes, "suma")).toBe(54); expect(resume(con(3), 1, mes, "promedio")).toBe(2);
    expect(resume(con(4), 1, mes, "suma")).toBeNull(); expect(resume(() => null, 1, mes, "suma")).toBeNull();
    // Los pluviómetros fallan justo en los temporales: cinco días seguidos sin dato no se perdonan, aunque sea un año entero.
    const anio = p("2026-01-01", "2026-12-31"), hueco = (l: number): Valor => (_, d) => (d >= anio.de + 200 && d < anio.de + 200 + l ? null : 1);
    expect(resume(hueco(4), 1, anio, "suma")).toBe(361); expect(resume(hueco(5), 1, anio, "suma")).toBeNull(); expect(faltan(hueco(4), 1, anio)).toBe(4); expect(faltan(con(0), 1, mes)).toBe(0);
    expect(resume((_, d) => (d === mes.de + 9 ? 31 : 1), 1, mes, "mayor")).toBe(31); expect(resume(() => -3, 1, mes, "mayor"), "bajo cero").toBe(-3);
});

test("«más» y «menos» piden las dos diferencias, y las comunas sin dato se cuentan aparte", () => {
    const u = { absoluto: 10, relativo: 0.2 };
    expect(juzga(100, 85, u), "15 mm, pero 15 %").toBe("parecido"); expect(juzga(8, 2, u), "cuatro veces, pero 6 mm").toBe("parecido");
    expect(juzga(100, 70, u)).toBe("mas"); expect(juzga(70, 100, u)).toBe("menos"); expect(juzga(0, 0, u)).toBe("parecido");
    const a = p("2026-04-01", "2026-04-30"), b = aniosAntes(a, 1), v: Valor = (c, d) => (c === 3 ? null : c === 1 ? (d >= a.de ? 3 : 1) : 1);
    expect(compara((c, x) => resume(v, c, x, "suma"), () => 0, [1, 2, 3], a, b, u)).toEqual({ cuadros: [{ comuna: 1, a: 90, b: 30, juicio: "mas" }, { comuna: 2, a: 30, b: 30, juicio: "parecido" }], mas: 1, menos: 0, parecido: 1, sin: 1 });
    // Contar solo los «más» de las que tienen huecos cargaría el conteo hacia un lado: en un tramo corto entran las que tienen todos los días en los dos.
    expect(compara((c, x) => resume(v, c, x, "suma"), (c, x) => (c === 1 && x.de === a.de ? 2 : 0), [1, 2, 3], a, b, u)).toMatchObject({ mas: 0, parecido: 1, sin: 2 });
});

test("un día sin dato solo puede sumar: con esa falta no se dice lo que podría ser al revés", () => {
    const u = { absoluto: 5, relativo: 0.2 }, j = (a: number, b: number, fa: number, fb: number, largo = 30) => juicioCon(a, b, u, { a: fa, b: fb, largo });
    expect(j(100, 50, 0, 0)).toBe("mas"); expect(j(100, 50, 3, 0), "aunque falten días, ya es más").toBe("mas"); expect(j(100, 50, 0, 1), "el que quedó corto podría pasarlo").toBeNull();
    expect(j(50, 100, 0, 3)).toBe("menos"); expect(j(50, 100, 1, 0)).toBeNull(); expect(j(100, 98, 1, 0), "parecido tampoco se puede decir").toBeNull(); expect(j(100, 98, 0, 0)).toBe("parecido");
    // En 90 días o más, lo que esconden unos pocos huecos es chico: 19 de cada 20 casos pierden 2,3 % o menos en un año.
    expect(j(50, 100, 4, 6, 90)).toBe("menos"); expect(j(50, 100, 4, 6, 89)).toBeNull();
});

test("año por año: el mismo tramo cada vez, y el lugar solo cuenta los años con dato", () => {
    const v: Valor = (_, d) => { const y = Number(aTexto(d).slice(0, 4)); return y === 2023 ? null : y - 2020; };
    const l = anioPorAnio(v, 1, p("2026-04-01", "2026-04-30"), "promedio", 2021);
    expect(l).toEqual([{ anio: 2021, valor: 1 }, { anio: 2022, valor: 2 }, { anio: 2023, valor: null }, { anio: 2024, valor: 4 }, { anio: 2025, valor: 5 }, { anio: 2026, valor: 6 }]);
    expect(lugarDe(l)).toEqual({ lugar: 1, de: 5 }); expect(lugarDe(l.slice(0, 3))).toBeNull(); expect(lugarDe(l.slice(0, 2))).toBeNull();
});
