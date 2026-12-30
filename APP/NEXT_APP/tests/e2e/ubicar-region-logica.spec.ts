import { expect, test } from "@playwright/test";
import { km, pesos, porPais, ubica, type Candidato, type Regla } from "../../src/lib/tools/ubicar/region";
import { acercamiento, borde } from "../../src/lib/tools/ubicar/zona";

/* Puro: puntajes inventados, respuestas que se pueden calcular a mano. */
const REGLA: Regla = { T: 1, ancho: 100, q: 0.8, h: 1 }, en = (la: number, lo: number, s: number): Candidato => ({ la, lo, s });

test("las distancias son las del globo, también al cruzar el meridiano 180", () => {
    expect(km(-33.45, -70.67, -20.21, -70.15)).toBeCloseTo(1473, -1); expect(km(0, 179.5, 0, -179.5)).toBeCloseTo(111.2, 0);
});
test("los pesos suman uno y T los reparte", () => {
    const c = [en(0, 0, 10), en(0, 1, 9)], a = pesos(c, 1), b = pesos(c, 4);
    expect(a[0]! + a[1]!).toBeCloseTo(1); expect(a[0]).toBeCloseTo(0.731, 2); expect(b[0]!).toBeLessThan(a[0]!);
});
test("gana el grupo de vecinos y no el candidato suelto más alto", () => {
    const c = [en(48.85, 2.35, 10), en(-33.4, -70.6, 9.6), en(-33.5, -70.7, 9.6), en(-33.45, -70.65, 9.5)], r = ubica(c, REGLA);
    expect(km(r.la, r.lo, -33.45, -70.65)).toBeLessThan(15);
});
test("el círculo es chico si todo apunta al mismo lugar, y enorme si está repartido", () => {
    const junto = ubica([en(10, 10, 5), en(10.1, 10, 5), en(10, 10.1, 5)], REGLA), lejos = ubica([en(10, 10, 5), en(-30, 140, 5), en(50, -100, 5)], REGLA);
    expect(junto.radio).toBe(25); expect(lejos.radio).toBeGreaterThan(5000);
});
test("un grupo a los dos lados del meridiano 180 queda en el medio y no en África", () => {
    const r = ubica([en(-17, 179.8, 5), en(-17, -179.8, 5)], REGLA); expect(Math.abs(r.lo)).toBeGreaterThan(179.5);
});
test("los países salen por peso, y lo que cae en el mar no cuenta", () => {
    const c = [en(0, 0, 3), en(0, 0, 3), en(0, 0, 3), en(0, 0, 3)], p = porPais(c, (i) => ["CL", "CL", "AR", ""][i]!, 1);
    expect(p.map((x) => x.pais)).toEqual(["CL", "AR"]); expect(p[0]!.parte).toBeCloseTo(2 / 3);
});

test("el borde del círculo queda a la misma distancia del centro, también cerca del polo y en el meridiano 180", () => {
    for (const [la, lo, r] of [[-33.4, -70.6, 400], [68, 20, 900], [-17, 179.5, 1200]] as const) for (const [a, o] of borde(la, lo, r)) expect(Math.abs(km(la, lo, a, o) - r)).toBeLessThan(r * 0.002 + 0.1);
    const l = borde(-17, 179.5, 1200).map((x) => x[1]); expect(Math.max(...l) - Math.min(...l)).toBeLessThan(30);
});
test("el acercamiento muestra el círculo entero, ni como un punto ni cortado", () => {
    for (const [la, r] of [[-33, 25], [0, 400], [60, 2500], [-54, 800]] as const) {
        const z = acercamiento(la, r, 320), px = (2 * r * 256 * 2 ** z) / (40_030 * Math.cos((la * Math.PI) / 180));
        if (z > 1 && z < 11) { expect(px).toBeGreaterThan(200); expect(px).toBeLessThan(230); }
    }
});
