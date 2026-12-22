import { expect, test } from "@playwright/test";
import crudo from "../../src/modules/juegos/comuna/comunas.json" with { type: "json" };
import { anotar, buscar, caja, cercania, compartir, delDia, faciles, hacia, kilometros, mapaRegion, region, rumbo, trazo, VACIAS, type Datos } from "../../src/modules/juegos/comuna/motor";

const datos = crudo as unknown as Datos, L = datos.comunas, de = (n: string) => L.find((c) => c.n === n)!;

test("están las 345 comunas con silueta, sin códigos repetidos y con sus tildes", () => {
    expect(L).toHaveLength(345); expect(new Set(L.map((c) => c.c)).size).toBe(345); expect(datos.regiones).toHaveLength(16);
    for (const n of ["Ñuñoa", "Camiña", "Curicó", "Peñalolén", "Aysén", "O'Higgins", "Viña del Mar", "San Joaquín"]) expect(de(n), n).toBeTruthy();
    for (const c of L) { const [w, h] = caja(c); expect(Math.max(w, h), c.n).toBeGreaterThan(985); expect(Math.max(w, h), c.n).toBeLessThanOrEqual(1001); expect(c.s[0]!.length, c.n).toBeGreaterThan(14); expect(c.x).toBeLessThan(-66); expect(c.y).toBeLessThan(-17); }
});
test("la distancia y el rumbo son los del mapa", () => {
    expect(kilometros(de("Santiago"), de("Valparaíso"))).toBeGreaterThan(80); expect(kilometros(de("Santiago"), de("Valparaíso"))).toBeLessThan(110);
    expect(kilometros(de("Arica"), de("Punta Arenas"))).toBeGreaterThan(3800); expect(hacia(rumbo(de("Santiago"), de("Arica")))).toBe("al norte"); expect(hacia(rumbo(de("Santiago"), de("Puerto Montt")))).toBe("al sur");
    expect(hacia(rumbo(de("Santiago"), de("Valparaíso")))).toMatch(/oeste/); expect(cercania(0)).toBe(1); expect(cercania(5000)).toBe(0); expect(cercania(10)).toBeGreaterThan(cercania(40));
});
test("buscar no pide tildes y pone primero la que parte igual", () => {
    expect(buscar(L, "nunoa")[0]!.n).toBe("Ñuñoa"); expect(buscar(L, "ohigg")[0]?.n ?? buscar(L, "o higg")[0]!.n).toBe("O'Higgins"); expect(buscar(L, "maipo").map((c) => c.n)).toEqual(["Isla de Maipo", "San José de Maipo"]);
    expect(buscar(L, "chillan").map((c) => c.n)).toEqual(["Chillán", "Chillán Viejo"]); expect(buscar(L, "  ")).toEqual([]); expect(buscar(L, "zzz")).toEqual([]); expect(buscar(L, "san")).toHaveLength(7);
});
test("la del día es la misma para una fecha y no se repite en 345 días", () => {
    const v = Array.from({ length: 345 }, (_, i) => delDia(L, new Date(Date.UTC(2026, 11, 22 + i)).toISOString().slice(0, 10)).c);
    expect(new Set(v).size).toBe(345); expect(delDia(L, "2026-12-22").c).toBe(v[0]); expect(faciles(L).length).toBeGreaterThan(50);
});
test("la racha sigue solo de un día para otro, y cada día se anota una vez", () => {
    let c = anotar(VACIAS, "2026-12-30", 3, true); c = anotar(c, "2026-12-31", 5, true); c = anotar(c, "2027-01-01", 1, true); expect([c.racha, c.mejor, c.ganadas]).toEqual([3, 3, 3]); expect(c.reparto).toEqual([1, 0, 1, 0, 1, 0]);
    expect(anotar(c, "2027-01-01", 2, true)).toBe(c); c = anotar(c, "2027-01-03", 2, true); expect([c.racha, c.mejor]).toEqual([1, 3]); c = anotar(c, "2027-01-04", 6, false); expect([c.racha, c.jugadas, c.ganadas]).toEqual([0, 5, 4]);
});
test("el resultado para compartir no cuenta cuál era", () => {
    const m = de("Talca"), t = compartir("2026-12-22", m, [de("Santiago"), de("Curicó"), m]); expect(t).not.toMatch(/Talca|Santiago|Curicó/); expect(t.split("\n")).toHaveLength(5); expect(t).toContain("3 de 6"); expect(t).toContain("↓ ");
});
test("el mapa de la región calza: cada comuna queda en su lugar y Rapa Nui no lo estira", () => {
    const m = mapaRegion(datos, de("Quilpué")); expect(m.comunas.map((o) => o.c.n)).not.toContain("Isla de Pascua"); expect(m.w).toBeLessThan(260);
    const q = m.comunas.find((o) => o.c.n === "Quilpué")!; expect(q.d).not.toBe(trazo(de("Quilpué"))); expect(q.x).toBeGreaterThan(0); expect(q.y).toBeLessThan(m.h);
});

test("cada región se nombra como corresponde", () => {
    expect(datos.regiones.map(region)).toEqual(expect.arrayContaining(["región del Maule", "región del Biobío", "región Metropolitana", "región de O'Higgins", "región de La Araucanía", "región de Los Ríos"]));
});
