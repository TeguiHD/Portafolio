import { aMinuto, deIso, enElMapa, km, lista, numero, objeto, pedirJson, redondea, texto, type Lectura, type Minuto, type Pedir } from "./comun";

/**
 * Sismos de todo el mundo desde dos catálogos independientes: USGS y EMSC. El EMSC junta a los organismos de cada país y trae la firma de quien
 * calculó cada uno (`auth`): por ahí llega, con licencia abierta, la magnitud del Centro Sismológico Nacional de Chile.
 */
export const URL_USGS = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_week.geojson";
/** Un punto bajo lo que se muestra: así se ve también el sismo al que un catálogo le pone 4,5 y el otro 3,6. Con 2,5 la semana pesa el triple. */
const MINIMA_EMSC = 3.5;
export const urlEmsc = (desdeMs: number) => `https://www.seismicportal.eu/fdsnws/event/1/query?format=json&minmag=${MINIMA_EMSC}&limit=2000&orderby=time&start=${new Date(desdeMs).toISOString().slice(0, 19)}`;

export interface Crudo {
    id: string; ms: number; la: number; lo: number; prof: number | null; m: number; tipo: string;
    /** Quién calculó la magnitud: «USGS», «CSN», «INGV»… */
    segun: string; donde: string;
    revisado: boolean;
    /** Solo el USGS: el sismo tiene página en el centro de tsunamis. No es una alerta. */
    tsunami: boolean;
    /** Solo el USGS: estimación automática de daños y víctimas (PAGER). */
    alerta: Alerta | null;
}
export type Alerta = "verde" | "amarilla" | "naranja" | "roja";
const ALERTAS: Record<string, Alerta> = { green: "verde", yellow: "amarilla", orange: "naranja", red: "roja" };
const posible = (m: number | null, prof: number | null): m is number => m !== null && m >= -2 && m <= 10 && (prof === null || (prof >= -10 && prof <= 800));

export function leerUsgs(j: unknown, ahoraMs: number): Crudo[] {
    const f = objeto(j).features; if (!Array.isArray(f)) throw new Error("USGS: respuesta sin sismos");
    const salen: Crudo[] = [];
    for (const x of f) {
        const p = objeto(objeto(x).properties), c = lista(objeto(objeto(x).geometry).coordinates), ms = numero(p.time), m = numero(p.mag), lo = numero(c[0]), la = numero(c[1]), prof = numero(c[2]), id = texto(objeto(x).id, 40);
        // Los hay de cantera y de explosión; y los borrados siguen un rato en la lista.
        if (p.type !== "earthquake" || p.status === "deleted" || ms === null || ms > ahoraMs + 600_000 || !id || !enElMapa(la, lo) || !posible(m, prof)) continue;
        salen.push({ id, ms, la, lo: lo!, prof, m, tipo: texto(p.magType, 8), segun: "USGS", donde: texto(p.place, 120), revisado: p.status === "reviewed", tsunami: p.tsunami === 1, alerta: ALERTAS[texto(p.alert, 10)] ?? null });
    }
    return salen;
}
export function leerEmsc(j: unknown, ahoraMs: number): Crudo[] {
    const f = objeto(j).features; if (!Array.isArray(f)) throw new Error("EMSC: respuesta sin sismos");
    const salen: Crudo[] = [];
    for (const x of f) {
        const p = objeto(objeto(x).properties), ms = deIso(p.time), m = numero(p.mag), la = numero(p.lat), lo = numero(p.lon), prof = numero(p.depth), id = texto(p.unid ?? objeto(x).id, 40);
        // evtype: «ke» sismo conocido, «se» supuesto; lo demás son explosiones, derrumbes o ensayos.
        if (!/^[ks]e$/.test(texto(p.evtype, 4)) || ms === null || ms > ahoraMs + 600_000 || !id || !enElMapa(la, lo) || !posible(m, prof)) continue;
        salen.push({ id: `emsc-${id}`, ms, la, lo: lo!, prof, m, tipo: texto(p.magtype, 8), segun: texto(p.auth, 12) || "EMSC", donde: texto(p.flynn_region, 120), revisado: false, tsunami: false, alerta: null });
    }
    return salen;
}

/**
 * Quién firma cada magnitud en el EMSC y cómo se le dice. Las siglas se comprobaron una por una con 30 días de datos (del 28-11 al 28-12-2026): todos
 * los sismos que firman caen dentro de su caja. Las que no están aquí se muestran con su sigla, tal como viene.
 */
type Caja = readonly [sur: number, oeste: number, norte: number, este: number];
const ORGANISMOS: Record<string, { nombre: string; caja: Caja }> = {
    CSN: { nombre: "CSN, Chile", caja: [-60, -110.5, -17, -66] }, LIM: { nombre: "IGP, Perú", caja: [-21, -85, 1, -68] }, QUI: { nombre: "Instituto Geofísico, Ecuador", caja: [-6, -93, 3, -75] },
    UNM: { nombre: "SSN, México", caja: [12, -119, 33, -86] }, INET: { nombre: "INETER, Nicaragua", caja: [9, -94, 16.5, -82] }, GNS: { nombre: "GeoNet, Nueva Zelandia", caja: [-53, 160, -30, 180] },
    JMA: { nombre: "JMA, Japón", caja: [20, 122, 47, 155] }, BMKG: { nombre: "BMKG, Indonesia", caja: [-13, 94, 8, 142] }, PIVS: { nombre: "PHIVOLCS, Filipinas", caja: [3, 115, 23, 129] }, INGV: { nombre: "INGV, Italia", caja: [35, 6, 48, 19] },
};
/** Redes de Estados Unidos que ya van dentro del catálogo del USGS: su magnitud no es una segunda opinión. */
const DEL_USGS = new Set(["USGS", "NEIC", "AK", "AV", "PR", "SCSN", "CI", "NC", "NN", "HV", "TX", "MB", "UU", "UW", "SEA"]);
const propio = (c: Crudo) => { const o = Object.hasOwn(ORGANISMOS, c.segun) ? ORGANISMOS[c.segun] : undefined; return !!o && c.la >= o.caja[0] && c.lo >= o.caja[1] && c.la <= o.caja[2] && c.lo <= o.caja[3]; };
const nombreDe = (s: string) => s === "NEIC" ? "USGS" : Object.hasOwn(ORGANISMOS, s) ? ORGANISMOS[s]!.nombre : s === "USGS" || s === "EMSC" ? s : `EMSC (${s})`;

export interface Sismo {
    id: string; t: Minuto; la: number; lo: number; /** Profundidad en km; null si no la dan. */ prof: number | null;
    m: number; tipo: string; segun: string;
    /** Las otras magnitudes publicadas del mismo sismo, solo si alguna se aparta en 0,3 o más: entonces se muestran juntas y nadie decide cuál es la buena. */
    otras: { m: number; tipo: string; segun: string }[];
    donde: string; revisado: boolean; tsunami: boolean; alerta: Alerta | null;
    fuentes: ("usgs" | "emsc")[];
}
export const MISMO = { segundos: 30, km: 100 }, DIFIEREN = .3;

/**
 * Une los dos catálogos. Es el mismo sismo si las horas difieren en 30 segundos o menos y los epicentros en 100 km o menos; si hay varias
 * parejas posibles gana la más cercana en hora y lugar, y cada sismo se usa una vez. La magnitud no entra en la decisión: justo es lo que discuten.
 */
export function parejas(a: readonly Crudo[], b: readonly Crudo[], tope = MISMO): [number, number][] {
    const orden = b.map((_, i) => i).sort((x, y) => b[x]!.ms - b[y]!.ms), horas = orden.map((i) => b[i]!.ms), posibles: { i: number; j: number; c: number }[] = [];
    a.forEach((x, i) => {
        let k = primera(horas, x.ms - tope.segundos * 1000);
        for (; k < orden.length && horas[k]! <= x.ms + tope.segundos * 1000; k++) {
            const y = b[orden[k]!]!, d = km(x.la, x.lo, y.la, y.lo); if (d > tope.km) continue;
            posibles.push({ i, j: orden[k]!, c: ((x.ms - y.ms) / 1000 / tope.segundos) ** 2 + (d / tope.km) ** 2 });
        }
    });
    posibles.sort((p, q) => p.c - q.c);
    const ua = new Set<number>(), ub = new Set<number>(), salen: [number, number][] = [];
    for (const { i, j } of posibles) if (!ua.has(i) && !ub.has(j)) { ua.add(i); ub.add(j); salen.push([i, j]); }
    return salen;
}
function primera(l: readonly number[], x: number): number { let a = 0, b = l.length; while (a < b) { const m = (a + b) >> 1; if (l[m]! < x) a = m + 1; else b = m; } return a; }

export function unirSismos(usgs: readonly Crudo[], emsc: readonly Crudo[]): Sismo[] {
    const par = parejas(usgs, emsc), conU = new Map(par), conE = new Set(par.map(([, j]) => j));
    const arma = (u: Crudo | null, e: Crudo | null): Sismo => {
        // Manda el organismo del país; si no hay, el USGS; si el USGS no lo tiene, quien firme en el EMSC. Nunca un promedio.
        const base = e && propio(e) ? e : (u ?? e)!, dos = [u, e].filter((x): x is Crudo => !!x && x !== base && !(DEL_USGS.has(x.segun) && DEL_USGS.has(base.segun))), difiere = dos.some((x) => Math.abs(x.m - base.m) >= DIFIEREN - 1e-9);
        return {
            id: u?.id ?? e!.id, t: aMinuto(base.ms), la: redondea(base.la, 3), lo: redondea(base.lo, 3), prof: base.prof === null ? null : Math.max(0, Math.round(base.prof)), m: redondea(base.m, 1), tipo: base.tipo, segun: nombreDe(base.segun),
            otras: difiere ? dos.map((x) => ({ m: redondea(x.m, 1), tipo: x.tipo, segun: nombreDe(x.segun) })) : [], donde: u?.donde || e?.donde || "", revisado: !!u?.revisado, tsunami: !!u?.tsunami, alerta: u?.alerta ?? null,
            fuentes: [...(u ? ["usgs" as const] : []), ...(e ? ["emsc" as const] : [])],
        };
    };
    return [...usgs.map((u, i) => arma(u, conU.has(i) ? emsc[conU.get(i)!]! : null)), ...emsc.flatMap((e, j) => conE.has(j) ? [] : [arma(null, e)])].sort((a, b) => b.t - a.t || b.m - a.m);
}

/** Minutos sin ningún sismo nuevo en el mundo desde los que se da por parada la fuente. */
export const SIN_NUEVOS = 360;
/** Pide los dos a la vez. Con uno basta: el que falte queda en `faltan` para decirlo. Con ninguno, es una falla. */
export interface SismosMundo { sismos: Sismo[]; faltan: ("usgs" | "emsc")[] }
export const pedirSismos = (p: Pedir, ahora = Date.now) => async (): Promise<Lectura<SismosMundo>> => {
    const t = ahora(), [u, e] = await Promise.allSettled([pedirJson(p, URL_USGS, { maxBytes: 4_000_000 }).then((j) => leerUsgs(j, t)), pedirJson(p, urlEmsc(t - 7 * 86_400_000), { maxBytes: 6_000_000, plazo: 15_000 }).then((j) => leerEmsc(j, t))]);
    if (u.status === "rejected" && e.status === "rejected") throw u.reason;
    const cu = u.status === "fulfilled" ? u.value : [], ce = e.status === "fulfilled" ? e.value : [], sismos = unirSismos(cu, ce);
    // Una lista que contesta pero dejó de crecer también falta: en una semana, el USGS solo nunca pasó más de 195 minutos sin un sismo nuevo, y tarda hasta 100 en publicarlo.
    const parado = (l: Crudo[]) => t - l.reduce((m, x) => Math.max(m, x.ms), 0) > SIN_NUEVOS * 60_000;
    // Lo que manda es la hora del sismo más nuevo de cualquiera de los dos: en el mundo hay uno de 2,5 o más cada pocos minutos.
    return { fuente: u.status === "fulfilled" ? (e.status === "fulfilled" ? "usgs+emsc" : "usgs") : "emsc", hasta: sismos[0]?.t ?? null, datos: { sismos, faltan: [...(parado(cu) ? ["usgs" as const] : []), ...(parado(ce) ? ["emsc" as const] : [])] } };
};
/** Una semana sin ningún sismo de 2,5 en el mundo no existe: es una respuesta vacía. */
export const sismosImposibles = (d: SismosMundo) => d.sismos.length < 50 ? `solo ${d.sismos.length} sismos en una semana` : null;
