import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { medidos, type Edicion } from "../../src/lib/indice/calculos";
import { porRegion, porTipo, titulares } from "../../src/lib/indice/prensa";
import { NOVEDADES } from "../../src/lib/novedades";
import { TEXTOS } from "../../src/modules/investigacion/veneno/textos";
import { atom } from "../../src/lib/novedades-atom";

const EDICION = JSON.parse(readFileSync(new URL("../../src/data/indice/2026-12.json", import.meta.url), "utf8")) as Edicion;

/** Lo que hace que alguien encuentre, cite o comparta el sitio: las cifras para la prensa y la fuente de novedades. */
test.describe("Cifras para la prensa", () => {
    test("cada fila cuenta lo mismo que contar los sitios a mano", () => {
        const m = medidos(EDICION.sitios);
        for (const f of porTipo(EDICION.sitios)) {
            const suyos = m.filter((s) => s.categoria === f.id), correo = suyos.filter((s) => s.dim?.correo);
            expect(f.medidos, f.nombre).toBe(suyos.length);
            expect(f.correo, f.nombre).toEqual({ si: correo.filter((s) => !s.dim!.correo!.c.dmarc).length, de: correo.length });
        }
        const regiones = porRegion(EDICION.sitios);
        expect(regiones).toHaveLength(16);
        expect(regiones.map((r) => r.nombre)).not.toContain("Nacional");
        expect(regiones.reduce((t, r) => t + r.medidos, 0)).toBe(m.filter((s) => s.region && s.region !== "Nacional").length);
        expect([...regiones].sort((a, b) => b.correo.si / b.correo.de - a.correo.si / a.correo.de)).toEqual(regiones);
    });
    test("los titulares llevan su cifra, su base y su fuente", () => {
        const t = titulares(EDICION); expect(t.length).toBeGreaterThanOrEqual(3);
        for (const x of t) { expect(x.titular).toMatch(/\d/); expect(x.base).toMatch(/\d+ de (los|las) \d+/); expect(x.cita).toContain("https://devnico.cl/indice-web-chilena"); expect(x.cita).toContain(x.titular); }
    });
});

test.describe("Novedades", () => {
    test("van de la más nueva a la más antigua, sin repetir y con su resumen", () => {
        expect(NOVEDADES.length).toBeGreaterThan(20);
        expect([...NOVEDADES].sort((a, b) => b.fecha.localeCompare(a.fecha)).map((n) => n.fecha)).toEqual(NOVEDADES.map((n) => n.fecha));
        expect(new Set(NOVEDADES.map((n) => n.ruta)).size).toBe(NOVEDADES.length);
        for (const n of NOVEDADES) { expect(n.titulo.length, n.ruta).toBeGreaterThan(2); expect(n.resumen.length, n.ruta).toBeGreaterThan(20); expect(n.fecha, n.ruta).toMatch(/^2026-\d\d-\d\d$/); }
    });
    test("la fuente Atom es válida: escapa lo que hay que escapar", () => {
        const x = atom([{ ruta: "/a", titulo: "Uno & <dos>", resumen: "Dice «\"hola\"» & más", fecha: "2026-12-26", tipo: "Estudio" }]);
        expect(x.startsWith('<?xml version="1.0" encoding="utf-8"?>')).toBe(true);
        expect(x).toContain("<title>Uno &amp; &lt;dos&gt;</title>"); expect(x).toContain("<id>https://devnico.cl/a</id>"); expect(x).toContain("<updated>2026-12-26T12:00:00Z</updated>");
        expect(x).not.toMatch(/&(?!amp;|lt;|gt;|quot;)/);
    });
});

test("la versión en inglés del estudio no deja frases en español en la demostración ni en el gráfico", () => {
    const { ejemplo: _, ...t } = TEXTOS.en, en = Object.values(t).flatMap((v) => (typeof v === "function" ? (v as (...a: string[]) => string)("1", "2", "3", "4") : typeof v === "object" ? Object.values(v) : v)).join(" ");
    expect(en).not.toMatch(/\b(documentos|modelo|limpio|chico|palabra|escribe|cargar)\b/i);
});
