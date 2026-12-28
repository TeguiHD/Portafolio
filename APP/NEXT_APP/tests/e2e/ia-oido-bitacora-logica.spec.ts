import { expect, test } from "@playwright/test";
import { alargar, filas, horas, jornadas, nombreJornada, sanearRatos, type Rato } from "../../src/modules/ia/oido/bitacora";
import type { Anotado } from "../../src/modules/ia/oido/guardado";

/** La bitácora de «Oído»: qué ratos se escuchó de verdad, qué sonó en ellos y cómo se reparte en la línea de tiempo. */
const H = 3_600_000, MIN = 60_000, en = (dia: number, h: number, m = 0) => new Date(2026, 11, dia, h, m).getTime();
const suceso = (clave: string, t: number, dura = 2): Anotado => ({ id: `${t}-${clave}`, clave, t, dura });

test.describe("sin navegador: bitácora de Oído", () => {
    test("la noche que cruza la medianoche es una sola jornada, y la tarde siguiente es otra", () => {
        const j = jornadas([{ de: en(27, 23), a: en(28, 7) }, { de: en(28, 15), a: en(28, 16) }], [suceso("perro", en(28, 3)), suceso("timbre", en(28, 15, 30))]);
        expect(j.map((x) => [x.de, x.a, x.sucesos.map((s) => s.clave)])).toEqual([[en(28, 15), en(28, 16), ["timbre"]], [en(27, 23), en(28, 7), ["perro"]]]);
    });
    test("un corte se cuenta como tiempo sin escuchar; una pausa de segundos no es un corte", () => {
        const [j] = jornadas([{ de: en(27, 23), a: en(28, 2) }, { de: en(28, 2, 12), a: en(28, 5) }, { de: en(28, 5) + 40_000, a: en(28, 7) }], []);
        expect(j!.cortes).toEqual([{ de: en(28, 2), a: en(28, 2, 12) }]);
        expect(j!.escuchado).toBe(8 * H - 12 * MIN);
    });
    test("lo anotado antes de que existieran los ratos no se pierde", () => {
        const [j] = jornadas([], [suceso("timbre", en(20, 10)), suceso("perro", en(20, 11))]);
        expect([j!.de, j!.sucesos.length]).toEqual([en(20, 10), 2]);
        // De esa época no se sabe cuándo se escuchó: no se inventa un tiempo escuchado ni un corte.
        expect([j!.escuchado, j!.cortes]).toEqual([null, []]);
    });
    test("un sonido que quedó fuera de todo rato alarga su jornada en vez de caerse de la línea", () => {
        const [j] = jornadas([{ de: en(28, 10), a: en(28, 11) }], [suceso("auto", en(28, 11), 30)]);
        expect(j!.a).toBe(en(28, 11) + 30_000);
    });
    test("cada sonido es una fila, de más a menos veces, y lo muy junto se dibuja como un solo tramo", () => {
        const [j] = jornadas([{ de: en(28, 0), a: en(28, 8) }], [suceso("perro", en(28, 1)), suceso("perro", en(28, 1) + 20_000), suceso("perro", en(28, 6)), suceso("auto", en(28, 4), 60)]), f = filas(j!);
        expect(f.map((x) => [x.clave, x.n, x.tramos.length])).toEqual([["perro", 3, 2], ["auto", 1, 1]]);
        expect(f[0]!.tramos[0]).toMatchObject({ de: 1 / 8, n: 2 }); expect(f[1]!.tramos[0]!.de).toBeCloseTo(0.5, 5);
        for (const x of f) for (const t of x.tramos) { expect(t.de).toBeGreaterThanOrEqual(0); expect(t.a).toBeLessThanOrEqual(1); expect(t.a).toBeGreaterThan(t.de); }
    });
    test("la regla de horas cae en horas redondas y no se llena", () => {
        for (const [largo, ultima] of [[10 * MIN, 1], [50 * MIN, 1], [8 * H, 1], [23 * H, 1]] as const) {
            const [j] = jornadas([{ de: en(27, 21, 7), a: en(27, 21, 7) + largo }], []), h = horas(j!);
            expect(h.length).toBeGreaterThanOrEqual(1); expect(h.length).toBeLessThanOrEqual(6); expect(h.at(-1)!.x).toBeLessThanOrEqual(ultima);
            for (const x of h) expect(Number(x.texto.slice(3)) % 5).toBe(0);
        }
        expect(horas(jornadas([{ de: en(27, 23), a: en(28, 7) }], [])[0]!).map((x) => x.texto)).toEqual(["00:00", "02:00", "04:00", "06:00"]);
    });
    test("la jornada se nombra como la diría una persona", () => {
        const nombre = (r: Rato, ahora: number) => nombreJornada(jornadas([r], [])[0]!, new Date(ahora));
        expect(nombre({ de: en(28, 9, 10), a: en(28, 11, 40) }, en(28, 12))).toBe("Hoy, de 09:10 a 11:40");
        expect(nombre({ de: en(27, 23, 10), a: en(28, 7, 2) }, en(28, 8))).toBe("Anoche, de 23:10 a 07:02");
        expect(nombre({ de: en(27, 10), a: en(27, 12) }, en(28, 8))).toBe("Ayer, de 10:00 a 12:00");
        expect(nombre({ de: en(24, 22), a: en(25, 6) }, en(28, 8))).toBe("Jueves 24 de diciembre, de 22:00 a 06:00");
    });
    test("el rato en curso se alarga y no se repite; se guardan los últimos 200", () => {
        let r: Rato[] = []; for (let k = 0; k < 5; k++) r = alargar(r, en(28, 1), en(28, 1) + k * 30_000);
        expect(r).toEqual([{ de: en(28, 1), a: en(28, 1) + 120_000 }]);
        for (let k = 0; k < 250; k++) r = alargar(r, en(1, 0) + k * H, en(1, 0) + k * H + MIN);
        expect(r.length).toBe(200);
    });
    test("lo guardado roto no bota la página", () => {
        expect(sanearRatos([{ de: 1, a: 5 }, { de: 5, a: 1 }, { de: "x", a: 2 }, null, 3])).toEqual([{ de: 1, a: 5 }]); expect(sanearRatos("hola")).toEqual([]);
    });
});
