import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { medidos, type Edicion } from "../../src/lib/indice/calculos";
import { DIMENSIONES, cumplimientoDimension } from "../../src/lib/indice/textos-dimensiones";

const EDICION = JSON.parse(readFileSync("src/data/indice/2026-12.json", "utf8")) as Edicion;

// La cuenta directa, control por control: lento, pero se lee de una vez. La del sitio tiene que dar lo mismo.
const directa = (sitios: ReturnType<typeof medidos>, d: (typeof DIMENSIONES)[number]) => d.controles.map((k) => {
    const c = sitios.map((s) => (s.dim as Record<string, { c: Record<string, boolean> } | undefined> | undefined)?.[d.id]?.c).filter((x) => x && k.id in x) as Record<string, boolean>[];
    const cumplen = c.filter((x) => x[k.id] === true).length;
    return { id: k.id, nombre: k.nombre, cumplen, total: c.length, pct: c.length ? Math.round((cumplen / c.length) * 100) : 0 };
}).filter((f) => f.total > 0);

test("el cumplimiento de cada dimensión del índice da lo mismo que contarlo a mano", () => {
    const m = medidos(EDICION.sitios); let filas = 0;
    for (const d of DIMENSIONES) if (d.id !== "velocidad") { const f = cumplimientoDimension(m, d.id); expect(f, d.id).toEqual(directa(m, d)); filas += f.length; }
    expect(filas).toBeGreaterThan(15);
});

test("se cuenta una vez por edición, no en cada visita", () => {
    const m = medidos(EDICION.sitios);
    expect(cumplimientoDimension(m, "correo")).toBe(cumplimientoDimension(m, "correo"));
    expect(cumplimientoDimension([...m], "correo")).not.toBe(cumplimientoDimension(m, "correo"));
});
