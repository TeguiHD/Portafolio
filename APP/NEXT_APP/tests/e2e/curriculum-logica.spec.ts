import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { CURRICULUM as C, STACK } from "../../src/lib/sobre-mi";

test("el currículum en PDF dice lo mismo que src/lib/sobre-mi.ts y cabe en una hoja", async () => {
    const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const doc = await getDocument({ data: new Uint8Array(readFileSync(`public${C.ruta}`)), verbosity: 0 }).promise;
    expect(doc.numPages, "una hoja").toBe(1);
    const hoja = await doc.getPage(1), junto = (t: string) => t.normalize("NFKC").replace(/\s+/g, "");
    const texto = junto((await hoja.getTextContent()).items.map((i) => ("str" in i ? i.str : "")).join(""));
    const debe = [C.nombre, C.oficio, ...C.enlaces.map((e) => e.t), ...C.trabajo.flatMap((t) => [t.que, t.donde, t.cuando, ...t.l]), ...C.proyectos.flatMap((p) => [p.que, p.dice]), ...C.ademas, STACK.map((s) => s.name).join(", ")];
    for (const t of debe) expect(texto, `falta «${t}»: volver a correr scripts/curriculum.mjs`).toContain(junto(t));
    const van = (await hoja.getAnnotations()).map((a: { url?: string }) => a.url?.replace(/\/$/, "")).filter(Boolean);
    for (const e of [...C.enlaces, ...C.proyectos]) expect(van, e.u).toContain(e.u.replace(/\/$/, ""));
});
test("lo del currículum también está en la página «Sobre mí»", () => {
    const pagina = readFileSync("src/app/sobre-mi/page.tsx", "utf8").replace(/\s+/g, " ").replace(/&apos;/g, "’");
    for (const t of ["técnico de gestión y plataformas académicas desde junio de 2026", "ZA 2025/10601", "módulos 3, «¿Cómo optimizar tareas con IA?»", "postulación de docentes premium", "analizador de pitch", "floresdyd.cl", "naceti.cl", "un carrito que se guarda"]) expect(pagina).toContain(t);
});
