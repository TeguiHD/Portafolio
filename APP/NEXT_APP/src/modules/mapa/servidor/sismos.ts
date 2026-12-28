import type { Minuto, Sismo } from "../tipos";
import { comunas, cercaDe } from "./datos";
import { aMinuto } from "./hora";
import { numero, objeto, pedirJson, type Pedir } from "./red";

/** Sismos de magnitud 2,5 o más de los últimos 7 días en todo el mundo, según el USGS. */
const URL_USGS = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_week.geojson";
/** Casi todos los que se sienten en Chile parten bajo el mar: se cuentan los que quedan a menos de esto de alguna comuna. */
export const MARGEN_KM = 150;

export function leerSismos(j: unknown, ahora: Minuto): Sismo[] {
    const f = objeto(j).features; if (!Array.isArray(f)) throw new Error("USGS: respuesta sin sismos");
    const salen: Sismo[] = [];
    for (const x of f) {
        const p = objeto(objeto(x).properties), c = objeto(objeto(x).geometry).coordinates, ms = numero(p.time), m = numero(p.mag);
        if (!Array.isArray(c) || ms === null || m === null || p.type !== "earthquake") continue;
        const lo = numero(c[0]), la = numero(c[1]), k = numero(c[2]), t = aMinuto(ms);
        if (la === null || lo === null || Math.abs(la) > 90 || Math.abs(lo) > 180 || t > ahora + 10 || t < ahora - 7 * 1440) continue;
        if (la > -15 || la < -58 || lo < -113 || lo > -64 || !comunas.de(la, lo, MARGEN_KM)) continue;
        salen.push({ t, m: Math.round(m * 10) / 10, k: Math.max(0, Math.round(k ?? 0)), la: Math.round(la * 1000) / 1000, lo: Math.round(lo * 1000) / 1000, ...cercaDe(la, lo, 2) });
    }
    return salen.sort((a, b) => b.t - a.t);
}
export const pedirSismos = (p: Pedir, ahora = Date.now) => async () => leerSismos(await pedirJson(p, URL_USGS, { maxBytes: 4_000_000 }), aMinuto(ahora()));
