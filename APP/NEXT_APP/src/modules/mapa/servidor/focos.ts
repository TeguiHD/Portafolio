import type { Fuente, Hoy, Lugar, Minuto } from "../tipos";
import { km } from "../geo";
import { esFija, esReflejo } from "../calor";
import { comunas, cercaDe } from "./datos";
import { aMinuto } from "./hora";
import { pedirTexto, type Pedir } from "./red";
import type { Lectura } from "./reserva";

export interface Foco { la: number; lo: number; t: Minuto; frp: number; fija: boolean }
/** Lo que sirve de un archivo: los focos en Chile y la hora de la detección más nueva de toda Sudamérica, que dice qué tan al día viene. */
export interface PasadaSatelite { visto: Minuto | null; focos: Foco[] }

const RAIZ = "https://firms.modaps.eosdis.nasa.gov/data/active_fire/";
export const SATELITES = [
    { n: "NOAA-20", url: `${RAIZ}noaa-20-viirs-c2/csv/J1_VIIRS_C2_South_America_48h.csv` },
    { n: "NOAA-21", url: `${RAIZ}noaa-21-viirs-c2/csv/J2_VIIRS_C2_South_America_48h.csv` },
    { n: "MODIS", url: `${RAIZ}modis-c6.1/csv/MODIS_C6_1_South_America_48h.csv` },
] as const;
const COLUMNAS = ["latitude", "longitude", "acq_date", "acq_time", "frp", "confidence", "daynight"] as const;
/** VIIRS la escribe con palabras y MODIS de 0 a 100. La NASA dice que la baja, de día, suele ser el reflejo del sol: no se muestra como fuego. */
const dudosa = (c: string) => /^l/i.test(c) || (c !== "" && Number(c) < 30);
export const DIA = 1440, SEPARACION_KM = 2.5;

/**
 * Un archivo «48h» de FIRMS. El nombre engaña: parte a la medianoche UTC de antes de ayer y trae hasta 72 horas, así que el corte se hace
 * con la hora de cada foco al entregar (armarHoy), no aquí.
 */
export function leerFirms(csv: string, ahora: Minuto): PasadaSatelite {
    const filas = csv.split(/\r?\n/), cabeza = (filas[0] ?? "").replace(/^\uFEFF/, "").split(",").map((c) => c.trim()), donde = COLUMNAS.map((c) => cabeza.indexOf(c));
    const faltan = COLUMNAS.filter((_, i) => donde[i]! < 0);
    if (faltan.length) throw new Error(`FIRMS: faltan columnas (${faltan.join(", ")})`);
    let visto: Minuto | null = null; const focos: Foco[] = [];
    for (let i = 1; i < filas.length; i++) {
        if (!filas[i]) continue;
        const c = filas[i]!.split(","), [la, lo, frp] = [donde[0]!, donde[1]!, donde[4]!].map((k) => (c[k]?.trim() ? Number(c[k]) : NaN)) as [number, number, number];
        const f = /^(\d{4})-(\d\d)-(\d\d)$/.exec(c[donde[2]!]?.trim() ?? ""), h = /^\d{1,4}$/.exec(c[donde[3]!]?.trim() ?? "")?.[0].padStart(4, "0");
        if (!f || !h || !(Math.abs(la) <= 90) || !(Math.abs(lo) <= 180)) continue;
        const t = aMinuto(Date.UTC(+f[1]!, +f[2]! - 1, +f[3]!, +h.slice(0, 2), +h.slice(2)));
        if (t > ahora + 10) continue; // una hora futura es un error de la fuente
        if (visto === null || t > visto) visto = t;
        if (la > -17 || la < -57 || lo < -110 || lo > -66 || dudosa(c[donde[5]!]?.trim() ?? "") || !comunas.de(la, lo, 1)) continue;
        focos.push({ la, lo, t, frp: Number.isFinite(frp) ? Math.max(0, frp) : 0, fija: esFija(la, lo) || (c[donde[6]!]?.trim() === "D" && esReflejo(la, lo)) });
    }
    return { visto, focos };
}
export const pedirSatelite = (p: Pedir, url: string, ahora = Date.now) => async () => leerFirms(await pedirTexto(p, url, { maxBytes: 12_000_000, plazo: 15_000 }), aMinuto(ahora()));

/** Junta los focos que se tocan a menos de 2,5 km, uno con otro: un incendio largo queda como un solo lugar. */
export function agrupar<T extends { la: number; lo: number }>(focos: readonly T[]): T[][] {
    const grupos: T[][] = [], quedan = new Map<string, T[]>(), paso = .03, clave = (a: number, b: number) => `${a},${b}`;
    const celda = (f: T) => [Math.floor(f.la / paso), Math.floor(f.lo / paso)] as const, visto = new Set<T>();
    for (const f of focos) { const k = clave(...celda(f)), l = quedan.get(k); if (l) l.push(f); else quedan.set(k, [f]); }
    for (const f of focos) {
        if (visto.has(f)) continue;
        const g = [f]; visto.add(f);
        for (let i = 0; i < g.length; i++) {
            const a = g[i]!, [y, x] = celda(a), ancho = Math.ceil(SEPARACION_KM / (111 * Math.cos(a.la * Math.PI / 180)) / paso);
            for (let dy = -1; dy <= 1; dy++) for (let dx = -ancho; dx <= ancho; dx++) for (const b of quedan.get(clave(y + dy, x + dx)) ?? []) if (!visto.has(b) && km(a.la, a.lo, b.la, b.lo) < SEPARACION_KM) { visto.add(b); g.push(b); }
        }
        grupos.push(g);
    }
    return grupos;
}

export type VientoEn = (la: number, lo: number, t: Minuto) => [number, number, number] | null;
const r3 = (x: number) => Math.round(x * 1000) / 1000;

export function armarHoy(lecturas: readonly Lectura<PasadaSatelite>[], viento: { fuente: Fuente; en: VientoEn }, ahora: Minuto): Hoy {
    const vivos: (Foco & { s: string })[] = []; let fijas = 0, visto: Minuto | null = null, revisado: Minuto | null = null;
    lecturas.forEach((l, i) => {
        if (!l.dato) return;
        const r = l.revisado === null ? null : aMinuto(l.revisado); if (r !== null) revisado = revisado === null ? r : Math.min(revisado, r);
        if (l.dato.visto !== null) visto = Math.max(visto ?? 0, l.dato.visto);
        for (const f of l.dato.focos) { if (f.t < ahora - DIA) continue; if (f.fija) fijas++; else vivos.push({ ...f, s: SATELITES[i]!.n }); }
    });
    const lugares = agrupar(vivos).map((g): Lugar => {
        const la = g.reduce((s, f) => s + f.la, 0) / g.length, lo = g.reduce((s, f) => s + f.lo, 0) / g.length;
        g.sort((a, b) => b.t - a.t);
        return { ...cercaDe(la, lo), la: r3(la), lo: r3(lo), f: g.length, frp: Math.round(Math.max(...g.map((f) => f.frp))), u: g[0]!.t, s: SATELITES.map((s) => s.n).filter((n) => g.some((f) => f.s === n)), w: viento.en(la, lo, ahora), p: g.map((f) => [r3(f.la), r3(f.lo), f.t]) };
    }).sort((a, b) => b.f - a.f || b.u - a.u);
    // Lo mismo contra lo mismo: ayer se cuenta solo hasta la hora que ya se vio hoy.
    const ayer = lecturas.every((l) => l.dato?.visto) ? lecturas.reduce((s, l) => s + l.dato!.focos.filter((f) => !f.fija && f.t >= ahora - 2 * DIA && f.t < ahora - DIA && f.t <= l.dato!.visto! - DIA).length, 0) : null;
    return { hecho: ahora, ayer, fuentes: { focos: { visto, revisado, falla: lecturas.some((l) => l.falla) }, viento: viento.fuente }, fijas, lugares };
}
