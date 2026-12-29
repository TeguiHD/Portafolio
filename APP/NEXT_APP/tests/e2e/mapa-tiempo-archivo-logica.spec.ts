import { expect, test } from "@playwright/test";
import { CABECERA, cabeceraDe, deCual, desdeLluvia, esquinas, guardaLluvia, leeCabecera, NX, NY, PASOS, PUNTOS, sacaLluvia, TRAMO, tramosDe, urlDe } from "../../src/modules/mapa/planeta/tiempo";

const HORA = 3_600_000, CORRIDA = Date.UTC(2026, 11, 29, 6), DESDE = CORRIDA - 18 * HORA;

test.describe("el archivo del GFS", () => {
    const INDICE = ["1:0:d=2026122906:PRMSL:mean sea level:9 hour fcst:", "2:500:d=2026122906:TMP:surface:9 hour fcst:", "3:900:d=2026122906:TMP:2 m above ground:9 hour fcst:", "4:1500:d=2026122906:UGRD:10 m above ground:9 hour fcst:",
        "5:2100:d=2026122906:VGRD:10 m above ground:9 hour fcst:", "6:2700:d=2026122906:CSNOW:surface:9 hour fcst:", "7:2800:d=2026122906:CSNOW:surface:6-9 hour ave fcst:", "8:2900:d=2026122906:APCP:surface:6-9 hour acc fcst:", "9:3300:d=2026122906:TCDC:entire atmosphere:9 hour fcst:", "10:3900:d=2026122906:LAND:surface:9 hour fcst:"].join("\n");

    test("cada variable va de su primer octeto al anterior de la que sigue", () => {
        expect(tramosDe(INDICE, 9)).toEqual({ temperatura: [900, 1499], este: [1500, 2099], norte: [2100, 2699], lluvia: [2900, 3299], nubes: [3300, 3899], nieve: [2700, 2799] });
        // La de otra hora no sirve, y tampoco un índice sin una de ellas o que termina en ella.
        expect(() => tramosDe(INDICE, 12)).toThrow(/no trae/);
        expect(() => tramosDe(INDICE.replace("APCP", "XXXX"), 9)).toThrow(/APCP/);
        expect(() => tramosDe(INDICE.split("\n").slice(0, 9).join("\n"), 9)).toThrow(/TCDC/);
    });

    test("la lluvia se acumula desde la última hora múltiplo de seis", () => {
        expect([3, 6, 9, 12, 15].map(desdeLluvia)).toEqual([0, 0, 6, 6, 12]);
        for (const mm of [0, 0.1, 0.3, 4.7, 9.9]) expect(sacaLluvia(guardaLluvia(mm))).toBeCloseTo(mm, 5);
        for (const mm of [10, 25, 99, 165]) expect(sacaLluvia(guardaLluvia(mm))).toBe(mm);
        expect(sacaLluvia(guardaLluvia(400))).toBe(165);
    });

    test("lo que ya pasó sale de la corrida más cercana y lo que viene, de la última", () => {
        for (let k = -1; k < PASOS; k++) {
            const hora = DESDE + k * TRAMO, { corrida, f } = deCual(hora, CORRIDA);
            expect(corrida + f * HORA).toBe(hora); expect(corrida).toBeLessThanOrEqual(CORRIDA); expect(f).toBeGreaterThanOrEqual(3); if (corrida < CORRIDA) expect(f).toBeLessThanOrEqual(6);
        }
        expect(urlDe(CORRIDA, 9)).toBe("https://noaa-gfs-bdp-pds.s3.amazonaws.com/gfs.20261229/06/atmos/gfs.t06z.pgrb2.0p50.f009");
    });

    test("el encabezado dice de cuándo es, y uno ajeno o alterado no se acepta", () => {
        const b = cabeceraDe({ corrida: CORRIDA, desde: DESDE });
        expect(leeCabecera(b)).toEqual({ corrida: CORRIDA, desde: DESDE });
        expect(leeCabecera(b.slice(0, 40))).toBeNull(); expect(leeCabecera(new Uint8Array(CABECERA))).toBeNull();
        for (const i of [0, 5, 9, 11, 20, 28]) { const c = b.slice(); c[i]! ^= 1; expect(leeCabecera(c), `octeto ${i}`).toBeNull(); }
        expect(leeCabecera(cabeceraDe({ corrida: CORRIDA, desde: CORRIDA }))).toBeNull();
    });

    test("las esquinas pesan uno entre las cuatro, también en los polos y al cruzar los 180°", () => {
        for (const [la, lo] of [[-33.45, -70.67], [90, 0], [-90, 0], [0, 180], [0, -180], [12.3, 179.9], [5, -0.1], [5, 359.9], [-89.9, -0.01]] as const) {
            const e = esquinas(la, lo); expect(e.reduce((s, [, w]) => s + w, 0)).toBeCloseTo(1, 9);
            for (const [p, w] of e) { expect(p).toBeGreaterThanOrEqual(0); expect(p).toBeLessThan(PUNTOS); expect(w).toBeGreaterThanOrEqual(-1e-12); }
            // El promedio de las posiciones de las esquinas devuelve el punto.
            expect(e.reduce((s, [p, w]) => s + (90 - Math.floor(p / NX) * 0.5) * w, 0)).toBeCloseTo(la, 6);
        }
        expect(esquinas(0, 180)[0]![0]).toBe(esquinas(0, -180)[0]![0]);
        expect(esquinas(5, 359.9)[1]![0] % NX).toBe(0); expect(NY).toBe(361);
    });
});
