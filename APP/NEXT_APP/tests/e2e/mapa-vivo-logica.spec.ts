import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { expect, test } from "@playwright/test";
import { ESTACIONES } from "../../src/modules/mapa/datos/estaciones";
import { alDia, leerMedido, VENCE } from "../../src/modules/mapa/servidor/medido";
import { aMinuto } from "../../src/modules/mapa/servidor/hora";
import type { Pedir } from "../../src/modules/mapa/servidor/red";
import { pedirSismos } from "../../src/modules/mapa/servidor/sismos";
import { agrupa } from "../../src/modules/mapa/pagina/datos";

/** Lo que se mide de verdad: el tiempo de los aeropuertos y los sismos del CSN. Recortes de respuestas reales del 29-12-2026. */
const MUESTRAS = join("tests", "e2e", "muestras", "mapa"), metar = readFileSync(join(MUESTRAS, "metar.csv.gz")), emsc = JSON.parse(readFileSync(join(MUESTRAS, "emsc-chile.json"), "utf8")) as { features: { properties: Record<string, unknown> }[] };
const AHORA = Date.UTC(2026, 11, 29, 13, 20), MIN = aMinuto(AHORA), LAS13 = aMinuto(Date.UTC(2026, 11, 29, 13, 0));

test("aeropuertos: solo los de Chile, con el viento en km/h y lo que está cayendo", async () => {
    const l = await leerMedido(metar), de = (k: string) => l.find((x) => x.k === k);
    expect(l.map((x) => x.k).sort()).toEqual(["SCCI", "SCEL", "SCIP", "SCIR", "SCNT", "SCRM", "SCSN"]);
    expect(de("SCEL")).toEqual({ k: "SCEL", t: LAS13, c: 23, v: 9, d: null, r: null, x: "", ve: 10_000 });
    expect(de("SCCI"), "24 nudos desde los 250°").toMatchObject({ v: 44, d: 250 });
    expect(de("SCNT"), "chubascos débiles").toMatchObject({ c: 9, x: "lluvia" });
    expect(de("SCRM"), "cero grados es un dato").toMatchObject({ c: 0 });
});
test("aeropuertos: sin el número no se inventa, y lo de hace rato no es «ahora»", async () => {
    const [cabeza, ...filas] = ["raw_text,station_id,observation_time,latitude,longitude,temp_c,dewpoint_c,wind_dir_degrees,wind_speed_kt,wind_gust_kt,visibility_statute_mi,wx_string", '"METAR SCEL, con coma",SCEL,2026-12-29T13:00:00.000Z,-33.3,-70.7,,14,180,10,22,6+,+SN', '"METAR SCAR",SCAR,2026-12-29T09:00:00.000Z,-18.3,-70.3,20,14,0,0,,6+,', '"METAR SCTE",SCTE,mañana,-41.4,-73,20,14,0,0,,6+,', '"METAR SCVD",SCVD,2026-12-29T13:00:00.000Z,-39.6,-73,99,14,400,300,,6+,FG'];
    const l = await leerMedido(gzipSync([cabeza, ...filas].join("\n")));
    expect(l).toEqual([{ k: "SCEL", t: LAS13, c: null, v: 19, d: 180, r: 41, x: "nieve" }, { k: "SCAR", t: aMinuto(Date.UTC(2026, 11, 29, 9)), c: 20, v: 0, d: null, r: null, x: "" }, { k: "SCVD", t: LAS13, c: null, v: null, d: null, r: null, x: "niebla" }]);
    expect(alDia(l, MIN).map((x) => x.k), "la de cuatro horas atrás no va").toEqual(["SCEL", "SCVD"]); expect(VENCE).toBeLessThanOrEqual(150);
    await expect(leerMedido(gzipSync("<html>mantención</html>"))).rejects.toThrow(/sin columnas/); await expect(leerMedido(gzipSync(cabeza!))).rejects.toThrow(/ninguna/);
});
test("la lista de aeropuertos va de norte a sur, sin repetir, y con los que siempre se nombran bien repartidos", () => {
    expect(ESTACIONES.map((e) => e[2])).toEqual(ESTACIONES.map((e) => e[2]).toSorted((a, b) => b - a)); expect(new Set(ESTACIONES.map((e) => e[0])).size).toBe(ESTACIONES.length); expect(new Set(ESTACIONES.map((e) => e[1])).size).toBe(ESTACIONES.length);
    expect(ESTACIONES.filter((e) => e[4] === 1).length).toBeGreaterThanOrEqual(12);
});

const usgs = (l: { mag: number; ms: number; la: number; lo: number }[]) => ({ features: l.map((x, i) => ({ id: `us${i}`, properties: { type: "earthquake", mag: x.mag, time: x.ms, status: "reviewed" }, geometry: { coordinates: [x.lo, x.la, 40] } })) });
const red = (r: { usgs?: unknown; emsc?: unknown }): Pedir => async (url) => { const x = url.includes("usgs.gov") ? r.usgs : r.emsc; if (x === undefined) throw new Error("caída"); return { estado: 200, cuerpo: new TextEncoder().encode(JSON.stringify(x)) }; };
const PRIMERO = Date.UTC(2026, 11, 29, 12, 42, 26);

test("sismos: manda el CSN, el USGS solo agrega los que faltan y ninguno sale dos veces", async () => {
    const { l: s, emsc: hasta } = await pedirSismos(red({ emsc, usgs: usgs([{ mag: 3.4, ms: PRIMERO + 4000, la: -23.3, lo: -67.3 }, { mag: 4.1, ms: PRIMERO - 9e6, la: -33, lo: -72 }]) }), () => AHORA)();
    expect(s.filter((x) => Math.abs(x.la + 23.23) < 0.2), "el mismo sismo en los dos").toHaveLength(1);
    expect(s[0]).toMatchObject({ m: 3, k: 250, s: "CSN", t: aMinuto(PRIMERO) }); expect(s.find((x) => x.m === 4.1)).toMatchObject({ s: "USGS" });
    expect(s.map((x) => x.t)).toEqual(s.map((x) => x.t).toSorted((a, b) => b - a)); expect(s.some((x) => x.la === -38.33), "Neuquén, a unos 200 km de la frontera").toBe(false); expect(hasta).toBe(MIN);
});
test("sismos: con una de las dos basta, y sin ninguna es una falla y no «ningún sismo»", async () => {
    const uno = usgs([{ mag: 4.1, ms: PRIMERO, la: -33, lo: -72 }]);
    const { l: solo, emsc: sin } = await pedirSismos(red({ usgs: uno }), () => AHORA)(); expect(solo.map((x) => x.s)).toEqual(["USGS"]); expect(sin, "nunca contestó: no se sabe desde cuándo falta").toBeNull(); expect((await pedirSismos(red({ emsc }), () => AHORA)()).l.filter((x) => x.s === "CSN")).toHaveLength(5);
    await expect(pedirSismos(red({}), () => AHORA)()).rejects.toThrow();
    // Una lista vacía del EMSC no borra lo del USGS.
    expect((await pedirSismos(red({ usgs: uno, emsc: { features: [] } }), () => AHORA)()).l).toHaveLength(1);
});
test("sismos: si el EMSC deja de contestar quedan los que ya había entregado, y se sabe hasta cuándo", async () => {
    const nuevo = { mag: 4.6, ms: AHORA + 18e5, la: -33, lo: -72 }, mismo = { mag: 3.4, ms: PRIMERO + 4000, la: -23.3, lo: -67.3 }, U = usgs([nuevo, mismo]), antes = await pedirSismos(red({ emsc, usgs: usgs([mismo]) }), () => AHORA)(), csn = antes.l.filter((x) => x.s !== "USGS"), luego = AHORA + 36e5;
    for (const r of [red({ usgs: U }), red({ usgs: U, emsc: { features: [] } })]) {
        const x = await pedirSismos(r, () => luego)(antes);
        expect(x.l.filter((y) => y.s !== "USGS")).toEqual(csn); expect(x.l[0], "lo nuevo del USGS entra").toMatchObject({ m: 4.6, s: "USGS" }); expect(x.l.filter((y) => Math.abs(y.la + 23.23) < 0.2), "el que ya estaba no sale dos veces").toHaveLength(1); expect(x.emsc).toBe(MIN);
        // Dos caídas seguidas no corren la hora ni duplican nada.
        const z = await pedirSismos(r, () => luego + 6e5)(x); expect(z.l).toEqual(x.l); expect(z.emsc).toBe(MIN);
    }
    // A la semana ya no hablan de esta semana; y cuando el EMSC vuelve, manda lo suyo.
    expect((await pedirSismos(red({ usgs: U }), () => AHORA + 8 * 864e5)(antes)).l).toEqual([]); expect(await pedirSismos(red({ emsc, usgs: usgs([mismo]) }), () => AHORA)({ l: [], emsc: null })).toEqual(antes);
    // Sin el USGS y sin nada nuevo del EMSC no hay lista que entregar: la reserva deja la anterior con su falla.
    await expect(pedirSismos(red({ emsc: { features: [] } }), () => luego)(antes)).rejects.toThrow();
});
test("sismos: un EMSC que contesta con la lista detenida también falta, desde su último sismo", async () => {
    const x = await pedirSismos(red({ emsc, usgs: usgs([]) }), () => AHORA + 7 * 36e5)(); expect(x.emsc).toBe(x.l[0]!.t); expect((await pedirSismos(red({ emsc, usgs: usgs([]) }), () => AHORA + 4 * 36e5)()).emsc, "cuatro horas de calma son normales").toBe(MIN + 240);
});

test("lo que llega casi junto se aplica en un solo cambio y en orden; lo que llega después, aparte; al cerrar no se aplica nada", async () => {
    let a: string[] = [], veces = 0; const { pon, para } = agrupa<string[]>((f) => { a = f(a); veces++; }, 30), pausa = (ms: number) => new Promise((r) => setTimeout(r, ms));
    pon((x) => [...x, "hoy"]); pon((x) => [...x, "luz"]); pon((x) => [...x, "sismos"]); expect(a).toEqual([]);
    await pausa(80); expect(a).toEqual(["hoy", "luz", "sismos"]); expect(veces).toBe(1);
    pon((x) => [...x, "aire"]); await pausa(80); expect(a).toEqual(["hoy", "luz", "sismos", "aire"]); expect(veces).toBe(2);
    pon((x) => [...x, "tarde"]); para(); await pausa(80); expect(a).not.toContain("tarde"); expect(veces).toBe(2);
});
