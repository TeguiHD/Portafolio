import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { copiaVieja, soloDelServidor } from "../../src/lib/archivos-publicos";
import { recuerda } from "../../src/modules/mapa/servidor/recuerda";
import version from "../../src/modules/emergencia/version.json" with { type: "json" };

/* Lo que encontró la revisión de seguridad del 29-12-2026: cada caso falla sin su arreglo. */

test("la gente cerca de un punto se calcula una vez, no en cada visita", async () => {
    let veces = 0; const cerca = recuerda(async (la: number, lo: number, km: number) => { veces++; await new Promise((ya) => setTimeout(ya, 5)); return la + lo + km; }, 3);
    // Cien visitas a la vez y otras cien después: un solo cálculo.
    expect(new Set(await Promise.all(Array.from({ length: 100 }, () => cerca(-33.4, -70.6, 50))))).toEqual(new Set([-54]));
    for (let i = 0; i < 100; i++) await cerca(-33.4, -70.6, 50);
    expect(veces).toBe(1);
    // Otra distancia es otra cuenta, y lo más viejo se suelta al pasar el tope.
    await cerca(-33.4, -70.6, 5); await cerca(-20, -70, 5); await cerca(-21, -70, 5); expect(veces).toBe(4);
    await cerca(-33.4, -70.6, 50); expect(veces).toBe(5);
});

test("un cálculo que falla no queda guardado", async () => {
    let veces = 0; const cerca = recuerda(async () => (++veces === 1 ? null : 7), 10);
    expect(await cerca()).toBeNull(); expect(await cerca()).toBe(7); expect(await cerca()).toBe(7); expect(veces).toBe(2);
    let malas = 0; const rota = recuerda(async () => { if (++malas === 1) throw new Error("sin archivo"); return 1; }, 10);
    await expect(rota()).rejects.toThrow("sin archivo"); expect(await rota()).toBe(1);
});

test("sismos y focos pasan por esa memoria", () => {
    const s = readFileSync("src/modules/mapa/servidor/estado.ts", "utf8");
    expect(s).toMatch(/export const genteCerca = recuerda\(/); expect(s.match(/personasCerca\(/g)).toHaveLength(1);
});

test("una tesela que todavía no existe no queda guardada como vacía", async () => {
    const base = (await import("../../src/app/api/mapa/base/[z]/[x]/[y]/route")).GET, capa = (await import("../../src/app/api/mapa/capa/[capa]/[z]/[x]/[y]/route")).GET, r = new Request("http://x/");
    const casos = [await base(r, { params: Promise.resolve({ z: "14", x: "a", y: "9800.gz" }) }), await capa(r, { params: Promise.resolve({ capa: "calles", z: "5", x: "9", y: "18.gz" }) }), await capa(r, { params: Promise.resolve({ capa: "tsunami", z: "13", x: "2500", y: "x.gz" }) })];
    for (const c of casos) { expect(c.status).toBe(404); expect(c.headers.get("cache-control")).toBe("no-store"); }
    for (const f of ["base/[z]/[x]/[y]", "capa/[capa]/[z]/[x]/[y]"]) { const s = readFileSync(`src/app/api/mapa/${f}/route.ts`, "utf8"); expect(s).not.toContain("vacia(404, SEMANA)"); expect(s).not.toMatch(/\? 204 : 404, SEMANA/); }
});

test("los archivos de teselas enteros no se entregan", () => {
    for (const p of ["/ia/mapa/chile-z11.pmtiles", "/ia/mapa/tsunami.PMTILES", "/ia/mapa/chile-z11.%70mtiles", "/ia/mapa/x/y.pmtiles", "/ia//mapa/chile-z11.pmtiles"]) expect(soloDelServidor(p), p).toBe(true);
    for (const p of ["/ia/mapa/estilo.json", "/ia/mapa/evacuacion/todo.json.gz", "/mapa", "/ia/mapa", "/%E0%A4%A"]) expect(soloDelServidor(p), p).toBe(false);
});

test("lo de /emergencia y su kit solo se guarda bajo su versión vigente", () => {
    expect(copiaVieja("/emergencia/cerca.js", version.programa)).toBe(false); expect(copiaVieja("/emergencia/kit.js", version.kit)).toBe(false); expect(copiaVieja("/ia/mapa/evacuacion/todo.json.gz", version.planos)).toBe(false);
    for (const v of [null, "", "0123456789ab"]) { expect(copiaVieja("/emergencia/cerca.js", v)).toBe(true); expect(copiaVieja("/emergencia/kit.js", v)).toBe(true); expect(copiaVieja("/ia/mapa/evacuacion/todo.json.gz", v)).toBe(true); }
    expect(copiaVieja("/logo.svg", null)).toBe(false);
});

test("quien usa su ubicación comparte la comuna, aunque el equipo declare 0 metros de error", () => {
    expect(readFileSync("src/modules/mapa/pagina/Mapa.tsx", "utf8")).toContain("lugar?.gps !== undefined ? (porCodigo");
});

test("de un pedido de código para una regex solo se anota el lenguaje y el modo de la lista", () => {
    const s = readFileSync("src/app/api/tools/regex-ai/route.ts", "utf8"), nota = s.slice(s.indexOf('action: "ai_code"')).slice(0, 700);
    expect(nota).toContain('LENGUAJES.includes(language) ? language : "otro"'); expect(nota).toContain('Object.hasOwn(MODOS, mode) ? mode : "match"');
});
