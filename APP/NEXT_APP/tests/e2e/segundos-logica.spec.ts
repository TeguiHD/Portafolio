import { expect, test } from "@playwright/test";
import { alcance, enLugar, llega, SISMOS } from "../../src/lib/tools/segundos/ondas";

const de = (id: string) => SISMOS.find((s) => s.id === id)!;
test("la primera onda siempre llega antes, y las dos demoran más mientras más lejos", () => {
    for (const q of SISMOS) for (let k = 0; k < 1000; k += 7) { expect(llega(q.p, k)).toBeLessThan(llega(q.s, k)); if (k) { expect(llega(q.p, k)).toBeGreaterThanOrEqual(llega(q.p, k - 7)); expect(llega(q.s, k)).toBeGreaterThanOrEqual(llega(q.s, k - 7)); } }
});
test("el mapa y el texto dicen lo mismo: al llegar a un lugar, la onda va en esa distancia", () => {
    for (const q of SISMOS) for (const k of [90, 310, 777]) for (const t of [q.p, q.s]) expect(Math.abs(alcance(t, llega(t, k))! - k), `${q.id} ${k}`).toBeLessThan(.5);
    expect(alcance(SISMOS[0]!.s, 0)).toBeNull(); expect(alcance(SISMOS[0]!.s, 9999)).toBe(1000);
});
test("en el 27 de febrero, Santiago tuvo más aviso que Concepción", () => {
    const q = de("maule-2010"), stgo = enLugar(q, -33.45, -70.66)!, conce = enLugar(q, -36.83, -73.05)!;
    expect(conce.aviso).toBeGreaterThan(5); expect(conce.aviso).toBeLessThan(15); expect(stgo.aviso).toBeGreaterThan(30); expect(stgo.aviso).toBeLessThan(50); expect(stgo.suave).toBe(false);
});
test("lejos no inventa: o casi no se sintió, o queda fuera de lo comprobado", () => {
    expect(enLugar(de("iquique-2014"), -53.16, -70.91)).toBeNull(); expect(enLugar(de("san-pedro-2024"), -31, -71)!.suave).toBe(true);
});
