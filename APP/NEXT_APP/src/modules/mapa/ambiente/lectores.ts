/** De lo que contesta cada red a una lista de lecturas. Lo imposible se descarta aquí; si ninguna fila se entiende, cambió el formato y eso es una falla. */
import { numero, objeto, texto } from "../servidor/red";
import type { Minuto } from "../tipos";

export interface Leida { k: string; n: string; la: number; lo: number; x: number; t: Minuto; b?: number }
/** Lo más que se puede creer: sobre eso es un sensor malo o un código de error, y no se muestra. */
export const TOPE = { aire: 2000, radiacion: 50 } as const;

const minuto = (ms: number): Minuto | null => (Number.isFinite(ms) ? Math.floor(ms / 60_000) : null);
/** «2026-12-30 00:15» o «2026-12-30T02:00:00.000», sin zona, en un país que va `horas` adelante de UTC. */
export function local(s: string, horas: number): Minuto | null {
    const m = /^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d)/.exec(s);
    return m ? minuto(Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!, +m[4]!, +m[5]!) - horas * 3_600_000) : null;
}
const redondo = (x: number, d: number) => Number(x.toFixed(d));
type Fila = { k: unknown; n: unknown; la: unknown; lo: unknown; x: number | null; t: Minuto | null; b?: number | null };
/** Una fila sin valor es una estación callada; una con valor imposible, un sensor malo. Ninguna de las dos se muestra. */
function limpia(que: keyof typeof TOPE, filas: readonly (Fila | null)[], total: number): Leida[] {
    const d = que === "aire" ? 1 : 3, por = new Map<string, Leida>(); let entendidas = 0;
    for (const f of filas) {
        const la = numero(f?.la), lo = numero(f?.lo), n = texto(f?.n, 60), k = texto(String(f?.k ?? ""), 40);
        if (!f || la === null || lo === null || Math.abs(la) > 90 || Math.abs(lo) > 180 || (!la && !lo) || !n || !k) continue;
        entendidas++;
        if (f.x === null || f.t === null || f.x < 0 || f.x > TOPE[que] || (que === "radiacion" && f.x === 0)) continue;
        const y: Leida = { k, n, la: redondo(la, 3), lo: redondo(lo, 3), x: redondo(f.x, d), t: f.t, ...(f.b && f.b > 0 && { b: redondo(f.b, d) }) }, previa = por.get(k);
        if (!previa || y.t > previa.t) por.set(k, y);
    }
    if (total >= 5 && !entendidas) throw new Error("cambió el formato: no se entendió ninguna fila");
    return [...por.values()];
}
const json = (s: string): unknown => { try { return JSON.parse(s); } catch { throw new Error("no es la lista que se esperaba"); } };
const lista = (x: unknown): unknown[] => { if (!Array.isArray(x)) throw new Error("no es la lista que se esperaba"); return x; };
const par = (g: unknown): [unknown, unknown] => { const c = objeto(g).coordinates; return Array.isArray(c) ? [c[0], c[1]] : [null, null]; };

/** Alemania, BfS: media de una hora en µSv/h. Solo las que están en servicio. */
export function alemania(s: string): Leida[] {
    const l = lista(objeto(json(s)).features);
    return limpia("radiacion", l.map((f) => {
        const p = objeto(objeto(f).properties), [lo, la] = par(objeto(f).geometry), vale = p.unit === "µSv/h" && p.site_status === 1;
        return { k: p.kenn, n: p.name, la, lo, x: vale ? numero(p.value) : null, t: minuto(Date.parse(texto(p.end_measure))) };
    }), l.length);
}
/** Francia, Téléray: nSv/h cada diez minutos, y lo normal de cada lugar. Las que la propia red marca como no válidas quedan fuera. */
export function francia(s: string): Leida[] {
    const l = lista(objeto(json(s)).features);
    return limpia("radiacion", l.map((f) => {
        const p = objeto(objeto(f).properties), [lo, la] = par(objeto(f).geometry), x = p.validation === "valide" ? numero(p.doseRateRaw) : null, b = numero(p.bruitdefond);
        return { k: p.irsnId, n: nombre(texto(p.publicName)), la, lo, x: x === null ? null : x / 1000, b: b === null ? null : b / 1000, t: minuto(Date.parse(texto(p.measurementDate))) };
    }), l.length);
}
const MENORES = new Set(["de", "du", "des", "la", "le", "les", "sur", "sous", "en", "et", "aux", "lès"]);
/** «SAINT-DENIS DE LA REUNION» llega todo en mayúsculas. */
export const nombre = (s: string) => s.toLocaleLowerCase("fr").replace(/[\p{L}\d]+/gu, (w, i: number) => (i && MENORES.has(w) ? w : w[0]!.toLocaleUpperCase("fr") + w.slice(1)));

/** Taiwán, NUSC: una tabla con µSv/h y hora local. El nombre va en inglés, que es el que se puede leer aquí. */
export function taiwan(s: string): Leida[] {
    const l = s.replace(/^\uFEFF/, "").trim().split(/\r?\n/).slice(1).map((x) => x.split(","));
    return limpia("radiacion", l.map((c) => (c.length < 6 ? null : { k: c[1], n: nombre((c[1] ?? "").replace(/_/g, " ")), la: c[5], lo: c[4], x: numero(c[2]), t: local(c[3] ?? "", 8) })), l.length);
}

/** Finlandia, FMI: una lista de puntos con su hora y, aparte y en el mismo orden, los valores. La primera cifra de cada fila es la que se pide. */
export function finlandia(que: keyof typeof TOPE, s: string): Leida[] {
    const nombres = new Map<string, string>();
    for (const m of s.matchAll(/<gml:Point gml:id="point-(\d+)"[^>]*>\s*<gml:name>([^<]*)<\/gml:name>\s*<gml:pos>([\d.\s-]+)<\/gml:pos>/g)) nombres.set(m[3]!.trim().split(/\s+/).join(" "), `${m[1]}|${m[2]}`);
    const dentro = (t: string) => new RegExp(`<${t}[^>]*>([^<]*)</${t}>`).exec(s)?.[1]?.trim().split(/\n/).map((x) => x.trim().split(/\s+/)) ?? [];
    const donde = dentro("gmlcov:positions"), valores = dentro("gml:doubleOrNilReasonTupleList");
    if (!donde.length || donde.length !== valores.length) throw new Error("no es la lista que se esperaba");
    return limpia(que, donde.map(([la, lo, seg], i) => {
        const [k, n] = (nombres.get(`${la} ${lo}`) ?? "").split("|");
        return !k ? null : { k, n, la, lo, x: numero(valores[i]![0]), t: minuto(Number(seg) * 1000) };
    }), donde.length);
}

/** Reino Unido y Bélgica publican con el mismo programa, pero escriben las coordenadas al revés una de la otra. */
export function sos(s: string, orden: "la-lo" | "lo-la", deNombre: (rotulo: string) => string): Leida[] {
    const l = lista(json(s));
    return limpia("aire", l.map((f) => {
        const o = objeto(f), e = objeto(o.station), c = par(e.geometry), p = objeto(e.properties), u = objeto(o.lastValue), n = deNombre(texto(p.label, 200));
        // Una estación puede tener dos equipos: con el mismo nombre queda el que midió más tarde.
        return { k: n, n, la: c[orden === "la-lo" ? 0 : 1], lo: c[orden === "la-lo" ? 1 : 0], x: numero(u.value), t: minuto(numero(u.timestamp) ?? NaN) };
    }), l.length);
}
/** «Toft Newton-Particulate matter less than 2.5 micro m (aerosol)». */
export const deReinoUnido = (s: string) => s.replace(/-\s*(?:Particulate matter|PM).*$/i, "").trim();
/** «44RL01 - Roeselare». */
export const deBelgica = (s: string) => s.replace(/^[0-9A-Z]+ - /, "").trim();

const ZONAS: Readonly<Record<string, string>> = { north: "Norte de Singapur", south: "Sur de Singapur", east: "Este de Singapur", west: "Oeste de Singapur", central: "Centro de Singapur" };
/** Singapur no da estaciones: cinco zonas, con un punto cada una. */
export function singapur(s: string): Leida[] {
    const d = objeto(objeto(json(s)).data), z = lista(d.regionMetadata), u = objeto(lista(d.items)[0]), x = objeto(objeto(u.readings).pm25_one_hourly), t = minuto(Date.parse(texto(u.timestamp)));
    return limpia("aire", z.map((r) => { const o = objeto(r), p = objeto(o.labelLocation), n = texto(o.name); return { k: n, n: ZONAS[n] ?? "", la: p.latitude, lo: p.longitude, x: numero(x[n]), t }; }), z.length);
}
/** Canberra escribe la hora local sin decir la zona, y en verano va una hora más adelante. */
export function canberra(s: string): Leida[] {
    const l = lista(json(s));
    return limpia("aire", l.map((f) => {
        const o = objeto(f), g = objeto(o.gps), h = texto(o.datetime), verano = local(h, 11), t = verano !== null && esVerano(verano) ? verano : local(h, 10);
        return { k: o.name, n: o.name, la: g.latitude, lo: g.longitude, x: numero(o.pm2_5_1_hr), t };
    }), l.length);
}
const HORA_CANBERRA = new Intl.DateTimeFormat("en-GB", { timeZone: "Australia/Sydney", timeZoneName: "shortOffset" });
const esVerano = (t: Minuto) => HORA_CANBERRA.formatToParts(t * 60_000).some((p) => p.type === "timeZoneName" && p.value === "GMT+11");

export interface Vierte { k: string; n: string; la: number; lo: number; desde: Minuto; t: Minuto }
/** Los desagües que vierten. Cada compañía escribe los nombres de sus columnas con mayúsculas distintas. */
export function vertiendo(s: string): Vierte[] {
    const o = objeto(json(s)), l = lista(o.features);
    if (o.exceededTransferLimit === true) throw new Error("la lista llegó cortada");
    const r: Vierte[] = [];
    for (const f of l) {
        const p = Object.fromEntries(Object.entries(objeto(objeto(f).attributes)).map(([k, v]) => [k.toLowerCase(), v]));
        const la = numero(p.latitude), lo = numero(p.longitude), k = texto(p.id, 40), desde = minuto(numero(p.latesteventstart) ?? numero(p.statusstart) ?? NaN), t = minuto(numero(p.lastupdated) ?? NaN);
        if (p.status !== 1 || !k || la === null || lo === null || la < 49 || la > 61 || lo < -8 || lo > 3 || desde === null || t === null) continue;
        r.push({ k, n: cauce(texto(p.receivingwatercourse, 80)), la: redondo(la, 4), lo: redondo(lo, 4), desde, t });
    }
    if (l.length >= 5 && !r.length) throw new Error("cambió el formato: no se entendió ninguna fila");
    return r;
}
/** El cauce como lo escribe la compañía («(S) Trib Of River Walkham», «Nelly BurdonS Beck»), dicho para que se entienda. */
export function cauce(s: string): string {
    if (!s || /^(?:n\/?a|unknown|null|none|-)$/i.test(s)) return "Sin nombre del cauce";
    const dos = /^([^,]+),\s*(?:an?\s+)?(trib(?:utary|\.)?\s.+)$/i.exec(s); if (dos) { const de = cauce(dos[2]!); return de.startsWith("Afluente") ? `${cauce(dos[1]!)}, a${de.slice(1)}` : cauce(dos[1]!); }
    const x = s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[^\p{L}'’])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase()) : s.replace(/(\p{Ll})['’]?S(?=\s|$)/gu, "$1's");
    const limpio = x.replace(/^(.+?)\s*\(trib(?:utary)?\)$/i, "Trib $1").replace(/\s*\([^)]*\)\s*/g, " ").trim().replace(/^Atlantic Ocean$/i, "Océano Atlántico"), sin = limpio.replace(/^(?:an?\s+)?(?:un-?named\s+)?trib(?:utary|\.)?\s+(?:of\s+)?(?:the\s+)?/i, ""), rio = sin.replace(/^(?:the\s+)?River\s+/i, "río ");
    return !sin ? "Sin nombre del cauce" : sin !== limpio ? `Afluente ${rio.startsWith("río ") ? "del" : "de"} ${rio}` : rio.replace(/^río/, "Río");
}
/** Cuántos sensores hay y cuántos están sin señal. 1 vierte, 0 no y -1 sin señal, según la ficha de la capa («Start», «Stop», «Offline»). */
export function cuentas(s: string): { sensores: number; mudos: number } {
    const l = lista(objeto(json(s)).features); let sensores = 0, mudos = 0;
    for (const f of l) {
        const p = Object.fromEntries(Object.entries(objeto(objeto(f).attributes)).map(([k, v]) => [k.toLowerCase(), v])), n = numero(p.n) ?? 0;
        sensores += n; if (p.status !== 0 && p.status !== 1) mudos += n;
    }
    if (!sensores) throw new Error("no dice cuántos sensores hay");
    return { sensores, mudos };
}
