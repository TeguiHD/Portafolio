/** La ficha de lo que se toca en el mapa de Chile: qué es, dónde, de cuándo es el dato, quién lo informa y dónde se comprueba. */
import type { Minuto } from "../tipos";
import type { Datos, Indicador } from "./filas";
import { cuandoSera, desde, donde, grados, num, uno } from "./filas";
import { ORIGENES } from "./fuentes";
import type { Glifo } from "./glifos";
import type { Marca } from "./marcas";
import { mp25 } from "./pinturas";
import { enFirms, type FilaMundo, type Item } from "./planeta/filas";
import type { Relave } from "./terreno";
import { diceGente } from "../mallas";

export interface DatosFicha {
    id: string; glifo: Glifo; nivel?: string; titulo: string; donde: string;
    /** De cuándo es el dato. Null: la fuente no lo dice. */
    t: Minuto | null;
    /** Cuándo, si no es una sola hora. */
    cuando?: string;
    nota: string; quien: string; enlace: string | null;
    /** Cuándo se lo leímos a la fuente. */
    leido: Minuto | null;
    la: number; lo: number;
}
const METAR = "https://aviationweather.gov/data/metar/";
const vive = (g: number | null | undefined, km: number) => (typeof g !== "number" ? "" : g < 1 ? `Nadie vive a menos de ${km}\u00a0km` : `${diceGente(g).replace(/^./, (c) => c.toUpperCase())} a menos de ${km}\u00a0km`);
const une = (...l: string[]) => l.filter(Boolean).join(". ");

/** Null si ya no está en los datos. */
export function fichaDeChile(x: Marca, d: Datos, ahora: Minuto, norma: number, /** La hora del pronóstico que se mira. */ hora?: Minuto): DatosFicha | null {
    const de = x.de as Indicador, base = { id: x.id, glifo: de as Glifo, la: x.la, lo: x.lo, quien: ORIGENES[de].n, enlace: ORIGENES[de].url as string | null, t: x.t };
    if (x.id.startsWith("p")) return { ...base, titulo: `${x.v} en ${x.n}`, donde: "", cuando: hora === undefined ? "ahora, según el pronóstico" : `${cuandoSera(hora, ahora)}, según el pronóstico`, nota: de === "lluvia" ? "Lo que cae en 3 horas" : "", leido: null };
    if (de === "fuego") {
        const l = d.hoy?.lugares.find((y) => y.la === x.la && y.lo === x.lo);
        return l ? { ...base, titulo: x.dice, donde: donde(l.n, l.d), t: l.u, nota: une(l.f > 1 ? "La hora es la del más nuevo" : "", l.s.length ? `Lo ${l.s.length > 1 ? "vieron" : "vio"} ${new Intl.ListFormat("es").format(l.s)}` : "", vive(l.g, 5)), enlace: enFirms(l), leido: d.hoy!.fuentes.focos.revisado } : null;
    }
    if (de === "sismos") {
        const s = d.sismos?.sismos.find((y) => y.t === x.t && y.la === x.la);
        return s ? { ...base, titulo: `Sismo de ${uno(s.m)}`, donde: donde(s.n, s.d), nota: une(`A ${num(s.k)} km de profundidad`, vive(s.g, 50)), quien: !s.s || s.s.startsWith("CSN") ? "Centro Sismológico Nacional" : s.s, enlace: s.s === "USGS" ? "https://earthquake.usgs.gov/earthquakes/map/" : ORIGENES.sismos.url, leido: d.sismos!.fuente.revisado } : null;
    }
    if (de === "rios") {
        const r = d.rios?.alertas.find((y) => `r${y.k}` === x.id);
        return r ? { ...base, nivel: x.tono, titulo: `${r.n} en ${x.v}`, donde: r.en ? (/^antes/.test(r.en) ? r.en : `en ${r.en}`) : "", nota: "La alerta es de la Dirección General de Aguas, según el nivel de esa estación", leido: d.rios!.fuente.revisado } : null;
    }
    if (de === "aire") {
        const e = d.aire?.estaciones.find((y) => y.la === x.la && y.lo === x.lo), m = e && mp25(e);
        return e && m ? { ...base, titulo: `${num(Math.round(m.x))} µg/m³ de polvo fino`, donde: `estación ${e.n}${e.c && e.c !== e.n ? `, en ${e.c}` : ""}`, nota: `Promedio de 24 horas, ${m.x > norma ? "sobre" : "bajo"} la norma de ${num(norma)}`, leido: d.aire!.fuente.revisado } : null;
    }
    if (de === "aeropuertos") {
        const e = d.medido?.estaciones.find((y) => `e${y.k}` === x.id);
        return e ? { ...base, titulo: x.dice.replace(/^./, (c) => c.toUpperCase()), donde: `aeropuerto de ${x.n}`, nota: une(e.x ? { lluvia: "Con lluvia", nieve: "Con nieve", tormenta: "Con tormenta", niebla: "Con niebla" }[e.x] : "", "Si tu vuelo sale lo dice la aerolínea"), quien: "Aeropuerto, por la NOAA", enlace: `${METAR}?ids=${e.k}`, leido: d.medido!.fuente.revisado } : null;
    }
    if (de === "luz") return { ...base, titulo: x.dice, donde: x.n, nota: "", leido: d.luz?.fuente.revisado ?? null };
    const m = d.medido?.estaciones.find((y) => `m${y.k}` === x.id);
    if (!m) return null;
    return { ...base, titulo: `${de === "lluvia" ? x.v.replace(/^./, (c) => c.toUpperCase()) : x.v} en ${x.n}`, donde: `aeropuerto de ${x.n}`, nota: une(de !== "temperatura" && m.c !== null ? `Con ${grados(m.c)}` : "", de !== "viento" || m.d === null || !m.v ? "" : `Viene ${desde(m.d + 180)}`, de === "viento" && m.r ? `Ráfagas de ${num(m.r)} km/h` : ""), quien: "Aeropuerto, por la NOAA", enlace: `${METAR}?ids=${m.k}`, leido: d.medido!.fuente.revisado };
}
export const fichaDeItem = (x: Item, f: Pick<FilaMundo, "id">, hecho: Minuto | null): DatosFicha => ({ id: x.id, glifo: f.id as Glifo, nivel: f.id === "graves" ? x.tono : undefined, titulo: x.titulo, donde: x.donde, t: x.t, cuando: x.cuando, nota: x.nota, quien: x.quien, enlace: x.enlace, leido: x.hueca ? null : hecho, la: x.la, lo: x.lo });
export const fichaDeRelave = (r: Relave): DatosFicha => ({
    id: `relave${r.la},${r.lo}`, glifo: "relaves", titulo: r.n, donde: `${r.comuna}${r.faena ? `, faena ${r.faena}` : ""}`, t: null, cuando: "catastro de 2026",
    nota: une(r.estado, r.vol ? `${r.vol >= 1e6 ? `${num(Math.round(r.vol / 1e5) / 10)} millones de` : num(r.vol)} m³ autorizados` : "", "Estar en el catastro no dice si es seguro"), quien: "SERNAGEOMIN", enlace: "https://geoportal.cl/geoportal/catalog/44150/catastro-de-depositos-de-relaves", leido: null, la: r.la, lo: r.lo,
});
