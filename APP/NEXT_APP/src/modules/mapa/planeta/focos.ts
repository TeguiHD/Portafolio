import { aMinuto, enElMapa, numero, pedirTexto, type Minuto, type Pedir } from "./comun";
import { porTramos, type Hdf5 } from "./hdf5";

/**
 * Focos de calor de todo el mundo, de satélites que pasan: NOAA-20 y NOAA-21 (375 m) y Aqua (1 km). Ven todo el planeta, pero cada lugar un par de
 * veces al día. De Terra no llegó ningún foco entre el 21 y el 28-12-2026: se deja leído por si vuelve. Cada foco lleva siempre su satélite y su hora.
 */
export { SATELITES } from "./cuadros";
export const N20 = 0, N21 = 1, TERRA = 2, AQUA = 3;
/** Qué hay en ese punto, según la lista de la NOAA de fuentes de calor que no son incendios (documento EFIRE 1.3, sección 4.11). Solo la traen sus archivos. */
export const FIJAS = ["", "quema de gas o petróleo", "volcán", "panel solar", "ciudad", "fuente fija sin clasificar"] as const;
export type Confianza = 0 | 1 | 2 | 3; // sin clase, baja, media, alta

/** Detecciones en columnas: cien mil caben en 2 MB. Latitud y longitud en cienmilésimas de grado, que es como las escribe la NASA, y potencia en centésimas de MW: así no hay un redondeo de más que mueva un foco de celda. */
export class Focos {
    n = 0; la = new Int32Array(1024); lo = new Int32Array(1024); t = new Int32Array(1024); frp = new Uint32Array(1024); sat = new Uint8Array(1024); fija = new Uint8Array(1024); conf = new Uint8Array(1024);
    pon(la: number, lo: number, t: Minuto, frp: number, sat: number, conf: Confianza, fija = 0) {
        if (this.n === this.t.length) { const m = 2 * this.n, crece = <T extends Int32Array | Uint32Array | Uint8Array>(x: T): T => { const y = new (x.constructor as new (n: number) => T)(m); y.set(x); return y; }; this.la = crece(this.la); this.lo = crece(this.lo); this.t = crece(this.t); this.frp = crece(this.frp); this.sat = crece(this.sat); this.fija = crece(this.fija); this.conf = crece(this.conf); }
        const i = this.n++; this.la[i] = Math.round(la * 1e5); this.lo[i] = Math.round(lo * 1e5); this.t[i] = t; this.frp[i] = Math.max(0, Math.min(1e8, Math.round(frp * 100))); this.sat[i] = sat; this.conf[i] = conf; this.fija[i] = fija;
    }
    junta(o: Focos, sirve: (i: number) => boolean = () => true) { for (let i = 0; i < o.n; i++) if (sirve(i)) this.pon(o.la[i]! / 1e5, o.lo[i]! / 1e5, o.t[i]!, o.frp[i]! / 100, o.sat[i]!, o.conf[i] as Confianza, o.fija[i]!); }
    get masNuevo(): Minuto | null { let m = -1; for (let i = 0; i < this.n; i++) if (this.t[i]! > m) m = this.t[i]!; return m < 0 ? null : m; }
}

// — NASA FIRMS: el mundo entero, un archivo por satélite —
const RAIZ_FIRMS = "https://firms.modaps.eosdis.nasa.gov/data/active_fire/";
export const FIRMS = [`${RAIZ_FIRMS}noaa-20-viirs-c2/csv/J1_VIIRS_C2_Global_48h.csv`, `${RAIZ_FIRMS}noaa-21-viirs-c2/csv/J2_VIIRS_C2_Global_48h.csv`, `${RAIZ_FIRMS}modis-c6.1/csv/MODIS_C6_1_Global_48h.csv`] as const;
const COLUMNAS = ["latitude", "longitude", "acq_date", "acq_time", "satellite", "confidence", "frp"] as const, SATELITE_FIRMS: Record<string, number> = { N20: N20, N21: N21, Terra: TERRA, T: TERRA, Aqua: AQUA, A: AQUA };
/** El archivo «48h» parte a medianoche UTC y trae hasta 72: el corte se hace al resumir, con la hora de cada foco. Se recorre sin partirlo entero: son 70.000 líneas. */
export function leerFirms(csv: string, ahora: Minuto): Focos {
    let i = csv.indexOf("\n"); const cabeza = csv.slice(0, i < 0 ? csv.length : i).replace(/^\uFEFF/, "").trim().split(",").map((c) => c.trim()), donde = COLUMNAS.map((c) => cabeza.indexOf(c)), faltan = COLUMNAS.filter((_, k) => donde[k]! < 0);
    if (faltan.length) throw new Error(`FIRMS: faltan columnas (${faltan.join(", ")})`);
    const f = new Focos(), dias = new Map<string, number>(); let malas = 0, lineas = 0;
    while (i >= 0 && i + 1 < csv.length) {
        const fin = csv.indexOf("\n", i + 1), c = csv.slice(i + 1, fin < 0 ? csv.length : fin).trim().split(","); i = fin; if (c.length === 1 && !c[0]) continue; lineas++;
        const la = numero(c[donde[0]!]), lo = numero(c[donde[1]!]), dia = c[donde[2]!] ?? "", h = c[donde[3]!] ?? "", sat = SATELITE_FIRMS[c[donde[4]!] ?? ""], conf = c[donde[5]!] ?? "", frp = numero(c[donde[6]!]);
        if (!dias.has(dia)) dias.set(dia, /^\d{4}-\d\d-\d\d$/.test(dia) ? Date.parse(`${dia}T00:00:00Z`) / 60_000 : NaN);
        const hora = /^\d{1,4}$/.test(h) ? Math.floor(+h / 100) * 60 + +h % 100 : NaN, t = dias.get(dia)! + hora;
        if (!enElMapa(la, lo) || sat === undefined || !(t <= ahora + 10)) { malas++; continue; }
        // VIIRS dice low, nominal o high; MODIS, de 0 a 100, y la NASA parte sus clases en 30 y 80.
        const n = numero(conf); f.pon(la, lo!, t, frp ?? 0, sat, conf === "low" || conf === "l" ? 1 : conf === "nominal" || conf === "n" ? 2 : conf === "high" || conf === "h" ? 3 : n === null ? 0 : n < 30 ? 1 : n < 80 ? 2 : 3);
    }
    if (malas > lineas / 20) throw new Error(`FIRMS: ${malas} de ${lineas} líneas no se entienden`);
    return f;
}
export const pedirFirms = (p: Pedir, url: string, ahora = Date.now) => async (): Promise<Focos> => leerFirms(await pedirTexto(p, url, { maxBytes: 24_000_000, plazo: 40_000 }), aMinuto(ahora()));

// — NOAA «Enterprise Fire»: los mismos satélites que FIRMS, procesados por la NOAA y publicados pasada por pasada media hora después —
export const DEPOSITO = [{ sat: N20, raiz: "https://noaa-nesdis-n20-pds.s3.amazonaws.com/", n: "n20" }, { sat: N21, raiz: "https://noaa-nesdis-n21-pds.s3.amazonaws.com/", n: "n21" }] as const;
export interface Pasada { clave: string; octetos: number; desde: number; hasta: number; publicada: number }
const horaLarga = (s: string) => Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8), +s.slice(8, 10), +s.slice(10, 12), +s.slice(12, 14));
/** La lista de un depósito de AWS. Se pide desde la última clave vista, así no se baja la del día entero cada vez. */
export function leerLista(xml: string): { clave: string; octetos: number; publicada: number }[] {
    if (!/<ListBucketResult/.test(xml.slice(0, 400))) throw new Error("AWS: no es una lista");
    return [...xml.matchAll(/<Contents><Key>([\w./-]{1,300})<\/Key><LastModified>([\dTZ:.-]{20,24})<\/LastModified>.{0,300}?<Size>(\d{1,12})<\/Size>/gs)].map((m) => ({ clave: m[1]!, octetos: +m[3]!, publicada: Date.parse(m[2]!) }));
}
export const urlEfire = (d: typeof DEPOSITO[number], dia: number, desde = "") => { const t = new Date(dia).toISOString(), pre = `VIIRS_EFIRE_VIIRSI_EDR/${t.slice(0, 4)}/${t.slice(5, 7)}/${t.slice(8, 10)}/`; return `${d.raiz}?list-type=2&prefix=${pre}${desde ? `&start-after=${desde}` : ""}`; };
/** Entre qué horas miró el satélite: viene en el nombre de cada archivo. */
export const horasDe = (clave: string): { desde: number; hasta: number } | null => { const m = /_s(\d{14})\d_e(\d{14})\d_c\d+\.nc$/.exec(clave); return m && { desde: horaLarga(m[1]!), hasta: horaLarga(m[2]!) }; };
export const pasadasDe = (xml: string): Pasada[] => leerLista(xml).flatMap((x) => { const h = horasDe(x.clave); return h ? [{ ...x, ...h }] : []; });
const CAMPOS = ["FP_Latitude", "FP_Longitude", "FP_FireRadiativePower", "FP_FireMask", "FP_PersistentAnomalyCategory"] as const;
export function leerEfire(h: Hdf5, sat: number, t: Minuto, f = new Focos()): Focos {
    const primero = h.dato(CAMPOS[0]); if (primero.total === 0) return f; const [la, lo, p, m, fija] = CAMPOS.map((c) => { const d = h.dato(c); if (d.total !== primero.total) throw new Error("EFIRE: columnas de distinto largo"); return d.lee(200_000); }) as [Float32Array, Float32Array, Float32Array, Int16Array, Int16Array];
    // La máscara dice la clase: 7 baja, 8 media, 9 alta. Es la misma escala que FIRMS escribe como low, nominal y high.
    for (let i = 0; i < la.length; i++) { const c = m[i]!; if (c < 7 || c > 9 || !enElMapa(la[i]!, lo[i]!)) continue; f.pon(la[i]!, lo[i]!, t, Math.max(0, p[i]!), sat, (c - 6) as Confianza, fija[i]! > 0 && fija[i]! < 6 ? fija[i]! : 0); }
    return f;
}
/** De cada archivo de 1 a 2 MB se bajan unos 130 KB: las cabeceras del comienzo y la cola, que es donde van las listas de focos. */
export async function pedirPasada(p: Pedir, d: typeof DEPOSITO[number], x: Pasada) {
    const r = await porTramos(p, d.raiz + x.clave, x.octetos, [[0, 16_384], [x.octetos - 73_728, x.octetos]], (h) => leerEfire(h, d.sat, aMinuto((x.desde + x.hasta) / 2)));
    return { focos: r.sale, bajados: r.bajados, pedidos: r.pedidos };
}

/**
 * Junta las dos fuentes de los mismos satélites sin contar dos veces: manda FIRMS, y de la NOAA entran solo las pasadas de las que FIRMS todavía no tiene
 * ningún foco del mismo satélite en su minuto (con uno de holgura). Así lo reciente sale a la media hora y lo ya consolidado queda igual que en la NASA.
 */
export function completar(firms: Focos, noaa: Focos): Focos {
    const tiene = new Set<number>(), s = new Focos(); for (let i = 0; i < firms.n; i++) for (let d = -1; d <= 1; d++) tiene.add((firms.t[i]! + d) * 16 + firms.sat[i]!);
    s.junta(firms); s.junta(noaa, (i) => !tiene.has(noaa.t[i]! * 16 + noaa.sat[i]!)); return s;
}
