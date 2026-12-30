import { gunzipSync } from "node:zlib";
import { ESTACIONES } from "../datos/estaciones";
import type { Medicion, Minuto } from "../tipos";
import { aMinuto } from "./hora";
import { numero, pedirBytes, type Pedir } from "./red";

/**
 * Lo que mide cada aeropuerto (METAR), una vez por hora o más. El archivo trae los del mundo y se rehace cada minuto; es de dominio público.
 * https://aviationweather.gov/data/api/
 */
const URL_METAR = "https://aviationweather.gov/data/cache/metars.cache.csv.gz";
const KMH = 1.852;
/** Los aeropuertos de Chile. */
export const CONOCIDAS: ReadonlySet<string> = new Set(ESTACIONES.map((e) => e[0]));
/** Pasadas dos horas sin otra lectura, ya no describe lo de ahora. */
export const VENCE = 130;

/** Lo que cae o tapa. En el código, «TS» es tormenta, «SN» nieve, «RA» y «DZ» lluvia, «FG» niebla. */
const cae = (x: string): Medicion["x"] => (/TS/.test(x) ? "tormenta" : /SN|SG|PL/.test(x) ? "nieve" : /RA|DZ|SH/.test(x) ? "lluvia" : /FG/.test(x) ? "niebla" : "");
const entre = (v: number | null, a: number, b: number) => (v !== null && v >= a && v <= b ? v : null);

const PIE = 0.3048, MILLA = 1609.344, LEJOS = 10_000;
/**
 * Hasta dónde se ve y a qué altura está la primera capa que tapa el cielo, del informe crudo. La columna ya calculada no sirve: si el aeropuerto no
 * mide la visibilidad general, pone la de la pista («R17/P2000N», más de 2 km) como si fuera esa, y lo deja con mal tiempo estando despejado.
 */
export function leerVista(informe: string): { ve?: number; te?: number } {
    const [ahora = ""] = informe.split(/\s(?:NOSIG|BECMG|TEMPO|RMK)\b/), tras = ahora.replace(/^.*?\d{6}Z\s+/, ""), sale: { ve?: number; te?: number } = {};
    const metros = /(?:^|\s)(\d{4})(?:NDV)?(?=\s|$)/.exec(tras)?.[1], millas = /(?:^|\s)([MP]?)(?:(\d{1,2})\s)?(\d{1,2})(?:\/(\d{1,2}))?SM(?=\s|$)/.exec(tras);
    if (/(?:^|\s)CAVOK(?=\s|$)/.test(tras)) sale.ve = LEJOS;
    else if (metros) sale.ve = +metros >= 9999 ? LEJOS : +metros;
    else if (/(?:^|\s)\d{1,3}KM(?=\s|$)/.test(tras)) sale.ve = Math.min(LEJOS, +/(?:^|\s)(\d{1,3})KM(?=\s|$)/.exec(tras)![1]! * 1000);
    else if (millas && millas[4] !== "0") sale.ve = Math.min(LEJOS, Math.round(((+(millas[2] ?? 0) + +millas[3]! / +(millas[4] ?? 1)) * MILLA) / 10) * 10);
    const capas = [...tras.matchAll(/(?:^|\s)(?:BKN|OVC|VV)(\d{3})(?!\d)/g)].map((m) => +m[1]! * 100 * PIE);
    if (capas.length) sale.te = Math.round(Math.min(...capas) / 10) * 10;
    return sale;
}

/** `conocidas`: de qué aeropuertos interesa la lectura. El archivo trae los de todo el mundo. */
export async function leerMedido(gz: Uint8Array, conocidas: ReadonlySet<string> = CONOCIDAS): Promise<Medicion[]> {
    const lineas = gunzipSync(gz, { maxOutputLength: 12_000_000 }).toString("utf8").split("\n"), i = lineas.findIndex((l) => l.startsWith("raw_text,"));
    if (i < 0) throw new Error("METAR: respuesta sin columnas");
    // La primera columna es el informe entero, entre comillas y a veces con comas: se saca antes de partir.
    const columnas = lineas[i]!.trim().split(",").slice(1), en = Object.fromEntries(columnas.map((c, k) => [c, k])), salen: Medicion[] = []; let leidas = 0;
    for (const l of lineas.slice(i + 1)) {
        const c = l.replace(/^"[^"]*",/, "").split(","), de = (k: string) => c[en[k] ?? -1] ?? "", k = de("station_id");
        if (!k) continue;
        leidas++;
        const ms = Date.parse(de("observation_time"));
        if (!conocidas.has(k) || !Number.isFinite(ms)) continue;
        const nudos = entre(numero(de("wind_speed_kt")), 0, 150), rafaga = entre(numero(de("wind_gust_kt")), 0, 200), rumbo = entre(numero(de("wind_dir_degrees")), 1, 360);
        salen.push({ k, t: aMinuto(ms), c: entre(numero(de("temp_c")), -60, 55), v: nudos === null ? null : Math.round(nudos * KMH), /* Cero es «variable» o calma; el norte va como 360. */ d: rumbo, r: rafaga === null ? null : Math.round(rafaga * KMH), x: cae(de("wx_string")), ...leerVista(/^"([^"]*)"/.exec(l)?.[1] ?? "") });
    }
    if (!leidas) throw new Error("METAR: ninguna lectura");
    return salen;
}
export const alDia = (l: readonly Medicion[], ahora: Minuto): Medicion[] => l.filter((x) => ahora - x.t <= VENCE && x.t <= ahora + 10);
export const pedirMedido = (p: Pedir, conocidas?: ReadonlySet<string>) => async () => leerMedido(await pedirBytes(p, URL_METAR, { maxBytes: 3_000_000 }), conocidas);
