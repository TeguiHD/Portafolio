import assert from "node:assert/strict"; import { test } from "@playwright/test";
import { FUENTES, EN_ESPERA } from "../../src/modules/mapa/cortes/fuentes"; import { deLambert72 } from "../../src/modules/mapa/cortes/lectores/datex"; import { debeAbrir, leePasosAr } from "../../src/modules/mapa/cortes/lectores/argentina"; import { kmEntre } from "../../src/modules/mapa/cortes/limpia"; import { ESPERA, horas, MIN, muestra } from "./mapa-cortes-ayuda";

for (const f of FUENTES) {
    const s = muestra(f.id), ahora = horas[f.id];
    test(`${f.id}: la muestra real se lee entera`, () => {
        const r = f.lee(s!, { ahora: ahora! }); assert.equal(r.descartados, 0); assert.deepEqual([r.vistos, r.cortes.length], ESPERA[f.id]);
        const ids = new Set(r.cortes.map(c => c.id)); assert.equal(ids.size, r.cortes.length);
        for (const c of r.cortes) {
            assert.equal(c.fuente, f.id); assert.ok(c.desde === null || c.desde <= ahora!, "empezado"); assert.ok(c.hasta === null || c.hasta > ahora!, "sin terminar"); assert.ok(c.detalle.length <= 262); assert.ok(c.via === null || c.via.length <= 100);
            assert.doesNotMatch(JSON.stringify(c), /[<>\u202e]/); assert.ok(c.enlace === null || c.enlace.startsWith("https://")); assert.ok(c.trazo ? c.puntos.length > 1 : c.puntos.length <= 2, "sin trazo solo hay extremos");
            assert.equal(c.precision === "punto" || c.precision === "tramo", c.puntos.length > 0);
        }
    });
    test(`${f.id}: lo que no es su lista es un error, no «sin cortes»`, () => {
        for (const malo of ["", " ", "<html><body>503</body></html>", "<!DOCTYPE html><html><body>Error</body></html>", "{}", "{\"error\":{\"code\":500}}", "null", "\"\"", ...(s ? [s.slice(0, Math.floor(s.length * 0.6))] : [])]) assert.throws(() => f.lee(malo, { ahora: ahora ?? 0 }), `${f.id} aceptó ${JSON.stringify(malo.slice(0, 30))}`);
    });
    test(`${f.id}: pide por https, a un solo servidor y con crédito`, () => { assert.ok(f.url.startsWith("https://")); assert.deepEqual(f.hosts, [new URL(f.url).hostname]); assert.ok(f.credito && f.licencia && f.condiciones.startsWith("https://") && f.cada >= 3 && f.maxBytes <= 25e6); assert.doesNotMatch(f.url, /key=|token=|apikey/i); });
}
test("lo que espera permiso no se pide", () => { const ids = new Set(FUENTES.map(f => f.id)); for (const e of EN_ESPERA) assert.ok(!ids.has(e.id)); });
test("Lambert belga: calza con la fórmula directa del instituto geográfico, escrita aparte en Python", () => {
    for (const [x, y, lo, la] of [[148958.999, 170862.016, 4.353151, 50.847893], [104999.999, 195000.016, 3.726004, 51.063132], [229999.999, 180000.016, 5.505809, 50.924518]] as const) assert.ok(kmEntre(deLambert72(x, y), [lo, la]) < 0.001);
});
test("horario de los pasos argentinos", () => {
    const lunes10 = MIN("2026-12-28T13:00:00Z"), lunes23 = MIN("2026-12-29T02:00:00Z"); // 10:00 y 23:00 en Argentina
    assert.equal(debeAbrir("24/7", lunes23), true); assert.equal(debeAbrir("Mo-Su 08:00-20:00", lunes10), true); assert.equal(debeAbrir("Mo-Su 08:00-20:00", lunes23), false); assert.equal(debeAbrir("Sa,Su 08:00-20:00", lunes10), false); assert.equal(debeAbrir("22:00-06:00", lunes23), true); assert.equal(debeAbrir("sunrise-sunset", lunes10), null); assert.equal(debeAbrir("off", lunes10), false);
    const paso = (h: string, e = "CERRADO") => JSON.stringify([{ id: 1, nombre_paso: "Prueba", estado_prioridad: e, estado_vialidad: "HABILITADA", fecha_schema: h, latitud: "-32.8", longitud: "-70", provincia: "Mendoza" }]), q = { id: "ar", familia: "ar", clase: "camino", pais: "ar" } as const;
    assert.equal(leePasosAr(paso("Mo-Su 08:00-20:00"), { ahora: lunes23 }, q).cortes.length, 0, "cerrado de noche no es noticia"); assert.equal(leePasosAr(paso("Mo-Su 08:00-20:00"), { ahora: lunes10 }, q).cortes.length, 1); assert.equal(leePasosAr(paso("24/7", "ABIERTO"), { ahora: lunes10 }, q).cortes.length, 0);
});
