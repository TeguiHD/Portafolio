import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import { expect, test } from "@playwright/test";
import { escribeMundo, leeMundo } from "../../src/modules/mapa/pagina/enlace";
import { abreCampo, lee } from "../../src/modules/mapa/pagina/malla";
import { deAhora } from "../../src/modules/mapa/pagina/filas";
import { diceTiempo, filasDelMundo } from "../../src/modules/mapa/pagina/planeta/filas";
import { orilla, RAMPA_TEMPERATURA_MUNDO, tono } from "../../src/modules/mapa/pagina/pinturas";
import { ANTES, esquinas, guardaLluvia, PASOS, POR_PASO, POR_PUNTO, PUNTOS, type Mundo } from "../../src/modules/mapa/planeta/tiempo";
import { armaCapa, extremosDe, resumenDe, type Ciudad } from "../../src/modules/mapa/planeta/tiempo-arma";
import { archivoCapa, capaPosible, formaDe, HORAS, leeResumen, MALLAS, RESUMEN, type DeTiempo } from "../../src/modules/mapa/planeta/tiempo-capas";
import { capaDeTiempo, crear, tiempoMundo } from "../../src/modules/mapa/servidor/planeta";

const CORRIDA = Date.UTC(2026, 11, 29, 6), MIN = 60_000;
/** Un planeta a 10° con viento del oeste y seco, salvo donde se diga. */
function planeta(cambios: { la: number; lo: number; hora: number; t?: number; u?: number; v?: number; mm?: number }[] = []): Mundo {
    const datos = new Uint8Array(PUNTOS * POR_PUNTO), d = new DataView(datos.buffer);
    for (let i = 0; i < PUNTOS; i++) for (let k = 0; k < PASOS; k++) { const o = i * POR_PUNTO + k * POR_PASO; d.setInt16(o, 100); d.setInt8(o + 2, 20); }
    for (const c of cambios) for (const [p, peso] of esquinas(c.la, c.lo)) if (peso > 0) {
        const o = p * POR_PUNTO + (c.hora + ANTES) * POR_PASO;
        if (c.t !== undefined) d.setInt16(o, c.t * 10); if (c.u !== undefined) d.setInt8(o + 2, c.u); if (c.v !== undefined) d.setInt8(o + 3, c.v); if (c.mm !== undefined) d.setUint8(o + 4, guardaLluvia(c.mm));
    }
    return { corrida: CORRIDA, desde: CORRIDA - ANTES * 3 * 3_600_000, datos };
}
const campo = (m: Mundo, k: DeTiempo, h: number) => { const b = armaCapa(m, k, h); return abreCampo(MALLAS[k], formaDe(k), b.buffer as ArrayBuffer); };

test("cada valor queda en su lugar y en su hora, también en los polos y a los dos lados de los 180°", () => {
    const m = planeta([{ la: -33.5, lo: -70.5, hora: 4, t: 31 }, { la: 35.5, lo: 139.5, hora: 4, t: -7 }, { la: -78.5, lo: 107, hora: 0, t: -88 }, { la: -18, lo: 180, hora: 0, t: 28 }, { la: 6, lo: 3, hora: 28, mm: 41.6 }, { la: 6, lo: 5, hora: 28, mm: 0.3 }, { la: 50, lo: -10, hora: 2, u: -30, v: 45 }]);
    const t4 = campo(m, "temperatura", 4), t0 = campo(m, "temperatura", 0);
    expect(lee(t4, -33.5, -70.5)).toBeCloseTo(31, 0); expect(lee(t4, 35.5, 139.5)).toBeCloseTo(-7, 0); expect(Math.abs(lee(t0, -33.5, -70.5)! - 10), "a otra hora no").toBeLessThan(0.4);
    expect(lee(t0, -78.5, 107), "un invierno antártico no se da vuelta a calor").toBeLessThan(-87);
    expect(Math.abs(lee(t0, -18, 180)! - 28)).toBeLessThan(0.4); expect(lee(t0, -18, -180)).toBe(lee(t0, -18, 180));
    const l = campo(m, "lluvia", 28); expect(lee(l, 6, 3)).toBeCloseTo(42, 0); expect(lee(l, 6, 5)).toBeCloseTo(0.3, 5); expect(lee(l, 20, 20)).toBe(0);
    const v = campo(m, "viento", 2); expect([lee(v, 50, -10, 0), lee(v, 50, -10, 1)]).toEqual([-30, 45]); expect([lee(v, 0, 0, 0), lee(v, 0, 0, 1)]).toEqual([20, 0]);
    for (const k of ["temperatura", "viento", "lluvia"] as const) { const { nx, ny } = MALLAS[k]; expect(armaCapa(m, k, 0).length).toBe(nx * ny * formaDe(k).canales * formaDe(k).octetos); }
    for (const h of [-1, HORAS, 1.5, NaN]) expect(() => armaCapa(m, "lluvia", h)).toThrow(RangeError);
});

const CIUDADES: Ciudad[] = [["Una", "Chile", -20, -70], ["Pegada a Una", "Chile", -20.5, -70], ["Dos", "Perú", -10, -75], ["Tres", "Rusia", 60, 100], ["Cuatro", "Canadá", 55, -100], ["Cinco", "Australia", -25, 135], ["Seis", "", 0, 0]];
test("los extremos salen en orden y separados; si no llueve en ninguna, no se nombra ninguna", () => {
    const m = planeta([{ la: -20, lo: -70, hora: 1, t: 40 }, { la: -20.5, lo: -70, hora: 1, t: 39 }, { la: -10, lo: -75, hora: 1, t: 35 }, { la: 60, lo: 100, hora: 1, t: -45 }, { la: 55, lo: -100, hora: 1, mm: 12 }, { la: 0, lo: 0, hora: 1, mm: 0.5 }]);
    const r = resumenDe(m, CIUDADES), n = (l: readonly (readonly [number, number])[]) => l.map(([i, v]) => [r.lugares[i]![0], v]);
    expect(n(r.extremos.temperatura[1]!).slice(0, 2)).toEqual([["Una, Chile", 40], ["Dos, Perú", 35]]); expect(r.extremos.temperatura[1]!.length).toBe(5); expect(n(r.extremos.temperatura[1]!).flat()).not.toContain("Pegada a Una, Chile");
    expect(n(r.extremos.frio[1]!)[0]).toEqual(["Tres, Rusia", -45]); expect(n(r.extremos.lluvia[1]!)).toEqual([["Cuatro, Canadá", 12]]); expect(r.extremos.lluvia[0]).toEqual([]);
    expect(r.v).toBe("2026122906"); expect(r.horas[0]).toBe(CORRIDA / MIN); expect(r.horas.length).toBe(HORAS); expect(leeResumen(JSON.stringify(r))).toEqual(r);
    expect(extremosDe(m, CIUDADES).lugares.map((l) => l[0])).toContain("Seis");
    for (const roto of ["", "{}", "null", JSON.stringify({ ...r, v: "../../etc" }), JSON.stringify({ ...r, horas: r.horas.slice(1) }), JSON.stringify({ ...r, extremos: { ...r.extremos, frio: [] } }), JSON.stringify({ ...r, lugares: [] })]) expect(() => leeResumen(roto), roto.slice(0, 30)).toThrow();
});

test("en la dirección entra una corrida, una capa y una hora; nada más", () => {
    for (const k of ["temperatura", "viento", "lluvia"] as const) for (const h of [0, 9, HORAS - 1]) expect(capaPosible("2026122906", archivoCapa(k, h))).toBe(true);
    for (const [v, a] of [["2026122906", `lluvia-${HORAS}.gz`], ["2026122906", "lluvia-01.gz"], ["2026122906", "lluvia-1"], ["2026122906", "nieve-1.gz"], ["2026122906", "../lluvia-1.gz"], ["..", "lluvia-1.gz"], ["2026122906/..", "lluvia-1.gz"], ["1926122906", "lluvia-1.gz"], ["2026122906", "lluvia-1.gz\n"]] as const) expect(capaPosible(v, a), `${v} ${a}`).toBe(false);
});

test("el servidor entrega lo que hay, dice si está atrasado y calla cuando ya no alcanza para mañana", async () => {
    const d = mkdtempSync(join(tmpdir(), "tiempo-mundo-")), m = planeta(), r = resumenDe(m, CIUDADES), gz = gzipSync(armaCapa(m, "lluvia", 3)); let t = CORRIDA + 6 * 3_600_000;
    const { warn, error } = console; console.warn = console.error = () => {};
    try {
        const vacia = crear(undefined, d, () => t); expect(await tiempoMundo(vacia, () => t)).toMatchObject({ estado: "sin-dato", tiempo: null, dice: "Ahora no tenemos el pronóstico del mundo." }); expect(await tiempoMundo(crear(undefined, "", () => t), () => t)).toMatchObject({ estado: "sin-dato" });
        writeFileSync(join(d, RESUMEN), JSON.stringify(r)); mkdirSync(join(d, "tiempo-2026122906")); writeFileSync(join(d, "tiempo-2026122906", "lluvia-3.gz"), gz);
        const x = crear(undefined, d, () => t); expect(await tiempoMundo(x, () => t)).toMatchObject({ estado: "al-dia", hasta: CORRIDA / MIN, dice: "", tiempo: { v: "2026122906" } });
        expect(gunzipSync((await capaDeTiempo("2026122906", "lluvia-3.gz", x))!).length).toBe(721 * 361 * 2); expect(await capaDeTiempo("2026122906", "lluvia-4.gz", x)).toBeNull(); expect(await capaDeTiempo("..", "lluvia-3.gz", x)).toBeNull();
        t = CORRIDA + 20 * 3_600_000; expect(await tiempoMundo(x, () => t)).toMatchObject({ estado: "atrasada", dice: "El pronóstico nuevo no ha llegado: este es el anterior." });
        t = CORRIDA + 61 * 3_600_000; expect(await tiempoMundo(x, () => t)).toMatchObject({ estado: "sin-dato", tiempo: null });
        t = CORRIDA - 3_600_000; expect(await tiempoMundo(x, () => t), "una corrida del futuro es un reloj malo").toMatchObject({ estado: "sin-dato" });
    } finally { Object.assign(console, { warn, error }); rmSync(d, { recursive: true, force: true }); }
});

test("las filas dicen dónde y cuánto; sin pronóstico lo dicen, y nunca con un cero", () => {
    const T = CORRIDA / MIN + 400, m = planeta([{ la: -20, lo: -70, hora: 2, t: 41 }, { la: 60, lo: 100, hora: 2, t: -45 }, { la: 0, lo: 0, hora: 2, mm: 12.4, u: 60, v: 0 }]), tiempo = resumenDe(m, CIUDADES), e = { estado: "al-dia", fuente: "GFS de la NOAA", respaldo: false, hasta: CORRIDA / MIN, dice: "", tiempo } as const;
    const f = (id: string, h = 2) => filasDelMundo(undefined, T, e, h).find((x) => x.id === id)!;
    expect(f("temperatura")).toMatchObject({ cifra: "41°", unidad: "en Una, Chile", nota: "Lo más frío, −45° en Tres, Rusia", regla: "Pronóstico en 7 ciudades", calculado: true }); expect(f("temperatura").items.length).toBe(10);
    expect(f("viento")).toMatchObject({ cifra: "60", unidad: "km/h en Seis" }); expect(f("lluvia")).toMatchObject({ cifra: "12", unidad: "mm en Seis", nota: "Lo que cae en 3 horas" }); expect(f("lluvia", 5)).toMatchObject({ cifra: "0", unidad: "ciudades con más de 1 mm en 3 horas", items: [] });
    for (const [t, unidad] of [[undefined, "Bajando…"], [null, "Sin datos por ahora"], [{ ...e, estado: "sin-dato", tiempo: null, dice: "No hay." } as const, "Sin datos por ahora"]] as const) for (const x of filasDelMundo(undefined, T, t).filter((y) => ["temperatura", "viento", "lluvia"].includes(y.id))) expect(x).toMatchObject({ cifra: null, unidad, items: [], rayas: [] });
});

test("«ahora» es la hora más cercana; en la lluvia, el tramo que está pasando", () => {
    const h = [0, 180, 360, 540];
    for (const [t, cerca, cae] of [[0, 0, 1], [89, 0, 1], [90, 1, 1], [175, 1, 1], [180, 1, 2], [269, 1, 2], [271, 2, 2], [539, 3, 3], [540, 3, 3], [900, 3, 3], [-50, 0, 0]] as const) expect([deAhora(h, t), deAhora(h, t, "lluvia")], `minuto ${t}`).toEqual([cerca, cae]);
    expect(deAhora([], 5)).toBe(0);
    // A las 11:55 la fila dice la temperatura de las 12:00 y no la de las 9:00.
    const T = CORRIDA / MIN + 355, m = planeta([{ la: -20, lo: -70, hora: 1, t: 16 }, { la: -20, lo: -70, hora: 2, t: 41 }]), e = { estado: "al-dia", fuente: "", respaldo: false, hasta: 0, dice: "", tiempo: resumenDe(m, CIUDADES) } as const;
    expect(filasDelMundo(undefined, T, e).find((f) => f.id === "temperatura")).toMatchObject({ cifra: "41°" });
});

test("lo que se dice de un punto: el viento se nombra por de dónde viene", () => {
    const T = CORRIDA / MIN + 5, m = planeta([{ la: 10, lo: 10, hora: 0, u: 0, v: 30 }, { la: 20, lo: 20, hora: 0, u: -20, v: -20 }, { la: 30, lo: 30, hora: 0, u: 1, v: 0 }, { la: 40, lo: 40, hora: 0, mm: 2.5, t: -0.2 }]), v = campo(m, "viento", 0), en = (la: number, lo: number) => ({ la, lo });
    expect(diceTiempo("viento", v, en(0, 0), null, T)).toBe("Viento del oeste, 20 km/h ahora, según el pronóstico."); expect(diceTiempo("viento", v, en(10, 10), null, T)).toContain("Viento del sur, 30"); expect(diceTiempo("viento", v, en(20, 20), null, T)).toContain("Viento del noreste, 28"); expect(diceTiempo("viento", v, en(30, 30), null, T)).toContain("Casi sin viento");
    expect(diceTiempo("lluvia", campo(m, "lluvia", 0), en(40, 40), T + 60, T)).toMatch(/^2,5 mm de lluvia en las 3 horas hasta hoy a las \d/); expect(diceTiempo("lluvia", campo(m, "lluvia", 0), en(0, 0), null, T)).toContain("Sin lluvia ahora"); expect(diceTiempo("temperatura", campo(m, "temperatura", 0), en(40, 40), null, T), "nunca «−0°»").toMatch(/^0° ahora/);
});

test("el enlace lleva qué se mira, dónde y a qué hora; la capa que da la vuelta no se apaga en el borde", () => {
    for (const v of [{ ver: "temperatura", en: { la: 35.68, lo: 139.77, z: 6 }, paso: 4 }, { ver: "viento", en: null }, { ver: "lluvia", en: { la: 35.6812, lo: 139.7671, z: 15 }, paso: 16 }] as const) expect(leeMundo(escribeMundo(v))).toEqual(v);
    expect(leeMundo("#mundo=sismos&h=4"), "un sismo no tiene pronóstico").toEqual({ ver: "sismos", en: null }); for (const h of ["0", "17", "-1", "x", "1.5"]) expect(leeMundo(`#mundo=viento&h=${h}`)).toEqual({ ver: "viento", en: null });
    expect(orilla(MALLAS.temperatura, 10, 180)).toBe(1); expect(orilla(MALLAS.viento, 10, -180)).toBe(1); expect(orilla({ lat0: -17, lon0: -77, paso: 0.25, nx: 45, ny: 160 }, -30, -77)).toBe(0);
    const c = [-50, -30, -10, 10, 30, 45].map((x) => tono(RAMPA_TEMPERATURA_MUNDO, x).join()); expect(new Set(c).size, "cada tramo, su color").toBe(6);
});
