/** De los datos de un lugar a lo que se ve: qué tira va, de dónde sale y qué dice al comparar dos épocas. Sin red y sin página. */
import type { Indice } from "./lector/csv";
import { anual, apoyo, compara, dudasDe, estaciones, porAnio, porAnioParejo, pozosCerca, pozosQueBajan, sismosCerca, sismosPorAnio, type Anual, type Archivo, type Comparacion, type Cuadro, type Periodo, type Pozo, type Sismo } from "./lector/lector";
import { diceRepunte, repunte } from "./repunte";

/** «paisaje» no es una tira por año: va aparte (paisaje/). */
export type Id = "paisaje" | "temperatura" | "lluvia" | "sismos" | "pozos" | "agua" | "fuego";
export interface Tira {
    id: Id;
    forma: "linea" | "barras" | "puntos";
    /** Lo que se dibuja y se compara. En sismos, cuántos hubo cada año: el dibujo usa la lista. */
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
    /** Si la estación no tiene los años que se piden, el cuadro grande que la rodea: entonces se dibuja y se compara ese. */
    respaldo?: Tira;
    /** De dónde sale, en una frase. */
    origen: string;
    /** De qué series del índice son sus avisos. */
    avisos: string;
    /** El código de la estación: el CSV baja la misma. */
    estacion?: string;
    /** La estación queda a más de 50 km: la frase lo dice. */
    lejos?: string;
    /** Cuántos meses de cada año hubo una estación a 250 km o menos. Sin ella, el valor del cuadro es una estimación. */
    apoyo?: Anual;
    /** Todo el planeta: los sismos ya vienen contados por año. */
    contados?: Record<"7" | "8", Anual>;
}
export interface Dicho { grande: string; chico: string; /** null: no se puede comparar. */ cambia: boolean | null; /** Los años que se compararon de verdad; null si ninguno. */ usa: [Periodo, Periodo] | null; /** En sismos, desde qué magnitud se comparó. */ desde?: number }

/** El primer año que se deja elegir: antes casi no hay con qué comparar. */
export const PRIMERO = 1880;
export const RADIO_SISMOS = 300;
export const RADIO_POZOS = 50;
/** Antes, casi ningún terremoto quedaba anotado. */
const CATALOGO = 1920;
/** Desde cuándo están todos los de magnitud 5,5 o más. Antes, un año sin sismos anotados no es un año sin sismos. */
export const COMPLETO = 1980;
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
const cuadro = (c: Cuadro): string => `Promedio de un cuadro de unos ${c.paso * 100} km${c.corrido ? `, el más cercano con datos, a ${num(c.corrido)} km` : ""}`;

/** La estación que mejor cuenta la historia del lugar: la más cercana, con un castigo en kilómetros por cada hueco grande de su registro. */
export function mejorEstacion(que: "temperatura" | "lluvia", lat: number, lon: number, lugar: Archivo, reciente: Archivo | null, cierre: number) {
    const l = estaciones(que, lat, lon, lugar, reciente).flatMap((e) => {
        const s = cerrada(que === "lluvia" ? porAnio(e.serie, true, 12) : porAnioParejo(e.serie, 10), cierre), a = conDato(s);
        const desde = (de: number) => a.filter((x) => x >= de).length / (cierre - de + 1), sigue = desde(cierre - 19) >= 0.8;
        return a.length < 30 ? [] : [{ e, s, costo: e.km + (sigue && desde(1961) >= 0.85 ? 0 : sigue && desde(1981) >= 0.85 ? 25 : desde(cierre - 19) >= 0.5 ? 50 : 80) }];
    });
    return l.sort((x, y) => x.costo - y.costo)[0] ?? null;
}

export function tirasDe(lat: number, lon: number, lugar: Archivo, reciente: Archivo | null, vecino: Archivo | null, cierre: number): Tira[] {
    const sale: Tira[] = [];
    for (const que of ["temperatura", "lluvia"] as const) {
        const comun = que === "temperatura" ? { id: que, forma: "linea", unidad: "°C", decimales: 1 } as const : { id: que, forma: "barras", unidad: "mm", decimales: 0 } as const;
        const x = mejorEstacion(que, lat, lon, lugar, reciente, cierre), s = anual(que, lat, lon, lugar, reciente), hay = s && conDato(cerrada(s, cierre)).length > 0;
        const cerca = hay && que === "temperatura" ? apoyo(que, s.cuadro, lugar) : null, donde = x && `${x.e.nombre}, a ${num(Math.max(1, x.e.km))} km`;
        const grande: Tira | null = hay ? { ...comun, serie: cerrada(s, cierre), avisos: que, origen: `${cuadro(s.cuadro)}. ${donde ? `La estación ${donde}, no tiene todos esos años` : "No hay una estación cerca con historia larga"}`, ...(que === "temperatura" && { diferencia: true as const }), ...(cerca?.tierra && { apoyo: cerca.anual }) } : null;
        if (x) sale.push({ ...comun, serie: x.s, avisos: "estaciones", estacion: x.e.id, origen: `Estación ${donde}`, ...(x.e.km > 50 && { lejos: donde! }), ...(grande && { respaldo: grande }) });
        else if (grande) sale.push(grande);
    }
    const sismos = sismosCerca(lat, lon, RADIO_SISMOS, lugar, reciente).filter((x) => x.anio <= cierre);
    sale.push({ id: "sismos", forma: "puntos", serie: sismosPorAnio(sismos, 5, { de: CATALOGO, a: cierre }), sismos, unidad: "sismos", decimales: 0, avisos: "sismos", origen: `A ${RADIO_SISMOS} km o menos` });
    const pozos = pozosCerca(lat, lon, RADIO_POZOS, lugar).map((p) => ({ p, n: conDato(p.hondura).length })).filter((x) => x.n >= 5).sort((a, b) => b.n - a.n || a.p.km - b.p.km);
    if (pozos.length) sale.push({ id: "pozos", forma: "linea", serie: pozos[0].p.hondura, otras: pozos.slice(1, 40).map((x) => x.p.hondura), pozos: pozos.map((x) => x.p), unidad: "m", decimales: 1, haciaAbajo: true, avisos: "pozos", origen: `A unos ${RADIO_POZOS} km a la redonda. La línea marcada es el pozo con más años` });
    const agua = anual("agua", lat, lon, lugar, reciente) ?? (vecino && anual("agua", lat, lon, vecino, null));
    if (agua) sale.push({ id: "agua", forma: "linea", serie: agua, unidad: "cm", decimales: 0, diferencia: true, avisos: "agua", origen: "Nieve, hielo, ríos, humedad del suelo y napas de unos 300 km, por satélite" });
    const fuego = anual("fuego", lat, lon, lugar, reciente);
    // Donde nunca se quemaron 5 km² en un año no hay historia que contar.
    if (fuego && conDato(cerrada(fuego, cierre)).some((a) => enAnio(fuego, a) >= 5)) sale.push({ id: "fuego", forma: "barras", serie: cerrada(fuego, cierre), unidad: "km²", decimales: 0, avisos: "fuego", origen: `${cuadro(fuego.cuadro).replace("Promedio de", "Suma de")}, por satélite` });
    return sale;
}

/** Todo el planeta: un número por año. */
export function tirasDelPlaneta(a: Archivo, cierre: number): Tira[] {
    const s = (n: string): Anual => { const t = a.tabla(n)!; return cerrada({ anio0: t.anio0!, v: t.v }, cierre); };
    return [
        { id: "temperatura", forma: "linea", serie: s("temperatura"), unidad: "°C", decimales: 1, diferencia: true, avisos: "temperatura", origen: "Promedio de todo el planeta" },
        { id: "sismos", forma: "barras", serie: s("sismos-7"), contados: { 7: s("sismos-7"), 8: s("sismos-8") }, unidad: "sismos", decimales: 0, avisos: "sismos", origen: "Magnitud 7 o más, en todo el planeta" },
        { id: "fuego", forma: "barras", serie: s("fuego"), unidad: "km²", decimales: 0, avisos: "fuego", origen: "Todo el planeta, por satélite" },
    ];
}

/** La serie que alcanza para esas dos épocas: la de la estación o, si le faltan años, la del cuadro que la rodea. */
export const laQueSirve = (t: Tira, antes: Periodo, despues: Periodo): Tira =>
    t.respaldo && compara(t.serie, antes, despues).distinto === null && compara(t.respaldo.serie, antes, despues).distinto !== null ? t.respaldo : t;

const NADA = "No alcanza para comparar", SIN = "Sin un cambio claro", IGUAL = "Casi igual", VAIVEN = "puede ser el vaivén normal entre un año y otro";
const anios = (p: Periodo): string => `${p.de} y ${p.a}`, dura = (p: Periodo): number => p.a - p.de + 1;
function falta(c: Comparacion, antes: Periodo, despues: Periodo): string {
    const l = [!c.antes.alcanza && anios(antes), !c.despues.alcanza && anios(despues)].filter(Boolean);
    return l.length ? `Faltan años con datos entre ${l.join(" y entre ")}.` : "Hacen falta al menos cinco años con datos en cada época.";
}
const mas = (d: number) => (d > 0 ? "más" : "menos"), redondea = (x: number, d: number) => Math.round(x * 10 ** d) / 10 ** d;

/** Desde qué magnitud se pueden comparar sismos según el año en que parte la época más antigua. Sale del índice (`comparableDesde`). */
export function magnitudPara(desde: number, tabla: Record<string, number>): number | null {
    const m = Object.entries(tabla).filter(([, anio]) => anio <= desde).map(([k]) => Number(k)).filter((k) => k >= 5.5);
    return m.length ? Math.min(...m) : null;
}

/** Una tira ya elegida con `laQueSirve`. `chile`: ahí el cuadro de temperatura se queda corto. */
export function dice(t: Tira, antes: Periodo, despues: Periodo, indice: Indice, lat: number, lon: number, chile = false): Dicho {
    if (t.id === "sismos") return diceSismos(t, antes, despues, indice);
    if (t.id === "pozos") return dicePozos(t, despues, indice.cierre);
    let usa: [Periodo, Periodo] = [antes, despues], c = compara(t.serie, antes, despues, true);
    // Lo del satélite parte en 2002: si las épocas elegidas no caben, se comparan sus primeros cinco años con los últimos cinco, y se dice.
    if ((t.id === "agua" || t.id === "fuego") && c.distinto === null) {
        const a = conDato(t.serie).filter((x) => t.id === "fuego" || x > 2002);
        if (a.length >= 12) { usa = [{ de: a[0], a: a[0] + 4 }, { de: a.at(-1)! - 4, a: a.at(-1)! }]; c = compara(t.serie, ...usa, true); }
    }
    const [x, y] = usa, propia = x !== antes, duda = dudasDe(indice.series[t.id].dudas, lat, lon, x, y)[0];
    if (duda) return { grande: "Aquí no se puede comparar", chico: duda.porque, cambia: null, usa: null };
    if (c.distinto === null) return { grande: NADA, chico: falta(c, antes, despues), cambia: null, usa: null };
    if (t.id === "agua") return diceAgua(c, usa);
    const u = t.unidad, entre = propia ? `Entre ${periodo(x)} y ${periodo(y)}. ` : "";
    if (t.diferencia) {
        const d = num(Math.abs(c.diferencia), t.decimales), nota = [chile && "En Chile este promedio suele quedarse corto.", ...usa.filter((p) => estimada(t, p)).map((p) => `Entre ${anios(p)} no había una estación a menos de 250 km: es un valor estimado.`)].filter(Boolean).join(" ");
        if (c.distinto) return { grande: `${d} ${u} ${mas(c.diferencia)} que antes`, chico: nota, cambia: true, usa };
        return { grande: SIN, chico: `${d} ${u} de diferencia: ${VAIVEN}. ${nota}`.trim(), cambia: false, usa };
    }
    // La resta sale de las cifras que se muestran: así la cuenta calza para quien la haga.
    const a = redondea(c.antes.valor, t.decimales), b = redondea(c.despues.valor, t.decimales), d = num(a === b ? Math.abs(c.diferencia) : Math.abs(b - a), t.decimales);
    const que = `${u}${t.id === "temperatura" ? " en promedio" : " al año"}`, donde = t.lejos ? `, en ${t.lejos}` : "", deA = `De ${num(a, t.decimales)} a ${num(b, t.decimales)} ${que}`;
    if (!c.distinto) return a === b ? { grande: IGUAL, chico: `${entre}${num(a, t.decimales)} ${que} en las dos épocas${donde}.`, cambia: false, usa } : { grande: SIN, chico: `${entre}${deA}${donde}: ${VAIVEN}.`, cambia: false, usa };
    const pct = u !== "°C" && c.antes.valor >= 25 && c.porcentaje === c.porcentaje ? ` (${c.porcentaje > 0 ? "+" : ""}${num(c.porcentaje)} %)` : "";
    const grande = t.id === "temperatura" ? `${d} °C ${mas(c.diferencia)} que antes` : t.id === "lluvia" ? `${d} mm ${mas(c.diferencia)} al año` : `Se quema ${mas(c.diferencia)}`;
    return { grande, chico: `${entre}${deA}${donde}${pct}.`, cambia: true, usa };
}

/** ¿Casi todo ese período se estimó desde lejos? Se pide una estación a 250 km o menos en la mitad de los meses, y en la mitad de los años. */
const estimada = (t: Tira, p: Periodo): boolean => { let n = 0; for (let a = p.de; a <= p.a; a++) if (enAnio(t.apoyo ?? t.serie, a) >= 6) n++; return !!t.apoyo && n * 2 < dura(p); };

/** El satélite acierta si el agua sube o baja, y se equivoca en cuánto: el titular no lleva la cifra. */
function diceAgua(c: Comparacion, usa: [Periodo, Periodo]): Dicho {
    const x = Math.abs(c.diferencia), d = x < 1 ? "menos de 1 cm" : `unos ${num(x)} cm`, entre = `Entre ${periodo(usa[0])} y ${periodo(usa[1])}`;
    return c.distinto ? { grande: `Hay ${mas(c.diferencia)} agua`, chico: `${entre} el satélite marca ${d} ${x < 1 ? "de diferencia" : mas(c.diferencia)}. Sirve para saber si sube o baja, no cuánto.`, cambia: true, usa } : { grande: SIN, chico: `${entre} hay ${d} de diferencia: ${VAIVEN}.`, cambia: false, usa };
}

/**
 * Las dos cuentas, sin decir nunca que tiembla más o menos: con pocos, la diferencia es azar; con muchos, casi todos son réplicas de uno grande.
 */
function diceSismos(t: Tira, antes: Periodo, despues: Periodo, indice: Indice): Dicho {
    const m = t.contados ? 7 : magnitudPara(Math.min(antes.de, despues.de), (indice.series.sismos as unknown as { comparableDesde: Record<string, number> }).comparableDesde);
    if (m === null || antes.de < CATALOGO) return { grande: NADA, chico: `Antes de ${CATALOGO} había muy pocos instrumentos: muchos terremotos no quedaron anotados.`, cambia: null, usa: null };
    const s = t.contados ? t.contados[7] : sismosPorAnio(t.sismos!, m, { de: antes.de, a: despues.a }), usa: [Periodo, Periodo] = [antes, despues];
    const n = (p: Periodo) => { let k = 0; for (let a = p.de; a <= p.a; a++) k += enAnio(s, a) || 0; return k; }, a = n(antes), b = n(despues), de = `magnitud ${num(m, m % 1 ? 1 : 0)} o más`;
    if (t.contados) return { grande: "No se puede decir que tiemble más", chico: `De ${de} hubo ${num(a / dura(antes), 1)} al año entre ${anios(antes)}, y ${num(b / dura(despues), 1)} entre ${anios(despues)}. Hoy hay más instrumentos y la magnitud se calcula distinto.`, cambia: false, usa, desde: m };
    const chicos = "Los más chicos no se comparan: antes faltaban instrumentos.";
    if (!a && !b) return { grande: "Ninguno grande", chico: `No hubo uno de ${de} en ninguna de las dos épocas. ${chicos}`, cambia: false, usa, desde: m };
    const cuantos = (k: number, ini: boolean) => (k ? num(k) : ini ? "Ninguno" : "ninguno"), igual = dura(antes) === dura(despues);
    const grande = igual ? `${cuantos(a, true)} antes, ${cuantos(b, false)} después` : `${cuantos(a, true)} en ${dura(antes)} años, ${cuantos(b, false)} en ${dura(despues)}`;
    return { grande, chico: `De ${de}. ${a + b < 10 ? "Son muy pocos para decir que cambió." : "Un solo terremoto grande trae meses de réplicas: con esto no se puede decir que cambió."} ${chicos}`, cambia: false, usa, desde: m };
}

function dicePozos(t: Tira, p: Periodo, cierre: number): Dicho {
    if (dura(p) < 8) return { grande: NADA, chico: "Para los pozos hacen falta épocas de ocho años o más.", cambia: null, usa: null };
    const r = pozosQueBajan(t.pozos!, p);
    if (!r.usa) return { grande: NADA, chico: `Ningún pozo tiene ocho años medidos entre ${anios(p)}.`, cambia: null, usa: null };
    const uno = r.con === 1, entre = `más de 10 cm por año entre ${anios(r.usa)}`, usa: [Periodo, Periodo] = [p, p], en = (k: number) => (uno ? "del pozo" : k === r.con ? `en los ${num(k)} pozos` : `en ${num(k)} de ${num(r.con)} pozos`);
    if (r.bajan * 2 > r.con) return { grande: `Baja el agua ${en(r.bajan)}`, chico: `Baja ${entre}. ${diceRepunte(repunte(t.pozos!, p, cierre))}`.trim(), cambia: true, usa };
    if (r.suben * 2 > r.con) return { grande: `Sube el agua ${en(r.suben)}`, chico: `Sube ${entre}.`, cambia: true, usa };
    const partes = [r.bajan && `en ${num(r.bajan)} baja`, r.suben && `en ${num(r.suben)} sube`].filter(Boolean).join(" y ");
    return { grande: SIN, chico: uno ? `El agua se mueve menos de 10 cm por año entre ${anios(r.usa)}.` : partes ? `De ${num(r.con)} pozos, ${partes} ${entre}.` : `En ninguno de los ${num(r.con)} pozos cambia ${entre}.`, cambia: false, usa };
}

/** Lo que midió un año, para el cursor. */
export function enEsteAnio(t: Tira, anio: number): string {
    if (t.sismos) {
        const l = t.sismos.filter((x) => x.anio === anio);
        if (anio < 1900) return "sin dato";
        const antiguo = anio < COMPLETO;
        return !l.length ? (antiguo ? "ninguno anotado: faltaban instrumentos" : "ninguno de 5 o más") : `${num(l.length)} ${antiguo ? (l.length > 1 ? "anotados " : "anotado ") : ""}de 5 o más, el mayor de ${num(Math.max(...l.map((x) => x.magnitud)), 1)}`;
    }
    const x = enAnio(t.serie, anio);
    if (x !== x) return "sin dato";
    if (t.contados) return `${num(x)} de 7 o más`;
    if (t.haciaAbajo) return `${num(Math.abs(x), t.decimales)} ${t.unidad} ${x < 0 ? "sobre" : "bajo"} el suelo`;
    return `${t.diferencia && x > 0 ? "+" : ""}${num(x, t.decimales)} ${t.unidad}`;
}

/** Una época nueva sin que se monte sobre la otra: la que se movió manda y la otra se corre lo justo. */
export function acomoda(antes: Periodo, despues: Periodo, movio: "antes" | "despues", de: number, a: number): [Periodo, Periodo] {
    const la = antes.a - antes.de, ld = despues.a - despues.de;
    const pon = (x: number, largo: number, min: number, max: number): Periodo => { const y = Math.min(Math.max(x, min), max - largo); return { de: y, a: y + largo }; };
    if (movio === "antes") { const p = pon(antes.de, la, de, a - ld - 1); return [p, despues.de > p.a ? despues : pon(p.a + 1, ld, de, a)]; }
    const q = pon(despues.de, ld, de + la + 1, a);
    return [antes.a < q.de ? antes : pon(q.de - la - 1, la, de, a), q];
}
