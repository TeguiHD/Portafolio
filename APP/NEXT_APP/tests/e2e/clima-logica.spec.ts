import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { codigoDe, dias, enLugar, solDelDia } from "../../src/lib/clima";
import { ARCHIVO, CABECERA, cabeceraDe, deCual, desdeLluvia, enElMomento, esquinas, guardaLluvia, leeCabecera, NX, NY, PASOS, POR_PASO, POR_PUNTO, PUNTOS, sacaLluvia, serie, TRAMO, tramosDe, urlDe, type Hora } from "../../src/modules/mapa/planeta/tiempo";
import { climaDe } from "../../src/modules/pulse/lib/clima";
import { lugarPorNombre, lugarPorPunto } from "../../src/modules/pulse/lib/lugar";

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

/** Un punto con la temperatura en décimas que se pida para cada paso. */
function punto(t: (k: number) => number, lluvia: (k: number) => number = () => 0, nubes = 0): Uint8Array {
    const b = new Uint8Array(POR_PUNTO), v = new DataView(b.buffer);
    for (let k = 0; k < PASOS; k++) { v.setInt16(k * POR_PASO, t(k)); v.setInt8(k * POR_PASO + 2, -30); v.setInt8(k * POR_PASO + 3, 40); b[k * POR_PASO + 4] = guardaLluvia(lluvia(k)); b[k * POR_PASO + 5] = nubes; }
    return b;
}

test.describe("de las horas al día", () => {
    test("entre dos horas se va en línea recta, y fuera de lo que cubre no se inventa", () => {
        const s = serie([punto((k) => k * 10)], [1], DESDE);
        expect(s).toHaveLength(PASOS); expect(s[3]!.temperatura).toBe(3);
        expect(enElMomento(s, DESDE + 1.5 * HORA)!.temperatura).toBeCloseTo(0.5, 9);
        expect(enElMomento(s, DESDE + (PASOS - 1) * TRAMO)!.temperatura).toBe(PASOS - 1);
        expect(enElMomento(s, DESDE - 1)).toBeNull(); expect(enElMomento(s, DESDE + (PASOS - 1) * TRAMO + 1)).toBeNull(); expect(enElMomento([], DESDE)).toBeNull();
        expect(() => serie([new Uint8Array(10)], [1], DESDE)).toThrow(/cortado/);
    });

    test("un día sale solo si está entero, y va de medianoche a medianoche del lugar", () => {
        const s = serie([punto((k) => k * 10)], [1], DESDE), ahora = CORRIDA + 5 * HORA, d = dias(s, "America/Santiago", ahora, 9);
        // El archivo va de las 9 del 28 a las 15 del 1 de enero en Santiago: el primer día quedó atrás y el último está cortado.
        expect(d.map((x) => x.fecha)).toEqual(["2026-12-29", "2026-12-30", "2026-12-31"]);
        const suyas = s.filter((h) => enLugar(h.hora, "America/Santiago").fecha === "2026-12-30").map((h) => h.temperatura);
        expect(suyas).toHaveLength(8); expect(d[1]).toMatchObject({ minima: Math.min(...suyas), maxima: Math.max(...suyas) });
        expect(dias(s, "America/Santiago", ahora, 2)).toHaveLength(2);
    });

    test("con el archivo al día hay tres días en cualquier parte y a cualquier hora", () => {
        // Una corrida se publica unas 4 o 5 horas después y la reemplaza la siguiente, 6 más tarde.
        const s = serie([punto(() => 0)], [1], DESDE);
        for (const zona of ["Pacific/Kiritimati", "Pacific/Apia", "Asia/Tokyo", "Asia/Kathmandu", "Europe/London", "America/Santiago", "Pacific/Easter", "Pacific/Pago_Pago"])
            for (let h = 4; h <= 11; h += 0.5) expect(dias(s, zona, CORRIDA + h * HORA, 3), `${zona} a las ${h} h`).toHaveLength(3);
    });

    test("el cielo: con menos de tres décimas no llueve, y la nieve es nieve", () => {
        const c = (lluvia: number, nubes: number, nieve = false) => codigoDe({ lluvia, nubes, nieve });
        expect([c(0, 0), c(0, 30), c(0, 60), c(0.2, 95)]).toEqual([0, 1, 2, 3]);
        expect([c(0.3, 100), c(9, 100), c(30, 100)]).toEqual([61, 63, 65]); expect(c(1, 100, true)).toBe(71);
    });

    test("el sol sale y se pone a la hora del Observatorio Naval de Estados Unidos", () => {
        // aa.usno.navy.mil/api/rstt/oneday, consultado el 29-12-2026.
        for (const [la, lo, fecha, zona, sale, pone] of [[-33.45, -70.66, "2026-12-29", "America/Santiago", "06:34", "20:55"], [-53.16, -70.91, "2026-12-29", "America/Punta_Arenas", "05:18", "22:13"], [35.69, 139.69, "2026-12-29", "Asia/Tokyo", "06:50", "16:36"],
            [-0.18, -78.47, "2026-03-20", "America/Guayaquil", "06:18", "18:25"], [-13.83, -171.77, "2026-12-29", "Pacific/Apia", "06:01", "18:57"], [51.51, -0.13, "2026-06-21", "Europe/London", "04:43", "21:22"]] as const) {
            const s = solDelDia(la, lo, fecha, zona)!, min = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3));
            for (const [mio, suyo] of [[s.sale, sale], [s.pone, pone]] as const) { const e = enLugar(mio, zona); expect(e.fecha, zona).toBe(fecha); expect(Math.abs(min(e.hora) - min(suyo)), `${zona} ${e.hora} ${suyo}`).toBeLessThanOrEqual(1); }
        }
        expect(solDelDia(69.65, 18.96, "2026-12-29", "Europe/Oslo")).toBeNull(); expect(solDelDia(-90, 0, "2026-12-29", "UTC")).toBeNull();
    });
});

test.describe("de qué lugar es", () => {
    test("un nombre se encuentra con y sin tildes, en español o como se llama allá", () => {
        const n = (t: string) => { const l = lugarPorNombre(t); return l && `${l.nombre}, ${l.pais}`; };
        expect([n("Santiago"), n("SANTIAGO, chile"), n("iquique"), n("London"), n("sao paulo"), n("Puente Alto")]).toEqual(["Santiago, Chile", "Santiago, Chile", "Iquique, Chile", "Londres, Reino Unido", "São Paulo, Brasil", "Puente Alto, Chile"]);
        // Entre dos del mismo nombre gana la más grande; con el país se pide la otra.
        expect([n("Los Ángeles"), n("Los Ángeles, Chile")]).toEqual(["Los Ángeles, Estados Unidos", "Los Ángeles, Chile"]);
        for (const malo of ["", " ", "Zxqwv", "Santiago, Marte", "__proto__", "../etc", "🙂", ","]) expect(n(malo), malo).toBeNull();
    });

    test("cada lugar trae la hora que rige ahí", () => {
        expect(["Santiago", "Punta Arenas", "Coyhaique", "Hanga Roa", "Tokio", "Nueva York"].map((t) => lugarPorNombre(t)!.zona)).toEqual(["America/Santiago", "America/Punta_Arenas", "America/Coyhaique", "Pacific/Easter", "Asia/Tokyo", "America/New_York"]);
        expect(lugarPorPunto(-27.15, -109.43)).toMatchObject({ nombre: "Hanga Roa", pais: "Chile", zona: "Pacific/Easter" });
        expect(lugarPorPunto(-20.21, -70.15)).toMatchObject({ nombre: "Iquique", pais: "Chile", la: -20.21, lo: -70.15 });
        expect(lugarPorPunto(40.4, -3.7)).toMatchObject({ nombre: "Madrid", zona: "Europe/Madrid" });
        expect(lugarPorPunto(0, -140)).toMatchObject({ nombre: "Tu ubicación", pais: "" });
    });
});

test.describe("el clima de un lugar", () => {
    let carpeta = "";
    test.beforeEach(() => { carpeta = mkdtempSync(join(tmpdir(), "clima-")); });
    test.afterEach(() => { rmSync(carpeta, { recursive: true, force: true }); });
    /** Un planeta entero con el mismo tiempo en todas partes: 55 MB que casi no pesan en disco. */
    const escribe = (p: Uint8Array, corta = 0) => { const b = Buffer.alloc(CABECERA + PUNTOS * POR_PUNTO); b.set(cabeceraDe({ corrida: CORRIDA, desde: DESDE })); for (let i = 0; i < PUNTOS; i++) b.set(p, CABECERA + i * POR_PUNTO); writeFileSync(join(carpeta, ARCHIVO), corta ? b.subarray(0, -corta) : b); };
    const iquique = lugarPorNombre("Iquique")!, ahora = CORRIDA + 5 * HORA;

    test("sale la temperatura, el viento y tres días", async () => {
        escribe(punto((k) => 150 + k, (k) => (k === 12 ? 9 : 0), 50));
        const c = (await climaDe(iquique, carpeta, ahora))!;
        expect(c).toMatchObject({ city: "Iquique", country: "Chile", timezone: "America/Santiago", currentTime: "2026-12-29T08:00", weatherCode: 2, isDay: true });
        expect(c.temperature).toBeCloseTo(15.767, 2); expect(c.windSpeed).toBeCloseTo(50, 6);
        expect(c.forecast.map((d) => d.dayLabel)).toEqual(["mar", "mié", "jue"]); expect(c.forecast.map((d) => d.weatherCode)).toEqual([63, 2, 2]);
        expect(c.sunrise).toMatch(/^2026-12-29T0[67]:/);
    });

    test("sin archivo, viejo o de otra hora no hay clima; cortado es una falla", async () => {
        expect(await climaDe(iquique, carpeta, ahora)).toBeNull();
        escribe(punto(() => 150));
        expect(await climaDe(iquique, carpeta, CORRIDA + 37 * HORA)).toBeNull(); expect(await climaDe(iquique, carpeta, DESDE - HORA)).toBeNull();
        escribe(punto(() => 150), 1);
        await expect(climaDe(iquique, carpeta, ahora)).rejects.toThrow(/no es el archivo/);
    });
});
