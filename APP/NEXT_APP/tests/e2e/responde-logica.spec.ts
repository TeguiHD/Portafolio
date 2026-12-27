import { existsSync, readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { execFileSync } from "node:child_process";

import { expect, test } from "@playwright/test";
import { FALLAS, RECUPERA, fechaLarga, urlCommit, urlVigila } from "../../src/lib/fallas";
import { DECISIONES } from "../../src/lib/decisiones";
import { csvSeguimiento, seguimiento, textosSeguimiento, type MedicionCorreo } from "../../src/lib/indice/seguimiento";
import { RESERVADO } from "./reservado";

/** Lo que el sitio dice de sí mismo tiene que poder comprobarse: el registro de fallas y la segunda medición del correo. */
const real = JSON.parse(readFileSync("src/data/indice/correo-2026-12-27.json", "utf8")) as MedicionCorreo;

test("el seguimiento cuenta como protegido solo a quien pide apartar o rechazar", () => {
    const r = seguimiento({ antes: "a", despues: "b", dominios: [["uno.cl", "", "reject"], ["dos.cl", "none", "quarantine"], ["tres.cl", "reject", "none"], ["cuatro.cl", "quarantine", "reject"], ["cinco.cl", "", "none"]] });
    expect(r).toEqual({ total: 5, antes: 2, despues: 3, ganaron: ["uno.cl", "dos.cl"], perdieron: ["tres.cl"] });
});

test("la segunda medición cuadra: lo que había, más quien entró, menos quien salió", () => {
    const r = seguimiento(real);
    expect(r.despues).toBe(r.antes + r.ganaron.length - r.perdieron.length);
    expect(new Set(real.dominios.map(([d]) => d)).size).toBe(r.total);
    expect(csvSeguimiento(real).trim().split("\r\n")).toHaveLength(r.total + 1);
});

test("los textos del seguimiento llevan sus propias cifras y no dicen que avanzó si no avanzó", () => {
    const t = textosSeguimiento(real, "https://x.cl"), s = seguimiento(real);
    expect(t.titular).toBe(s.antes === s.despues ? "En un mes, la protección del correo público no avanzó" : expect.stringMatching(/más|menos/));
    for (const n of [s.total, s.antes, s.despues]) expect(t.explica).toContain(String(n));
    expect(t.explica).toContain("27 de diciembre"); expect(t.cita).toContain("https://x.cl");
});

test("cada falla dice qué pasó, cuánto duró, por qué y qué cambió, en los dos idiomas", () => {
    for (const f of FALLAS) for (const i of ["es", "en"] as const) for (const t of [f.titulo, f.duro, f.paso, f.causa, f.cambio, f.vigila.que]) expect(t[i].trim(), `${f.id} ${i}`).not.toBe("");
    expect(new Set(FALLAS.map((f) => f.id)).size).toBe(FALLAS.length);
    expect(FALLAS.map((f) => f.fecha)).toEqual(FALLAS.map((f) => f.fecha).toSorted().reverse());
    expect([fechaLarga("2026-12-27", "es"), fechaLarga("2026-12-27", "en")]).toEqual(["27 de diciembre de 2026", "December 27, 2026"]);
});

// Corregir no alcanza: sin algo que la vigile, la misma falla puede volver y nadie se entera.
test("cada falla tiene algo que la vigila, y ese archivo está en el repositorio", () => {
    const suyos = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "--full-name", ":/APP/NEXT_APP", ":/infra"], { encoding: "utf8" }).split("\n");
    for (const f of FALLAS) { expect(suyos, f.id).toContain(f.vigila.archivo); expect(urlVigila(f), f.id).toBe(`https://github.com/TeguiHD/Portafolio/blob/main/${f.vigila.archivo}`); }
});

test("el registro no menciona nada de la lista reservada", () => {
    test.skip(!RESERVADO);
    for (const f of [...FALLAS, { id: "recupera", ...RECUPERA }]) expect(JSON.stringify(f), f.id).not.toMatch(RESERVADO!);
});

test("los commits que cita el registro existen en la historia publicada", () => {
    for (const v of DECISIONES.flatMap((d) => d.ver)) { const id = /\/commit\/([0-9a-f]{8})$/.exec(v.href)?.[1]; if (id) execFileSync("git", ["merge-base", "--is-ancestor", id, "HEAD"]); }
    for (const f of FALLAS.filter((x) => x.commit)) {
        expect(urlCommit(f)).toMatch(/^https:\/\/github\.com\/TeguiHD\/Portafolio\/commit\/[0-9a-f]{8}$/);
        execFileSync("git", ["merge-base", "--is-ancestor", f.commit!, "HEAD"]);
    }
});

test("los enlaces al código van a la rama publicada y a carpetas que existen", () => {
    const enlaces = execFileSync("git", ["grep", "-hoE", "github\\.com/TeguiHD/Portafolio/(tree|blob)/[A-Za-z0-9_./-]+", "--", "src"], { encoding: "utf8" }).trim().split("\n");
    expect(enlaces.length).toBeGreaterThan(5);
    for (const e of enlaces) {
        const [, rama, ruta] = /Portafolio\/(?:tree|blob)\/([^/]+)\/APP\/NEXT_APP\/(.+)$/.exec(e)!;
        expect(rama, e).toBe("main"); expect(existsSync(ruta), e).toBe(true);
    }
});

test("el service worker no toca el juego del perfil de GitHub: si lo reenvía, se pierde la marca de que lo tocó una persona", () => {
    const oyentes: Record<string, (e: unknown) => void> = {};
    const promesa = { then: () => promesa, catch: () => promesa };
    runInNewContext(readFileSync("public/sw.js", "utf8"), { self: { location: { origin: "https://devnico.cl" }, addEventListener: (t: string, f: (e: unknown) => void) => { oyentes[t] = f; } }, URL, Response, Request, caches: { match: () => promesa, open: () => promesa }, fetch: () => promesa, console });
    const atiende = (ruta: string) => { let si = false; oyentes.fetch({ request: { method: "GET", mode: "navigate", url: `https://devnico.cl${ruta}`, headers: new Headers({ accept: "text/html" }) }, respondWith: () => { si = true; }, waitUntil: () => {} }); return si; };
    expect(atiende("/juegos")).toBe(true);
    for (const r of ["/gh/jugar/3", "/gh/marcador/oscuro.svg", "/gh/columna/0/claro.svg"]) expect(atiende(r), r).toBe(false);
});
