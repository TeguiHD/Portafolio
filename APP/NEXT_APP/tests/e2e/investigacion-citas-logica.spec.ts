import { expect, test } from "@playwright/test";
import { escribirCsv, leerCsv } from "../../src/lib/csv";
import { enFilas as filasAdivinar, esDicha, OPCIONES } from "../../src/modules/investigacion/adivinar/reglas";
import { enFilas as filasCalibracion } from "../../src/modules/investigacion/calibracion/preguntas";
import { apa, bibtex } from "../../src/modules/investigacion/citas";

/** Citar un estudio y llevarse las respuestas propias en una planilla. */
const cita = { titulo: "¿Conviene decir «no sé»?", fecha: "2026-12-04", url: "https://devnico.cl/investigacion/adivinar" };

test("la cita en APA lleva la fecha en español y la dirección", () => {
    expect(apa(cita)).toBe("Lopetegui, N. (2026, 4 de diciembre). ¿Conviene decir «no sé»? devnico.cl. https://devnico.cl/investigacion/adivinar");
});

test("la cita en BibTeX cierra sus llaves y escapa lo que LaTeX leería como orden", () => {
    const b = bibtex({ ...cita, titulo: "50 % & más_cosas #1" });
    expect(b).toContain("@online{lopetegui2026adivinar,");
    expect(b).toContain("title   = {{50 \\% \\& más\\_cosas \\#1}}");
    expect(b).toContain("date    = {2026-12-04}");
    expect(b.split("{").length).toBe(b.split("}").length);
});

test("las respuestas de calibración pasan a planilla, también las guardadas sin detalle", () => {
    const f = filasCalibracion([{ seguro: 0.7, bien: true, que: { cuando: "2026-12-25T12:00:00.000Z", tema: "sur", a: "Osorno", b: "Arica", elige: "a" } }, { seguro: 0.5, bien: false }]);
    expect(f[1]).toEqual(["2026-12-25T12:00:00.000Z", "¿Cuál queda más al sur?", "Osorno", "Arica", "Osorno", "0,7", "1"]);
    expect(f[2]).toEqual(["", "", "", "", "", "0,5", "0"]);
    expect(leerCsv(escribirCsv(f))).toEqual(f);
});

test("las de «adivinar» dicen si fue buena, mala o pasó, y lo guardado a medias no entra", () => {
    const opciones = ["Osorno", "Arica", "Talca", "Ovalle", "Iquique"].slice(0, OPCIONES), base = { cuando: "2026-12-25T12:00:00.000Z", tema: "sur" as const, opciones, es: 0 };
    const f = filasAdivinar([{ ...base, dijo: 0 }, { ...base, dijo: 1 }, { ...base, dijo: null }]);
    expect(f.slice(1).map((x) => x.at(-1))).toEqual(["buena", "mala", "paso"]);
    expect(f.every((x) => x.length === f[0]!.length)).toBe(true);
    expect(esDicha({ ...base, dijo: null })).toBe(true);
    for (const malo of [null, 3, {}, { ...base, dijo: "a" }, { ...base, tema: "otro", dijo: 1 }]) expect(esDicha(malo)).toBe(false);
});
