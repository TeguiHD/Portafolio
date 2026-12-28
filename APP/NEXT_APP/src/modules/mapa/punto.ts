import type { Aire, Estacion, Fuente, Hoy, Lugar, Luz, Minuto, Rio, Rios, SerieTiempo, Sismo, Sismos } from "./tipos";
import { km, masCercano, rumbo, type Comuna, type Comunas } from "./geo";

export type ClaveFuente = "firms" | "gfs" | "sinca" | "sec" | "dga" | "usgs" | "bcn";
/** Hasta dónde vale decir «cerca». Una estación de aire a más de 40 km ya mide otra cuenca. */
export const MAX_AIRE_KM = 40, MAX_FUEGO_KM = 300, MAX_RIO_KM = 300, CERCA_SISMO_KM = 300, MARGEN_COSTA_KM = 2;

/**
 * Límites de 24 horas vigentes en Chile. Son comparables con el dato de SINCA porque ese ya es un promedio móvil de 24 horas; la norma,
 * eso sí, se da por superada con el percentil 98 de un año, no con un día.
 */
export const NORMA_24H = {
    mp25: { limite: 50, unidad: "µg/m³", ver: "https://normasaire.mma.gob.cl/nambientales/normas-de-calidad-del-aire/norma-primaria-de-calidad-del-aire-para-material-particulado-fino-mp25/" },
    mp10: { limite: 130, unidad: "µg/m³N", ver: "https://normasaire.mma.gob.cl/nambientales/normas-de-calidad-del-aire/norma-primaria-de-calidad-del-aire-para-material-particulado-respirable-mp10/" },
} as const;

/** `falla`: la fuente no contestó la última vez, lo que va aquí es lo anterior. */
type Hay<T> = T & { hay: true; fuente: ClaveFuente; t: Minuto; falla: boolean };
/** `sin-fuente`: no se sabe. `ninguno`: la fuente contestó y no hay. `lejos`: hay, pero no cerca. `fuera`: la fuente no cubre el punto. */
type NoHay = { hay: false; fuente: ClaveFuente; motivo: "sin-fuente" | "ninguno" | "lejos" | "fuera" };
export type Parte<T> = Hay<T> | NoHay;

export interface HoraTiempo { t: Minuto; viento: number; rumbo: number; rafaga: number; temperatura: number; humedad: number; lluvia: number }
export interface Ficha {
    la: number; lo: number;
    comuna: Comuna | null;
    /** Kilómetros y rumbo desde el punto hasta el foco más cercano, no hasta el centro del grupo. */
    fuego: Parte<{ km: number; hacia: number; lugar: Lugar }>;
    aire: Parte<{ km: number; estacion: Estacion }>;
    /** De la hora más cercana a ahora en adelante. `lluvia24`: milímetros en las próximas 24 horas. `t` es la hora de la corrida. */
    tiempo: Parte<{ horas: HoraTiempo[]; lluvia24: number }>;
    /** Con `clientes` en 0, lo correcto es «la SEC no informa cortes en la comuna»: la fuente solo lista las que tienen. */
    luz: Parte<{ clientes: number }>;
    rio: Parte<{ km: number; rio: Rio }>;
    /** El más reciente a menos de 300 km; si no hubo en 7 días, el último del país con `cerca` en falso. */
    sismo: Parte<{ km: number; cerca: boolean; sismo: Sismo }>;
}
export interface DatosPunto {
    ahora: Minuto;
    comunas: Comunas | null; hoy: Hoy | null; aire: Aire | null; luz: Luz | null; rios: Rios | null; sismos: Sismos | null;
    /** El pronóstico del nodo más cercano; null si no se ha pedido. */
    tiempo: SerieTiempo | "fuera" | null;
}

const no = (fuente: ClaveFuente, motivo: NoHay["motivo"]): NoHay => ({ hay: false, fuente, motivo });
/** Una lista vacía solo significa «no hay» si la fuente contestó. */
const vacio = (clave: ClaveFuente, f: Fuente): NoHay => no(clave, f.revisado === null || f.falla ? "sin-fuente" : "ninguno");
const r1 = (x: number) => Math.round(x * 10) / 10;

/** Todo lo que se sabe de un punto, cada cosa con su hora y su fuente. No pide nada: trabaja con lo que ya está en el teléfono. */
export function fichaDe(la: number, lo: number, d: DatosPunto): Ficha {
    const comuna = d.comunas?.de(la, lo, MARGEN_COSTA_KM) ?? null;
    return { la, lo, comuna, fuego: fuego(la, lo, d.hoy), aire: aire(la, lo, d.aire), tiempo: tiempo(d.tiempo, d.ahora), luz: luz(comuna, d), rio: rio(la, lo, d.rios), sismo: sismo(la, lo, d.sismos) };
}

function fuego(la: number, lo: number, h: Hoy | null): Ficha["fuego"] {
    if (!h) return no("firms", "sin-fuente");
    const f = h.fuentes.focos; let m = Infinity, x: { lugar: Lugar; p: Lugar["p"][number] } | null = null;
    for (const lugar of h.lugares) for (const p of lugar.p) { const k = km(la, lo, p[0], p[1]); if (k < m) { m = k; x = { lugar, p }; } }
    if (!x) return vacio("firms", f);
    if (m > MAX_FUEGO_KM) return no("firms", "lejos");
    return { hay: true, fuente: "firms", t: x.p[2], falla: f.falla, km: r1(m), hacia: Math.round(rumbo((x.p[1] - lo) * Math.cos(la * Math.PI / 180), x.p[0] - la)) % 360, lugar: x.lugar };
}
function aire(la: number, lo: number, a: Aire | null): Ficha["aire"] {
    if (!a) return no("sinca", "sin-fuente"); if (!a.estaciones.length) return vacio("sinca", a.fuente);
    // Primero una que mida partículas, que es lo que se entiende por «cómo está el aire»; si no, la que haya.
    const x = [a.estaciones.filter((e) => e.m.some((m) => m.q === "mp25" || m.q === "mp10")), a.estaciones].map((l) => masCercano(la, lo, l)).find((y) => y && y.km <= MAX_AIRE_KM);
    return x ? { hay: true, fuente: "sinca", t: Math.max(...x.x.m.map((m) => m.t)), falla: a.fuente.falla, km: r1(x.km), estacion: x.x } : no("sinca", "lejos");
}
function tiempo(s: DatosPunto["tiempo"], ahora: Minuto): Ficha["tiempo"] {
    if (!s) return no("gfs", "sin-fuente"); if (s === "fuera") return no("gfs", "fuera");
    const horas = s.horas.map((t, i): HoraTiempo => ({ t, viento: s.viento[i]!, rumbo: s.rumbo[i]!, rafaga: s.rafaga[i]!, temperatura: s.temperatura[i]!, humedad: s.humedad[i]!, lluvia: s.lluvia[i]! })).filter((h) => h.t >= ahora - 90);
    if (!horas.length) return no("gfs", "sin-fuente");
    return { hay: true, fuente: "gfs", t: s.corrida, falla: false, horas, lluvia24: r1(horas.filter((h) => h.t > ahora && h.t <= ahora + 1440).reduce((a, h) => a + h.lluvia, 0)) };
}
function luz(comuna: Comuna | null, { luz: l, comunas }: DatosPunto): Ficha["luz"] {
    if (!l || !comunas || l.fuente.visto === null) return no("sec", "sin-fuente"); if (!comuna) return no("sec", "fuera");
    const c = l.comunas.find(([k]) => k === comuna.c)?.[1];
    // Si algún nombre de la SEC no se pudo ubicar, podría ser justo esta comuna: no se afirma que no hay cortes.
    if (c === undefined && (l.sinUbicar.nombres > 0 || !l.total && l.fuente.falla)) return no("sec", "sin-fuente");
    return { hay: true, fuente: "sec", t: l.fuente.visto, falla: l.fuente.falla, clientes: c ?? 0 };
}
function rio(la: number, lo: number, r: Rios | null): Ficha["rio"] {
    if (!r) return no("dga", "sin-fuente"); const x = masCercano(la, lo, r.alertas); if (!x) return vacio("dga", r.fuente);
    return x.km > MAX_RIO_KM ? no("dga", "lejos") : { hay: true, fuente: "dga", t: x.x.t, falla: r.fuente.falla, km: r1(x.km), rio: x.x };
}
function sismo(la: number, lo: number, s: Sismos | null): Ficha["sismo"] {
    if (!s) return no("usgs", "sin-fuente"); if (!s.sismos.length) return vacio("usgs", s.fuente);
    const orden = [...s.sismos].sort((a, b) => b.t - a.t), cerca = orden.find((x) => km(la, lo, x.la, x.lo) <= CERCA_SISMO_KM), x = cerca ?? orden[0]!;
    return { hay: true, fuente: "usgs", t: x.t, falla: s.fuente.falla, km: Math.round(km(la, lo, x.la, x.lo)), cerca: !!cerca, sismo: x };
}
