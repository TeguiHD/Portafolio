import { km } from "../geo";
import { leerEmsc, leerUsgs, MISMO, parejas, SIN_NUEVOS, URL_USGS, type Crudo } from "../planeta/sismos";
import type { Minuto, Sismo } from "../tipos";
import { comunas, cercaDe } from "./datos";
import { aMinuto } from "./hora";
import { pedirJson, type Pedir } from "./red";

/**
 * Sismos de magnitud 2,5 o más de los últimos 7 días. El EMSC (CC BY 4.0) junta los que publica cada organismo, y por ahí llegan los del Centro
 * Sismológico Nacional a los pocos minutos: unos 250 a la semana. El USGS, que de los de Chile publica unos 25, completa y queda de respaldo.
 */
const DIAS = 7, MINIMA = 2.5, CAJA = { sur: -58, norte: -15, oeste: -113, este: -64 };
export const urlEmsc = (ahoraMs: number) => `https://www.seismicportal.eu/fdsnws/event/1/query?format=json&minmag=${MINIMA}&limit=1500&orderby=time&minlat=${CAJA.sur}&maxlat=${CAJA.norte}&minlon=${CAJA.oeste}&maxlon=${CAJA.este}&start=${new Date(ahoraMs - DIAS * 864e5).toISOString().slice(0, 13)}:00:00`;
/** Casi todos los que se sienten en Chile parten bajo el mar: se cuentan los que quedan a menos de esto de alguna comuna. */
export const MARGEN_KM = 150;

/** Los de Chile, del más nuevo al más antiguo. */
export function deChile(l: readonly Crudo[], ahora: Minuto): Sismo[] {
    return l.flatMap((x) => {
        const t = aMinuto(x.ms), { la, lo } = x;
        if (x.m < MINIMA - 1e-9 || t > ahora + 10 || t < ahora - DIAS * 1440 || la > CAJA.norte || la < CAJA.sur || lo < CAJA.oeste || lo > CAJA.este || !comunas.de(la, lo, MARGEN_KM)) return [];
        return [{ t, m: Math.round(x.m * 10) / 10, k: Math.max(0, Math.round(x.prof ?? 0)), la: Math.round(la * 1000) / 1000, lo: Math.round(lo * 1000) / 1000, s: x.segun, ...cercaDe(la, lo, 2) }];
    }).sort((a, b) => b.t - a.t);
}
export const leerSismos = (j: unknown, ahora: Minuto): Sismo[] => deChile(leerUsgs(j, ahora * 60_000), ahora);
/** `emsc`: hasta cuándo está lo del EMSC. Null si no ha contestado nunca. */
export interface Leidos { l: Sismo[]; emsc: Minuto | null }
export const pedirSismos = (p: Pedir, ahora = Date.now) => async (antes: Leidos | null = null): Promise<Leidos> => {
    const ms = ahora(), t = aMinuto(ms), [e, u] = await Promise.allSettled([pedirJson(p, urlEmsc(ms), { maxBytes: 4_000_000, plazo: 10_000 }).then((j) => leerEmsc(j, ms)), pedirJson(p, URL_USGS, { maxBytes: 4_000_000 }).then((j) => leerUsgs(j, ms))]);
    const ce = e.status === "fulfilled" ? e.value : [], cu = u.status === "fulfilled" ? u.value : [], ya = new Set(parejas(cu, ce).map(([i]) => i));
    // Una semana sin ningún sismo no existe: una lista vacía del EMSC es que no contestó. Queda lo que ya había entregado, y el USGS agrega lo suyo.
    if (!ce.length) {
        if (u.status === "rejected") throw u.reason;
        const suyos = (antes?.l ?? []).filter((x) => x.s !== "USGS" && t - x.t <= DIAS * 1440), nuevos = deChile(cu, t).filter((x) => !suyos.some((y) => Math.abs(x.t - y.t) <= 1 && km(x.la, x.lo, y.la, y.lo) <= MISMO.km));
        return { l: [...suyos, ...nuevos].sort((a, b) => b.t - a.t), emsc: antes?.emsc ?? null };
    }
    // Si los dos lo tienen, vale la del organismo del país: es la que informa la autoridad.
    const l = deChile([...ce, ...cu.filter((_, i) => !ya.has(i))], t), ultimo = aMinuto(ce.reduce((m, x) => Math.max(m, x.ms), 0));
    // También falta si contesta con una lista que dejó de crecer: en una semana de diciembre de 2026, lo más que pasó sin un sismo nuevo fueron 4 horas.
    return { l, emsc: t - ultimo > SIN_NUEVOS ? ultimo : t };
};
