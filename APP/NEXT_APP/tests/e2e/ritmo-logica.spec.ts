import { expect, test } from "@playwright/test";
import { Ritmo } from "../../src/modules/juegos/comun/ritmo";

const veces = (r: Ritmo, n: number, ms: number) => Array.from({ length: n }, () => r.lento(ms)).filter(Boolean).length;
test("un equipo lento baja la nitidez pronto; uno que alcanza, nunca", () => {
    expect(veces(new Ritmo(), 1200, 16.7)).toBe(0); expect(veces(new Ritmo(), 60, 33)).toBe(1);
    // A tres cuadros por segundo decide en segundo y medio, no en veinte.
    expect(veces(new Ritmo(), 5, 330)).toBe(1);
});
test("volver a la pestaña después de un rato no cuenta como lentitud, y unos pocos cuadros sueltos tampoco", () => {
    const r = new Ritmo(); expect(veces(r, 4, 400)).toBe(0); expect(r.lento(30_000)).toBe(false); expect(veces(r, 59, 16)).toBe(0);
    const s = new Ritmo(); let bajas = 0; for (let i = 0; i < 600; i++) if (s.lento(i % 5 === 0 ? 40 : 16)) bajas++; expect(bajas).toBe(0);
});
