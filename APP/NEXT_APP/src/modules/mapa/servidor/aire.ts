import type { Contaminante, Estacion, Medida, Minuto } from "../tipos";
import { aMinuto } from "./hora";
import { numero, objeto, pedirJson, texto, type Pedir } from "./red";

const URL_SINCA = "https://sinca.mma.gob.cl/index.php/json/listadomapa2k19/";
/** Código de la fuente → qué es, en qué unidad viene y cuántas horas promedia (tomado de su campo `movil`). */
const CONTAMINANTES: Record<string, { q: Contaminante; u: string; h: number }> = {
    PM25: { q: "mp25", u: "µg/m³", h: 24 }, PM10: { q: "mp10", u: "µg/m³N", h: 24 }, "0001": { q: "so2", u: "µg/m³N", h: 1 },
    "0003": { q: "no2", u: "ppbv", h: 1 }, "0004": { q: "co", u: "ppmv", h: 8 }, "0008": { q: "o3", u: "ppbv", h: 1 },
};
export const ATRASADO = 180, VENCIDO = 1440;

/** Las horas de SINCA van en UTC-4 todo el año, sin horario de verano: lo dice el texto de su propia ficha («hrs. UTC-04»). */
const horaSinca = (x: unknown): Minuto | null => { const f = /^(\d{4})-(\d\d)-(\d\d) (\d\d):(\d\d)/.exec(texto(x)); return f ? aMinuto(Date.UTC(+f[1]!, +f[2]! - 1, +f[3]!, +f[4]! + 4, +f[5]!)) : null; };
const unidad = (x: unknown) => texto(x, 60).replace(/&micro;|μ/g, "µ").replace(/&#8725;|&#8260;|∕|⁄/g, "/").replace(/<sup>3<\/sup>/g, "³").replace(/<[^>]*>/g, "");

/**
 * El valor sale de `tableRow`, no de la serie del gráfico: esa trae la altura de la barra, que es el valor más 10 (dice 13 cuando son 3),
 * y cero cuando no hay dato.
 */
export function leerAire(j: unknown): Estacion[] {
    if (!Array.isArray(j)) throw new Error("SINCA: respuesta sin estaciones");
    const salen: Estacion[] = []; let conocidas = 0;
    for (const x of j) {
        const e = objeto(x), la = numero(e.latitud), lo = numero(e.longitud), k = texto(e.key, 12), n = texto(e.nombre);
        if (la === null || lo === null || !n || !k || la > -17 || la < -90 || lo < -110 || lo > -53 || !Array.isArray(e.realtime)) continue;
        const m: Medida[] = [];
        for (const r of e.realtime) {
            const c = CONTAMINANTES[texto(objeto(r).code, 8)], f = objeto(objeto(r).tableRow); if (!c) continue;
            conocidas++;
            const v = numero(f.value), t = horaSinca(f.datetime);
            // Si cambian la unidad, el número ya no significa lo mismo: mejor sin dato que con uno equivocado.
            if (v === null || v < 0 || t === null || unidad(f.unit) !== c.u) continue;
            m.push({ q: c.q, x: v, u: c.u, h: c.h, t, atrasado: false });
        }
        if (m.length) salen.push({ k, n, la: Math.round(la * 1e4) / 1e4, lo: Math.round(lo * 1e4) / 1e4, c: texto(e.comuna), m });
    }
    if (!conocidas || !salen.length) throw new Error("SINCA: ninguna medición reconocible");
    return salen;
}
/** Al entregar se mira la hora de cada medición: con más de 3 horas va marcada, y con más de 24 no va. */
export function alDia(estaciones: readonly Estacion[], ahora: Minuto): Estacion[] {
    return estaciones.map((e) => ({ ...e, m: e.m.filter((m) => m.t <= ahora + 60 && ahora - m.t <= VENCIDO).map((m) => ({ ...m, atrasado: ahora - m.t > ATRASADO })) })).filter((e) => e.m.length);
}
/**
 * A ratos SINCA entrega solo algunas de sus estaciones (el 30-12-2026, dos). De las que no vienen queda la última medición, con su hora:
 * `alDia` la marca a las 3 horas y la quita a las 24.
 */
export function junta(antes: readonly Estacion[] | null, nuevas: readonly Estacion[]): Estacion[] {
    const salen = new Map((antes ?? []).map((e) => [e.k, e]));
    for (const e of nuevas) {
        const m = new Map((salen.get(e.k)?.m ?? []).map((x) => [x.q, x]));
        for (const x of e.m) if ((m.get(x.q)?.t ?? -Infinity) <= x.t) m.set(x.q, x);
        salen.set(e.k, { ...e, m: [...m.values()] });
    }
    return [...salen.values()];
}
export const pedirAire = (p: Pedir) => async (antes: readonly Estacion[] | null = null) => junta(antes, leerAire(await pedirJson(p, URL_SINCA, { maxBytes: 6_000_000, plazo: 15_000 })));
