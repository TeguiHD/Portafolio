import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { nombreDelPunto } from "../../src/modules/pulse/lib/lugar";

/** Hasta el 29-12-2026 el nombre se pedía a una dirección que no existe y, sin nombre, se contestaba el tiempo de Santiago. */
test("la ubicación que alguien da se nombra aquí, y nunca termina en Santiago si no está cerca", () => {
    const n = (la: number, lo: number) => { const l = nombreDelPunto(la, lo); return l.pais ? `${l.nombre}, ${l.pais}` : l.nombre; };
    expect([n(-53.16, -70.92), n(-20.21, -70.15), n(-27.15, -109.43), n(-33.45, -70.67)]).toEqual(["Punta Arenas, Chile", "Iquique, Chile", "Hanga Roa, Chile", "Santiago, Chile"]);
    expect([n(40.4, -3.7), n(-34.6, -58.4)]).toEqual(["Madrid, España", "Buenos Aires, Argentina"]);
    // En medio del Pacífico no se dice el nombre de una ciudad.
    expect(n(0, -140)).toBe("Tu ubicación");
});

test("el punto se pide tal como llegó, sin buscarle el nombre afuera", () => {
    const ruta = readFileSync("src/app/api/pulse/context/route.ts", "utf8");
    expect(ruta).not.toContain("/v1/reverse"); expect(ruta).toMatch(/nombreDelPunto\(lat, lon\)/);
});
