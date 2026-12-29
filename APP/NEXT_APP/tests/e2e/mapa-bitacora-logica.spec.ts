import { expect, test } from "@playwright/test";
import { abrir, lector, type Cabecera, type Ficha } from "../../src/modules/mapa/bitacora/lector";
import { archivosDe, armaDiaria, conPasado } from "../../src/modules/mapa/pagina/bitacora";
import { aDia, type Periodo } from "../../src/modules/mapa/pagina/periodos";
import { otraEstacion } from "../../src/modules/mapa/bitacora/estaciones";
import { empaca } from "./bitacora-prueba";

const cab = (x: Partial<Cabecera> = {}): Cabecera => ({ v: 1, k: "minima", nombre: "Mínima", unidad: "°C", tipo: "u16", escala: 0.1, desde: -60, ausente: 65535, primero: "2026-01-01", dias: 4, comunas: [1101, 5101], dia: "utc", hasta: "2026-01-04", provisorio: "2026-01-02", fuente: "DMC", licencia: "", ...x });
const dia = (t: string) => aDia(t)!;

test("lo que se guarda es lo que se lee: bajo cero, huecos y dos archivos seguidos", () => {
    const a = abrir(empaca(cab(), [-12.3, null, 0, 31.5, null, null, 8.1, 8.1])), b = abrir(empaca(cab({ primero: "2026-01-05", dias: 2 }), [1, 2, null, 4])), v = lector([a, b]);
    expect([0, 1, 2, 3].map((d) => v(1101, dia("2026-01-01") + d))).toEqual([-12.3, null, 0, 31.5]); expect(v(5101, dia("2026-01-03"))).toBe(8.1);
    expect(v(1101, dia("2026-01-06"))).toBe(2); expect(v(5101, dia("2026-01-05"))).toBeNull(); expect(v(9999, dia("2026-01-01")), "una comuna que no está").toBeNull(); expect(v(1101, dia("2025-12-31")), "un día de antes").toBeNull();
    const g = abrir(empaca(cab({ k: "sinluz", tipo: "u32", escala: 1, desde: 0, ausente: 4294967295 }), [1_250_000, 0, null, 7, 0, 0, 0, 0])); expect([0, 1, 2, 3].map((d) => lector([g])(1101, dia("2026-01-01") + d))).toEqual([1_250_000, 0, null, 7]);
});

test("un archivo cortado o de otra cosa no se lee a medias", () => {
    const b = empaca(cab(), Array(8).fill(1) as number[]);
    expect(() => abrir(b.slice(0, -1))).toThrow(/tamaño/); expect(() => abrir(b.slice(0, 20))).toThrow(/cortada/); expect(() => abrir(new TextEncoder().encode("<!doctype html>"))).toThrow(/BIT1/);
});

const ficha: Ficha = { nombre: "Lluvia", unidad: "mm", resumen: "suma", dia: "lluvia", umbral: { absoluto: 5, relativo: 0.2, dias: 1 }, primero: "2025-01-01", hasta: "2026-12-27", provisorio: "2026-12-01", fuente: "DMC", enlace: "https://climatologia.meteochile.gob.cl/", nota: "", estimadas: [],
    trozos: [{ archivo: "lluvia-2025.bin.gz", primero: "2025-01-01", dias: 365, hasta: "2025-12-31", octetos: 1, v: "aa" }, { archivo: "lluvia-2026.bin.gz", primero: "2026-01-01", dias: 365, hasta: "2026-12-27", octetos: 1, v: "bb" }] };

test("solo se bajan los años que hacen falta, con su versión", () => {
    const p = (de: string, a: string): Periodo => ({ de: dia(de), a: dia(a) });
    expect(archivosDe(ficha, [p("2026-04-01", "2026-04-30")])).toEqual(["lluvia-2026.bin.gz?v=bb"]); expect(archivosDe(ficha, [p("2026-04-01", "2026-04-30"), p("2025-04-01", "2025-04-30")])).toHaveLength(2); expect(archivosDe(ficha, [p("2025-12-31", "2026-01-01")])).toHaveLength(2); expect(archivosDe(ficha, [p("2019-01-01", "2019-12-31")])).toEqual([]);
    expect(conPasado({ v: 1, comunas: [], indicadores: { lluvia: ficha, mp25: { ...ficha, trozos: [] } } }), "sin archivos no se ofrece").toEqual(["lluvia"]);
});

test("un resumen con menos de 9 de cada 10 días no se entrega", () => {
    const t = abrir(empaca(cab({ k: "lluvia", desde: 0, primero: "2026-04-01", dias: 10, comunas: [1, 2] }), [...Array(9).fill(2) as number[], null, ...Array(8).fill(2) as number[], null, null])), d = armaDiaria("lluvia", ficha, [t], [1, 2]), p = { de: dia("2026-04-01"), a: dia("2026-04-10") };
    expect(d.en(1, p)).toBe(18); expect(d.en(2, p)).toBeNull(); expect(d.en(1, p), "la segunda vez sale de lo guardado").toBe(18);
});

test("se sabe cuándo una comuna cambió de estación", () => {
    const p = (de: string, a: string): Periodo => ({ de: dia(de), a: dia(a) }), abril = (y: number) => p(`${y}-04-01`, `${y}-04-30`);
    // Calama (2201): una estación hasta 2023 y otra desde 2024.
    expect(otraEstacion("maxima", 2201, abril(2026), abril(2023))).toBe(true); expect(otraEstacion("maxima", 2201, abril(2026), abril(2025))).toBe(false); expect(otraEstacion("maxima", 2201, abril(2019), abril(2018))).toBe(false);
    expect(otraEstacion("maxima", 2201, p("2023-01-01", "2024-12-31"), p("2021-01-01", "2022-12-31")), "un período que las junta").toBe(true);
    expect(otraEstacion("maxima", 13101, abril(2026), abril(2017))).toBe(false); expect(otraEstacion("focos", 2201, abril(2026), abril(2020))).toBe(false); expect(otraEstacion(undefined, 2201, abril(2026), abril(2020))).toBe(false);
});
