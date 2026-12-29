/** De los datos de un lugar a lo que se ve: qué tira va, de dónde sale y qué dice al comparar dos épocas. Sin red y sin página. */
import type { Indice } from "./lector/csv";
import { anual, compara, dudasDe, estaciones, porAnio, pozosCerca, pozosQueBajan, sismosCerca, sismosPorAnio, type Anual, type Archivo, type Comparacion, type Cuadro, type Periodo, type Pozo, type Sismo } from "./lector/lector";

export type Id = "temperatura" | "lluvia" | "sismos" | "pozos" | "agua" | "fuego";
export interface Tira {
    id: Id;
    forma: "linea" | "barras" | "puntos";
    /** Lo que se dibuja. En sismos, cuántos hubo cada año: el dibujo usa la lista. */
    serie: Anual;
    /** Los demás pozos cercanos, al fondo. */
    otras?: Anual[];
    sismos?: Sismo[];
    pozos?: Pozo[];
    unidad: string;
    decimales: number;
    /** El agua de un pozo se mide hacia abajo. */
    haciaAbajo?: true;
    /** Una diferencia con lo normal: el cero es una línea del dibujo y no se dice «de tanto a tanto». */
    diferencia?: true;
    /** Si la estación no tiene los años que se piden, el cuadro grande que la rodea sí suele tenerlos. */
    respaldo?: { serie: Anual; km: number };
    /** De dónde sale, en una frase. */
    origen: string;
    /** Todo el planeta: los sismos ya vienen contados por año. */
    contados?: Record<"7" | "8", Anual>;
}
export interface Dicho { grande: string; chico: string; /** null: no se puede comparar. */ cambia: boolean | null; /** Los años que se compararon de verdad; null si ninguno. */ usa: [Periodo, Periodo] | null }

/** El primer año que se deja elegir: antes casi no hay con qué comparar. */
export const PRIMERO = 1880;
export const RADIO_SISMOS = 300;
const RADIO_POZOS = 50;
const cache = new Map<number, Intl.NumberFormat>();
export function num(x: number, d = 0): string {
    let f = cache.get(d);
    if (!f) cache.set(d, (f = new Intl.NumberFormat("es-CL", { minimumFractionDigits: d, maximumFractionDigits: d })));
    return f.format(Math.abs(x) < 0.5 * 10 ** -d ? 0 : x).replace("-", "−");
}
export const periodo = (p: Periodo): string => `${p.de}–${p.a}`;
export const enAnio = (s: Anual, anio: number): number => s.v[anio - s.anio0] ?? NaN;
const conDato = (s: Anual): number[] => { const l: number[] = []; s.v.forEach((x, i) => { if (x === x) l.push(s.anio0 + i); }); return l; };
/** El año en curso no está cerrado: nunca entra. */
const cerrada = (s: Anual, cierre: number): Anual => ({ anio0: s.anio0, v: s.v.subarray(0, Math.max(0, cierre - s.anio0 + 1)) });
const cuadro = (c: Cuadro): string => `Promedio de un cuadro de unos ${c.paso * 100} km`;

/** La estación que mejor cuenta la historia del lugar: la más cercana, con un castigo en kilómetros por cada hueco grande de su registro. */
function mejorEstacion(que: "temperatura" | "lluvia", lat: number, lon: number, lugar: Archivo, reciente: Archivo | null, cierre: number) {
    const l = estaciones(que, lat, lon, lugar, reciente).flatMap((e) => {
        const s = cerrada(que === "lluvia" ? porAnio(e.serie, true, 12) : porAnio(e.serie, false, 10), cierre), a = conDato(s);
        const desde = (de: number) => a.filter((x) => x >= de).length / (cierre - de + 1), sigue = desde(cierre - 19) >= 0.8;
        return a.length < 30 ? [] : [{ e, s, costo: e.km + (sigue && desde(1961) >= 0.85 ? 0 : sigue && desde(1981) >= 0.85 ? 25 : desde(cierre - 19) >= 0.5 ? 50 : 80) }];
    });
    return l.sort((x, y) => x.costo - y.costo)[0] ?? null;
}

export function tirasDe(lat: number, lon: number, lugar: Archivo, reciente: Archivo | null, vecino: Archivo | null, cierre: number): Tira[] {
    const sale: Tira[] = [];
    for (const que of ["temperatura", "lluvia"] as const) {
        const comun = que === "temperatura" ? { id: que, forma: "linea", unidad: "°C", decimales: 1 } as const : { id: que, forma: "barras", unidad: "mm", decimales: 0 } as const;
        const x = mejorEstacion(que, lat, lon, lugar, reciente, cierre), s = anual(que, lat, lon, lugar, reciente);
        if (x) { sale.push({ ...comun, serie: x.s, origen: `Estación ${x.e.nombre}, a ${num(Math.max(1, x.e.km))} km`, ...(s && { respaldo: { serie: cerrada(s, cierre), km: s.cuadro.paso * 100 } }) }); continue; }
        if (s && conDato(cerrada(s, cierre)).length) sale.push({ ...comun, serie: cerrada(s, cierre), origen: `${cuadro(s.cuadro)}: no hay una estación cerca con historia larga`, ...(que === "temperatura" && { diferencia: true as const }) });
    }
    const sismos = sismosCerca(lat, lon, RADIO_SISMOS, lugar, reciente).filter((x) => x.anio <= cierre);
    sale.push({ id: "sismos", forma: "puntos", serie: sismosPorAnio(sismos, 5, { de: 1900, a: cierre }), sismos, unidad: "sismos", decimales: 0, origen: `A ${RADIO_SISMOS} km o menos` });
    const pozos = pozosCerca(lat, lon, RADIO_POZOS, lugar).map((p) => ({ p, n: conDato(p.hondura).length })).filter((x) => x.n >= 5).sort((a, b) => b.n - a.n || a.p.km - b.p.km);
    if (pozos.length) sale.push({ id: "pozos", forma: "linea", serie: pozos[0].p.hondura, otras: pozos.slice(1, 40).map((x) => x.p.hondura), pozos: pozos.map((x) => x.p), unidad: "m", decimales: 1, haciaAbajo: true, origen: `A ${RADIO_POZOS} km o menos. La línea marcada es el pozo con más años` });
    const agua = anual("agua", lat, lon, lugar, reciente) ?? (vecino && anual("agua", lat, lon, vecino, null));
    if (agua) sale.push({ id: "agua", forma: "linea", serie: agua, unidad: "cm", decimales: 1, diferencia: true, origen: "Nieve, suelo, ríos y napas de unos 300 km, por satélite" });
    const fuego = anual("fuego", lat, lon, lugar, reciente);
    // Donde nunca se quemaron 5 km² en un año no hay historia que contar.
    if (fuego && conDato(cerrada(fuego, cierre)).some((a) => enAnio(fuego, a) >= 5)) sale.push({ id: "fuego", forma: "barras", serie: cerrada(fuego, cierre), unidad: "km²", decimales: 0, origen: `${cuadro(fuego.cuadro).replace("Promedio de", "Suma de")}, por satélite` });
    return sale;
}

/** Todo el planeta: un número por año. */
export function tirasDelPlaneta(a: Archivo, cierre: number): Tira[] {
    const s = (n: string): Anual => { const t = a.tabla(n)!; return cerrada({ anio0: t.anio0!, v: t.v }, cierre); };
    return [
        { id: "temperatura", forma: "linea", serie: s("temperatura"), unidad: "°C", decimales: 1, diferencia: true, origen: "Promedio de todo el planeta" },
        { id: "sismos", forma: "barras", serie: s("sismos-7"), contados: { 7: s("sismos-7"), 8: s("sismos-8") }, unidad: "sismos", decimales: 0, origen: "Magnitud 7 o más, en todo el planeta" },
        { id: "fuego", forma: "barras", serie: s("fuego"), unidad: "km²", decimales: 0, origen: "Todo el planeta, por satélite" },
    ];
}

const NADA = "No alcanza para comparar", SIN = "Sin un cambio claro", VAIVEN = "puede ser el vaivén normal entre un año y otro";
const falta = (c: Comparacion, antes: Periodo, despues: Periodo): string => `Faltan años con datos entre ${[!c.antes.alcanza && periodo(antes).replace("–", " y "), !c.despues.alcanza && periodo(despues).replace("–", " y ")].filter(Boolean).join(" y entre ")}.`;
const mas = (d: number) => (d > 0 ? "más" : "menos");

/** Desde qué magnitud se pueden comparar sismos según el año en que parte la época más antigua. Sale del índice (`comparableDesde`). */
export function magnitudPara(desde: number, tabla: Record<string, number>): number | null {
    const m = Object.entries(tabla).filter(([, anio]) => anio <= desde).map(([k]) => Number(k)).filter((k) => k >= 5.5);
    return m.length ? Math.min(...m) : null;
}

export function dice(t: Tira, antes: Periodo, despues: Periodo, indice: Indice, lat: number, lon: number): Dicho {
    if (t.id === "sismos") return diceSismos(t, antes, despues, indice);
    if (t.id === "pozos") return dicePozos(t, despues);
    let usa: [Periodo, Periodo] = [antes, despues], c = compara(t.serie, antes, despues, true);
    // Lo del satélite parte en 2002: si las épocas elegidas no caben, se comparan sus primeros cinco años con los últimos cinco, y se dice.
    if ((t.id === "agua" || t.id === "fuego") && c.distinto === null) {
        const a = conDato(t.serie).filter((x) => t.id === "fuego" || x > 2002);
        if (a.length >= 12) { usa = [{ de: a[0], a: a[0] + 4 }, { de: a.at(-1)! - 4, a: a.at(-1)! }]; c = compara(t.serie, ...usa, true); }
    }
    const deEstacion = c.distinto === null && t.respaldo ? compara(t.respaldo.serie, antes, despues, true) : null;
    if (deEstacion && deEstacion.distinto !== null) return conRespaldo(t, deEstacion, antes, despues);
    const [x, y] = usa, propia = x !== antes, duda = dudasDe(indice.series[t.id].dudas, lat, lon, x, y)[0];
    if (duda) return { grande: "Aquí no se puede comparar", chico: duda.porque, cambia: null, usa: null };
    if (c.distinto === null) return { grande: NADA, chico: falta(c, antes, despues), cambia: null, usa: null };
    const d = num(Math.abs(c.diferencia), t.decimales), epocas = propia ? `Entre ${periodo(x)} y ${periodo(y)}. ` : "", u = t.unidad;
    const deA = t.diferencia ? "" : `De ${num(c.antes.valor, t.decimales)} a ${num(c.despues.valor, t.decimales)} ${u}${t.id === "temperatura" ? " en promedio" : " al año"}`;
    if (!c.distinto) return { grande: SIN, chico: `${epocas}${deA || `${d} ${u} de diferencia`}: ${VAIVEN}.`, cambia: false, usa };
    const pct = t.unidad !== "°C" && !t.diferencia && c.antes.valor >= 25 && c.porcentaje === c.porcentaje ? ` (${c.porcentaje > 0 ? "+" : ""}${num(c.porcentaje)} %)` : "";
    const grande = t.id === "temperatura" ? `${d} °C ${mas(c.diferencia)} que antes` : t.id === "lluvia" ? `${d} mm ${mas(c.diferencia)} al año` : t.id === "agua" ? `${d} cm ${mas(c.diferencia)} de agua` : `Se quema ${mas(c.diferencia)}`;
    return { grande, chico: `${epocas}${deA ? `${deA}${pct}.` : t.id === "agua" ? "El satélite suele quedarse corto: cree en la dirección, no en la cantidad." : `Comparado con ${periodo(x)}.`}`.trim(), cambia: true, usa };
}

/** La estación no midió una de las dos épocas: se compara el cuadro que la rodea, y se dice. */
function conRespaldo(t: Tira, c: Comparacion, antes: Periodo, despues: Periodo): Dicho {
    const d = `${num(Math.abs(c.diferencia), t.decimales)} ${t.unidad} ${mas(c.diferencia)}`, por = `La estación no tiene todos esos años: es el promedio de unos ${t.respaldo!.km} km.`;
    return c.distinto ? { grande: `${d} ${t.id === "lluvia" ? "al año" : "que antes"}`, chico: por, cambia: true, usa: [antes, despues] } : { grande: SIN, chico: `${d}: ${VAIVEN}. ${por}`, cambia: false, usa: [antes, despues] };
}

function diceSismos(t: Tira, antes: Periodo, despues: Periodo, indice: Indice): Dicho {
    const m = t.contados ? 7 : magnitudPara(Math.min(antes.de, despues.de), (indice.series.sismos as unknown as { comparableDesde: Record<string, number> }).comparableDesde);
    if (m === null || antes.de < 1920) return { grande: NADA, chico: "Antes de 1920 había muy pocos instrumentos: muchos terremotos no quedaron anotados.", cambia: null, usa: null };
    const s = t.contados ? t.contados[7] : sismosPorAnio(t.sismos!, m, { de: Math.min(antes.de, despues.de), a: Math.max(antes.a, despues.a) });
    const c = compara(s, antes, despues), n = (p: Periodo) => { let k = 0; for (let a = p.de; a <= p.a; a++) k += enAnio(s, a) || 0; return k; };
    const a = n(antes), b = n(despues), largo = (p: Periodo) => p.a - p.de + 1, igual = largo(antes) === largo(despues), de = `de magnitud ${num(m, m % 1 ? 1 : 0)} o más`;
    if (!a && !b) return { grande: "Ninguno grande", chico: `No hubo uno ${de} en ninguna de las dos épocas.`, cambia: false, usa: [antes, despues] };
    // Todo el planeta: entre épocas cambió cómo se calcula la magnitud, y eso mueve la cuenta tanto como un cambio de verdad.
    if (t.contados) return { grande: `${num(b)} de magnitud 7 o más`, chico: `Entre ${antes.de} y ${antes.a} el catálogo anota ${num(a)}. Hoy hay más instrumentos y la magnitud se calcula distinto: con esto no se puede decir que tiemble más.`, cambia: false, usa: [antes, despues] };
    const cuenta = igual ? `Hubo ${num(a)} ${de} antes y ${num(b)} después.` : `Hubo ${num(a)} ${de} en ${largo(antes)} años y ${num(b)} en ${largo(despues)}.`;
    return { grande: c.distinto ? `Hubo ${mas(c.diferencia)} terremotos` : c.distinto === null ? NADA : SIN, chico: `${cuenta}${c.distinto ? "" : m >= 7 ? " Son muy pocos para decir que cambió." : " Un solo terremoto grande trae meses de réplicas."}`, cambia: c.distinto, usa: [antes, despues] };
}

function dicePozos(t: Tira, p: Periodo): Dicho {
    const r = pozosQueBajan(t.pozos!, p), hasta = Math.min(p.a, Math.max(...t.pozos!.flatMap((x) => conDato(x.hondura).slice(-1))));
    if (!r.con) return { grande: NADA, chico: `Ningún pozo tiene ocho años medidos entre ${p.de} y ${p.a}.`, cambia: null, usa: null };
    const de = `${num(r.con)} ${r.con === 1 ? "pozo" : "pozos"}`, entre = `más de 10 cm por año entre ${p.de} y ${hasta}`, usa: [Periodo, Periodo] = [p, p];
    if (r.bajan * 2 > r.con) return { grande: r.con === 1 ? "Baja el agua del pozo" : `Baja el agua en ${num(r.bajan)} de ${de}`, chico: `Baja ${entre}.`, cambia: true, usa };
    if (r.suben * 2 > r.con) return { grande: r.con === 1 ? "Sube el agua del pozo" : `Sube el agua en ${num(r.suben)} de ${de}`, chico: `Sube ${entre}.`, cambia: true, usa };
    return { grande: SIN, chico: r.con === 1 ? `El agua se mueve menos de 10 cm por año entre ${p.de} y ${hasta}.` : `De ${de}, en ${num(r.bajan)} baja ${entre} y en ${num(r.suben)} sube.`, cambia: false, usa };
}

/** Lo que midió un año, para el cursor. */
export function enEsteAnio(t: Tira, anio: number): string {
    if (t.sismos) {
        const l = t.sismos.filter((x) => x.anio === anio);
        return anio < 1900 ? "sin dato" : !l.length ? "ninguno de 5 o más" : `${num(l.length)} de 5 o más, el mayor de ${num(Math.max(...l.map((x) => x.magnitud)), 1)}`;
    }
    const x = enAnio(t.serie, anio);
    if (x !== x) return "sin dato";
    if (t.contados) return `${num(x)} de 7 o más`;
    return `${t.diferencia && x > 0 ? "+" : ""}${num(x, t.decimales)} ${t.unidad}${t.haciaAbajo ? " bajo el suelo" : ""}`;
}

/** Una época nueva sin que se monte sobre la otra: la que se movió manda y la otra se corre lo justo. */
export function acomoda(antes: Periodo, despues: Periodo, movio: "antes" | "despues", de: number, a: number): [Periodo, Periodo] {
    const la = antes.a - antes.de, ld = despues.a - despues.de;
    const pon = (x: number, largo: number, min: number, max: number): Periodo => { const y = Math.min(Math.max(x, min), max - largo); return { de: y, a: y + largo }; };
    if (movio === "antes") { const p = pon(antes.de, la, de, a - ld - 1); return [p, despues.de > p.a ? despues : pon(p.a + 1, ld, de, a)]; }
    const q = pon(despues.de, ld, de + la + 1, a);
    return [antes.a < q.de ? antes : pon(q.de - la - 1, la, de, a), q];
}
