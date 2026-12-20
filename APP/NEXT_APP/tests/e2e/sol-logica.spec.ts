import { expect, test } from "@playwright/test";
import { avanceDelDia, esDeNoche, solSantiago } from "../../src/lib/sol";

/** Minutos entre dos instantes (con signo). */
const minutos = (a: number, b: Date) => (a - b.getTime()) / 60_000;

test.describe("sol de Santiago", () => {
    test("la salida y la puesta caen a la hora de las tablas, en verano y en invierno", () => {
        // Referencias (timeanddate.com, Santiago): 21-12-2026 sale 6:29 y se pone 20:50 (UTC−3);
        // 21-06-2026 sale 7:46 y se pone 17:42 (UTC−4). Tolerancia de 6 minutos.
        const verano = solSantiago(new Date("2026-12-21T15:00:00-03:00"));
        expect(Math.abs(minutos(verano.salida, new Date("2026-12-21T06:29:00-03:00")))).toBeLessThan(6);
        expect(Math.abs(minutos(verano.puesta, new Date("2026-12-21T20:50:00-03:00")))).toBeLessThan(6);
        const invierno = solSantiago(new Date("2026-06-21T12:00:00-04:00"));
        expect(Math.abs(minutos(invierno.salida, new Date("2026-06-21T07:46:00-04:00")))).toBeLessThan(6);
        expect(Math.abs(minutos(invierno.puesta, new Date("2026-06-21T17:42:00-04:00")))).toBeLessThan(6);
    });

    test("es de día o de noche según el sol, no según la hora fija", () => {
        expect(esDeNoche(new Date("2026-12-19T19:30:00-03:00"))).toBe(false); // diciembre: todavía hay sol
        expect(esDeNoche(new Date("2026-12-19T21:30:00-03:00"))).toBe(true);
        expect(esDeNoche(new Date("2026-12-20T02:00:00-03:00"))).toBe(true);
        expect(esDeNoche(new Date("2026-12-20T05:30:00-03:00"))).toBe(true);
        expect(esDeNoche(new Date("2026-12-20T10:00:00-03:00"))).toBe(false);
        expect(esDeNoche(new Date("2026-06-21T18:30:00-04:00"))).toBe(true); // junio: ya es de noche
        expect(esDeNoche(new Date("2026-06-21T12:00:00-04:00"))).toBe(false);
    });

    test("el avance del día va de 0 al salir el sol a 1 al ponerse, y es null de noche", () => {
        const { salida, puesta } = solSantiago(new Date("2026-12-21T15:00:00-03:00"));
        expect(avanceDelDia(new Date(salida + 1000))).toBeCloseTo(0, 2);
        expect(avanceDelDia(new Date((salida + puesta) / 2))).toBeCloseTo(0.5, 2);
        expect(avanceDelDia(new Date(puesta - 1000))).toBeCloseTo(1, 2);
        expect(avanceDelDia(new Date("2026-12-21T23:00:00-03:00"))).toBeNull();
    });
});
