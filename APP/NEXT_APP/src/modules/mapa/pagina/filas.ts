/** Las filas del panel: qué pasa hoy en Chile, un indicador por fila. */
import { enChile, fechaDeChile } from "@/modules/temporadas/calendario";
import { km, masCercano } from "../geo";
import { ESTACIONES } from "../datos/estaciones";
import type { Aire, Fuente, Hoy, Luz, Medicion, Medido, Minuto, Rios, SerieTiempo, Sismos } from "../tipos";
import { diceVista, lejos as aCuanto, NUBES, orden, pocaVista, queTapa, seSabe } from "./aeropuertos";
import { perezoso } from "./arranque";
import { lee, type Campo } from "./malla";
import { mp25, type Centros } from "./pinturas";

export const INDICADORES = ["fuego", "viento", "temperatura", "lluvia", "aire", "luz", "rios", "sismos", "aeropuertos"] as const;
export type Indicador = (typeof INDICADORES)[number];
export const NOMBRES: Record<Indicador, string> = { fuego: "Fuego", viento: "Viento", temperatura: "Temperatura", lluvia: "Lluvia", aire: "Aire", luz: "Luz", rios: "Ríos", sismos: "Sismos", aeropuertos: "Aeropuertos" };

export interface Fila {
    id: Indicador;
    /** Null: la fuente no contesta o el dato es de hace más de un día. Nunca se escribe como cero. */
    cifra: string | null;
    unidad: string; nota: string;
    /** Lo que acompaña a la cifra en el filtro, donde caben un par de palabras. */
    corta: string;
}

export interface Datos {
    hoy?: Hoy | null; aire?: Aire | null; luz?: Luz | null; rios?: Rios | null; sismos?: Sismos | null;
    viento?: Campo | null; temperatura?: Campo | null; lluvia?: Campo | null;
    medido?: Medido | null;
    /** Se mira una hora que todavía no llega: ahí lo medido no sirve. */
    futura?: boolean;
}
type Nodo = { i: number; la: number; lo: number };

const NUM = perezoso(() => new Intl.NumberFormat("es-CL")), UNO = perezoso(() => new Intl.NumberFormat("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 }));
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
/** El día de Chile como un número (los días desde 1970): dos horas del mismo día dan el mismo. */
const dia = (m: Minuto) => { const [a, mes, d] = fechaDeChile(m * 6e4); return Date.UTC(a, mes - 1, d) / 864e5; };
const elDia = (m: Minuto) => `el ${DIAS[(dia(m) + 4) % 7]}`; // el 1 de enero de 1970 fue jueves
/** Bajo cero va con el signo menos: un guion corto pegado a la cifra casi no se ve. */
const menos = (s: string) => s.replace("-", "−");
export const num = (v: number) => menos(NUM().format(v));
export const uno = (v: number) => menos(UNO().format(v));
export const grados = (v: number) => `${num(Math.round(v) || 0)}°`;
export const hora = (m: Minuto) => { const c = enChile(m * 6e4); return `${String(c.h).padStart(2, "0")}:${String(c.min).padStart(2, "0")}`; };
/** «a las 15:40», «ayer a las 23:10», «el jueves a las 04:02». */
export function cuando(m: Minuto, ahora: Minuto): string {
    if (dia(m) === dia(ahora)) return `a las ${hora(m)}`;
    return `${dia(m) === dia(ahora - 1440) ? "ayer" : elDia(m)} a las ${hora(m)}`;
}
export const donde = (n: string, d: number) => (d < 1 ? `en ${n}` : `a ${num(Math.round(d))} km de ${n}`);
export const mayuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function cerca(centros: Centros, la: number, lo: number): string {
    let n = "", mejor = Infinity;
    const k = Math.cos((la * Math.PI) / 180);
    for (const c of centros.values()) { const d = (c.la - la) ** 2 + ((c.lo - lo) * k) ** 2; if (d < mejor) { mejor = d; n = c.n; } }
    return n;
}

/** Aparece tras medio segundo (mapa.css): si el dato llega antes, no alcanza a leerse. */
export const BAJANDO = "Bajando…";
const nada = (id: Indicador, datos: unknown): Fila => ({ id, cifra: null, unidad: datos === undefined ? BAJANDO : "Sin datos por ahora", nota: "", corta: "" });

/** Los indicadores de una fuente en vivo que quedaron sin cifra, como se nombran en una frase. */
export const faltan = (filas: readonly Fila[]): string[] => (["fuego", "sismos", "aire", "luz", "rios"] as const).filter((k) => filas.some((f) => f.id === k && f.cifra === null && f.unidad !== BAJANDO)).map((k) => NOMBRES[k].toLowerCase());

/** «hace 37 min», «hace 3 h». */
export function hace(t: Minuto, ahora: Minuto): string {
    const m = Math.max(0, ahora - t), d = Math.floor(m / 1440);
    return m < 1 ? "ahora" : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.floor(m / 60)} h` : `hace ${d} ${d === 1 ? "día" : "días"}`;
}
/** Desde esta edad, en minutos, la cifra lleva cuánto tiene: con la fila cerrada se lee bajo «Ahora en». */
const FRESCO = 180;
const viejo = (t: Minuto | null, ahora: Minuto): t is Minuto => t !== null && ahora - t > FRESCO;
/** «focos, hace 9 h»: la edad baja entera al renglón de abajo si no cabe. `que` va antes: «visto », «hasta ». */
const conSuEdad = (corta: string, t: Minuto, ahora: Minuto, que = "") => `${corta}, ${`${que}${hace(t, ahora)}`.replaceAll(" ", "\u00a0")}`;
export const conEdad = (corta: string, t: Minuto | null, ahora: Minuto, que = "") => (viejo(t, ahora) ? conSuEdad(corta, t, ahora, que) : corta);
/** «ayer a las 23:10», «las 04:02»: para seguir a «dato de» o «desde». */
export const deCuando = (t: Minuto, ahora: Minuto) => cuando(t, ahora).replace(/^a /, "");

/** Lo que una fuente entregó hace más de un día ya no describe hoy. Con `falla` y sin `visto`, no hay nada que mostrar: no es un cero. */
const VIEJO = 24 * 60;
const alDia = <T extends { fuente: Fuente }>(x: T | null | undefined, ahora: Minuto): T | null | undefined => (x && (x.fuente.visto === null || ahora - x.fuente.visto > VIEJO) ? null : x);
const hoyAlDia = (x: Hoy | null | undefined, ahora: Minuto) => (x && (x.fuentes.focos.visto === null || ahora - x.fuentes.focos.visto > VIEJO) ? null : x);
/** Deja solo las fuentes que sirven para hablar de hoy. */
export const vigentes = (d: Datos, ahora: Minuto): Datos => ({ ...d, hoy: hoyAlDia(d.hoy, ahora), aire: alDia(d.aire, ahora), luz: alDia(d.luz, ahora), rios: alDia(d.rios, ahora), sismos: alDia(d.sismos, ahora), medido: alDia(d.medido, ahora) });

/** El lugar de cada aeropuerto. La base antártica no entra en «lo más bajo»: lo sería siempre. */
const LUGARES = new Map(ESTACIONES.map(([k, n, la, lo]) => [k, { n, la, lo }]));
function extremos(m: Medido | null | undefined, de: (x: Medicion) => number | null): { alta: Leida; baja: Leida; n: number; t: Minuto } | null {
    const l = (m?.estaciones ?? []).flatMap((x): Leida[] => { const s = LUGARES.get(x.k), v = de(x); return s && v !== null && s.la > -57 ? [{ x, v, n: s.n, la: s.la, lo: s.lo }] : []; });
    return l.length ? { alta: l.reduce((a, b) => (b.v > a.v ? b : a)), baja: l.reduce((a, b) => (b.v < a.v ? b : a)), n: l.length, t: Math.max(...l.map((y) => y.x.t)) } : null;
}
interface Leida { x: Medicion; v: number; n: string; la: number; lo: number }
const enAeropuertos = ({ n, t }: { n: number; t: Minuto }, ahora: Minuto) => `Medido ${hace(t, ahora)} en ${num(n)} ${n === 1 ? "aeropuerto" : "aeropuertos"}`;

const sinFuego = (visto: Minuto | null, ahora: Minuto) => (viejo(visto, ahora) ? `El satélite no vio fuego. Lo último que entregó es de ${deCuando(visto!, ahora)}` : "El satélite no vio fuego en 24 horas");

/** SINCA mide polvo fino en unas 80 estaciones. Con menos de estas la lista llegó cortada: de las que faltan no se sabe nada. */
export const AIRE_ENTERA = 20;
const conPolvo = (a: Aire) => a.estaciones.flatMap((e) => { const m = mp25(e); return m ? [{ ...e, m }] : []; });
const soloHay = (n: number) => (n === 1 ? "Solo hay datos de una estación" : `Solo hay datos de ${num(n)} estaciones`);
/** La hora del medio, y no la más nueva: una sola estación al día no pone al día a las demás. */
const horaDelMedio = (l: readonly { m: { t: Minuto } }[]) => l.map((x) => x.m.t).sort((a, b) => a - b)[Math.floor((l.length - 1) / 2)]!;

/** Casi todos los sismos de Chile llegan por el EMSC. Sin él quedan los del USGS, uno de cada diez: la cuenta es un mínimo. */
export const sinEmsc = (s: Sismos) => s.emsc !== undefined && (s.emsc === null || s.hecho - s.emsc > 30);
const avisoEmsc = (s: Sismos, ahora: Minuto) => (sinEmsc(s) ? `El EMSC no contesta: pueden faltar sismos${s.emsc ? ` desde ${deCuando(s.emsc, ahora)}` : ""}` : "");
const enFrases = (...l: string[]) => l.filter(Boolean).join(". ");

export function filasDeChile(d: Datos, ahora: Minuto, nodos: readonly Nodo[], centros: Centros, norma: number): Fila[] {
    const enNodos = (c: Campo) => nodos.map((n) => ({ ...n, v: c.canales === 2 ? Math.hypot(lee(c, n.la, n.lo, 0)!, lee(c, n.la, n.lo, 1)!) : lee(c, n.la, n.lo)! }));
    const extremo = (l: { v: number; la: number; lo: number }[], s: 1 | -1) => l.reduce((a, b) => (s * b.v > s * a.v ? b : a));
    const una: Record<Indicador, () => Fila> = {
        fuego() {
            if (!d.hoy) return nada("fuego", d.hoy);
            const l = d.hoy.lugares, n = l.reduce((s, x) => s + x.f, 0), u = l.reduce((a, b) => (b.u > a.u ? b : a), l[0]!), { visto } = d.hoy.fuentes.focos;
            return { id: "fuego", cifra: num(n), unidad: n === 1 ? "foco de calor" : "focos de calor", nota: n ? `El más nuevo, ${donde(u.n, u.d)}, ${cuando(u.u, ahora)}` : sinFuego(visto, ahora),
                corta: conEdad(n === 1 ? "foco" : "focos", n ? u.u : visto, ahora) };
        },
        viento() {
            const e = d.futura ? null : extremos(d.medido, (x) => x.v);
            if (e) return { id: "viento", cifra: num(e.alta.v), unidad: `km/h en ${e.alta.n}`, nota: `${e.alta.x.r ? `Con ráfagas de ${num(e.alta.x.r)}. ` : ""}${enAeropuertos(e, ahora)}`, corta: conEdad("km/h máx.", e.alta.x.t, ahora) };
            if (!d.viento || !nodos.length) return nada("viento", d.viento);
            const l = enNodos(d.viento), m = extremo(l, 1);
            return { id: "viento", cifra: num(Math.round(m.v)), unidad: "km/h", nota: `Lo más fuerte, cerca de ${cerca(centros, m.la, m.lo)}, según el pronóstico`, corta: "km/h máx." };
        },
        temperatura() {
            const e = d.futura ? null : extremos(d.medido, (x) => x.c);
            if (e) return { id: "temperatura", cifra: grados(e.alta.v), unidad: `en ${e.alta.n}`, nota: `Lo más bajo, ${grados(e.baja.v)} en ${e.baja.n}. ${enAeropuertos(e, ahora)}`, corta: conEdad("máx.", e.alta.x.t, ahora) };
            if (!d.temperatura || !nodos.length) return nada("temperatura", d.temperatura);
            const l = enNodos(d.temperatura), alta = extremo(l, 1), baja = extremo(l, -1);
            return { id: "temperatura", cifra: grados(alta.v), unidad: `cerca de ${cerca(centros, alta.la, alta.lo)}`, nota: `La más baja, ${grados(baja.v)} cerca de ${cerca(centros, baja.la, baja.lo)}, según el pronóstico`, corta: "máx." };
        },
        lluvia() {
            if (!d.lluvia || !nodos.length) return nada("lluvia", d.lluvia);
            const l = enNodos(d.lluvia), m = extremo(l, 1), llueve = m.v >= 0.2;
            return { id: "lluvia", cifra: llueve ? uno(m.v) : "0", unidad: "mm en 3 horas", nota: llueve ? `Lo más fuerte, cerca de ${cerca(centros, m.la, m.lo)}` : "No se espera lluvia en ninguna parte", corta: llueve ? "mm máx." : "mm" };
        },
        aire() {
            if (!d.aire) return nada("aire", d.aire);
            const l = conPolvo(d.aire), cortada = l.length < AIRE_ENTERA, sobre = l.filter((x) => x.m.x > norma);
            if (!l.length) return nada("aire", null);
            if (cortada && !sobre.length) return { id: "aire", cifra: null, unidad: soloHay(l.length), nota: "", corta: "" };
            const alta = l.reduce((a, b) => (b.m.x > a.m.x ? b : a));
            return { id: "aire", cifra: num(sobre.length), unidad: cortada ? "o más sobre la norma" : `de ${num(l.length)} estaciones sobre la norma`, nota: enFrases(cortada ? soloHay(l.length) : "", `Lo más alto, ${num(Math.round(alta.m.x))} µg/m³ en ${alta.c || alta.n}${viejo(alta.m.t, ahora) ? `, ${cuando(alta.m.t, ahora)}` : ""}`),
                corta: conEdad(cortada ? "o más sobre la norma" : "sobre la norma", horaDelMedio(sobre.length ? sobre : l), ahora) };
        },
        luz() {
            if (!d.luz) return nada("luz", d.luz);
            const l = d.luz.comunas.flatMap(([k, n]) => { const c = centros.get(k); return c ? [{ ...c, v: n }] : []; }), m = l.length ? l.reduce((a, b) => (b.v > a.v ? b : a)) : null;
            return { id: "luz", cifra: num(d.luz.total), unidad: d.luz.total === 1 ? "cliente sin luz" : "clientes sin luz", nota: m ? `${num(m.v)} en ${m.n}` : "Ninguna comuna informa cortes", corta: conEdad("sin luz", d.luz.fuente.visto, ahora) };
        },
        rios() {
            if (!d.rios) return nada("rios", d.rios);
            const l = d.rios.alertas, r = l.filter((x) => x.nivel === 3).length;
            return { id: "rios", cifra: num(l.length), unidad: l.length === 1 ? "estación en alerta" : "estaciones en alerta", nota: !l.length ? "Ningún río sobre su umbral" : r ? `${r === 1 ? "Una" : num(r)} en roja` : "Ninguna en roja", corta: conEdad("en alerta", d.rios.fuente.visto, ahora) };
        },
        sismos() {
            if (!d.sismos) return nada("sismos", d.sismos);
            const l = d.sismos.sismos, falta = avisoEmsc(d.sismos, ahora);
            const hoy = l.filter((x) => x.t > ahora - 1440).length, m = l.length ? l.reduce((a, b) => (b.m > a.m ? b : a)) : null;
            if (falta && !hoy) return { id: "sismos", cifra: null, unidad: falta, nota: "", corta: "" };
            return { id: "sismos", cifra: num(hoy), unidad: `${hoy === 1 ? "sismo" : "sismos"} de 2,5 o más en 24 horas`, nota: enFrases(falta, m ? `El mayor de la semana fue de ${uno(m.m)}, ${donde(m.n, m.d)}, ${cuando(m.t, ahora)}` : "Ninguno en 7 días"), corta: conEdad(falta ? "o más en 24\u00a0h" : "en 24\u00a0h", d.sismos.hecho, ahora, "hasta ") };
        },
        aeropuertos() {
            const l = (d.medido?.estaciones ?? []).filter((x) => LUGARES.has(x.k) && seSabe(x)).sort((a, b) => orden(a) - orden(b)), mal = l.filter(pocaVista), t = l.length ? Math.max(...l.map((x) => x.t)) : null;
            if (!l.length) return nada("aeropuertos", d.medido && null);
            return { id: "aeropuertos", cifra: num(mal.length), unidad: `de ${num(l.length)} con niebla, bruma o nubes bajas`, nota: enFrases(mal[0] ? `${LUGARES.get(mal[0].k)!.n}: ${diceVista(mal[0])}` : "", "Cada distancia es hasta dónde se ve", `Medido ${hace(t!, ahora)}`), corta: conEdad(queTapa(mal), t, ahora) };
        },
    };
    return INDICADORES.map((id) => una[id]());
}

/**
 * Qué hora del pronóstico vale por «ahora»: la más cercana, que puede ser la que viene. La lluvia es la que cae en las tres horas que terminan en la
 * suya, así que la de ahora es la primera que todavía no termina.
 */
export function deAhora(horas: readonly Minuto[], ahora: Minuto, k: "lluvia" | (string & {}) = ""): number {
    const viene = horas.findIndex((h) => h > ahora), i = viene < 0 ? horas.length - 1 : viene;
    return Math.max(0, k === "lluvia" || i === 0 || horas[i]! - ahora <= ahora - horas[i - 1]! ? i : i - 1);
}

const RUMBOS = ["del norte", "del noreste", "del este", "del sureste", "del sur", "del suroeste", "del oeste", "del noroeste"] as const;
/** El viento se nombra por el lado de donde viene; el dato trae hacia dónde sopla. */
export const desde = (hacia: number) => RUMBOS[Math.round(((hacia + 180) % 360) / 45) % 8]!;

/** Más lejos que esto, una estación de aire ya no dice nada del lugar. */
const KM_AIRE = 50, KM_RIO = 100, KM_SISMO = 200, KM_MEDIDO = 25, KM_AEROPUERTO = 100;
export interface Sitio { la: number; lo: number; comuna: number | null }

/** Las mismas filas, sobre un lugar. */
export function filasDeLugar(chile: readonly Fila[], d: Datos, s: Sitio, serie: SerieTiempo | null | undefined, ahora: Minuto, norma: number, /** La hora elegida del pronóstico. */ hora: Minuto = ahora): Fila[] {
    const lejos = (x: { la: number; lo: number }) => km(s.la, s.lo, x.la, x.lo), i = deAhora(serie?.horas ?? [], ahora), viene = deAhora(serie?.horas ?? [], ahora, "lluvia"), elegida = hora === ahora ? -1 : (serie?.horas.indexOf(hora) ?? -1), j = elegida < 0 ? i : elegida;
    const mayor = (l: readonly number[]) => l.reduce((a, v, k) => (k >= viene && v > l[a]! ? k : a), viene);
    /** El aeropuerto que mide a la vuelta. Más lejos ya es otro clima: ahí vale el pronóstico. */
    const alLado = (de: (x: Medicion) => number | null) => { const l = elegida >= 0 ? [] : (d.medido?.estaciones ?? []).flatMap((x) => { const s = LUGARES.get(x.k), v = de(x), k = s ? lejos(s) : Infinity; return v !== null && k <= KM_MEDIDO ? [{ x, v, k, n: s!.n }] : []; }).sort((a, b) => a.k - b.k)[0]; return Array.isArray(l) ? undefined : l; };
    const una: Record<Indicador, () => Omit<Fila, "id">> = {
        fuego() {
            const c = masCercano(s.la, s.lo, d.hoy?.lugares ?? []);
            if (!d.hoy) return nada("fuego", d.hoy);
            if (!c) return { cifra: "0", unidad: "focos de calor en Chile", nota: sinFuego(d.hoy.fuentes.focos.visto, ahora), corta: conEdad("focos", d.hoy.fuentes.focos.visto, ahora) };
            return { cifra: num(Math.round(c.km)), unidad: "km al foco más cercano", nota: `${mayuscula(donde(c.x.n, c.x.d))}, ${cuando(c.x.u, ahora)}`, corta: viejo(c.x.u, ahora) ? conSuEdad("km", c.x.u, ahora, "visto ") : "km al foco" };
        },
        viento() {
            if (!serie) return nada("viento", serie);
            const m = mayor(serie.rafaga), nota = `Ráfagas de hasta ${num(Math.round(serie.rafaga[m]!))} km/h, ${cuandoSera(serie.horas[m]!, ahora)}`, e = alLado((x) => x.v);
            if (e) return { cifra: num(e.v), unidad: e.x.d === null ? "km/h" : `km/h ${desde(e.x.d + 180)}`, nota: `${medidoEn(e, ahora)}. ${nota}, según el pronóstico`, corta: conEdad("km/h", e.x.t, ahora) };
            return { cifra: num(serie.viento[j]!), unidad: serie.viento[j]! < 3 ? "km/h" : `km/h ${desde(serie.rumbo[j]!)}`, nota: `${nota}. Es pronóstico`, corta: "km/h" };
        },
        temperatura() {
            if (!serie) return nada("temperatura", serie);
            const resto = serie.temperatura.slice(i), alta = Math.max(...resto), baja = Math.min(...resto);
            const nota = `Entre ${grados(baja)} y ${grados(alta)} en las próximas 48 horas`, e = alLado((x) => x.c);
            if (e) return { cifra: grados(e.v), unidad: viejo(e.x.t, ahora) ? hace(e.x.t, ahora) : "ahora", nota: `${medidoEn(e, ahora)}. ${nota}, según el pronóstico`, corta: conEdad("", e.x.t, ahora) };
            return { cifra: grados(serie.temperatura[j]!), unidad: elegida < 0 ? "ahora" : cuandoSera(serie.horas[j]!, ahora), nota: `${nota}. Es pronóstico`, corta: "" };
        },
        lluvia() {
            if (!serie) return nada("lluvia", serie);
            // Cada valor es la lluvia de las tres horas que terminan en esa hora.
            const resto = serie.lluvia.slice(viene), total = resto.reduce((a, b) => a + b, 0), k = resto.findIndex((v) => v >= 0.2);
            if (elegida >= 0) return { cifra: serie.lluvia[j]! >= 0.2 ? uno(serie.lluvia[j]!) : "0", unidad: "mm en 3 horas", nota: `${total >= 0.2 ? uno(total) : "0"} mm en 48 horas`, corta: "mm" };
            return { cifra: total >= 0.2 ? uno(total) : "0", unidad: "mm en 48 horas", nota: k < 0 ? "No se espera lluvia" : `Parte ${cuandoSera(serie.horas[viene + k]! - 180, ahora)}`, corta: "mm en 48\u00a0h" };
        },
        aire() {
            if (!d.aire) return nada("aire", d.aire);
            const l = conPolvo(d.aire), c = masCercano(s.la, s.lo, l);
            if (!c) return nada("aire", null);
            if (c.km > KM_AIRE) return { cifra: null, unidad: l.length < AIRE_ENTERA ? soloHay(l.length) : "Sin estación cerca", nota: `${l.length === 1 ? "Está" : l.length < AIRE_ENTERA ? "La más próxima de ellas está" : "La más próxima está"} a ${num(Math.round(c.km))} km`, corta: "" };
            const { m } = c.x;
            return { cifra: num(Math.round(m.x)), unidad: "µg/m³ de polvo fino", nota: `${m.x > norma ? "Sobre" : "Bajo"} la norma de ${num(norma)}. Estación ${c.x.n}, a ${uno(c.km)} km${viejo(m.t, ahora) ? `, dato de ${deCuando(m.t, ahora)}` : ""}`, corta: conEdad("µg/m³", m.t, ahora) };
        },
        luz() {
            if (!d.luz) return nada("luz", d.luz);
            if (s.comuna === null) return { cifra: null, unidad: "", nota: "", corta: "" };
            const n = d.luz.comunas.find(([k]) => k === s.comuna)?.[1] ?? 0;
            return { cifra: num(n), unidad: n === 1 ? "cliente sin luz" : "clientes sin luz", nota: `De ${num(d.luz.total)} en todo Chile`, corta: conEdad("sin luz", d.luz.fuente.visto, ahora) };
        },
        rios() {
            if (!d.rios) return nada("rios", d.rios);
            const l = d.rios.alertas.map((x) => ({ x, km: lejos(x) })).filter((x) => x.km <= KM_RIO).sort((a, b) => a.km - b.km);
            return { cifra: num(l.length), unidad: `${l.length === 1 ? "estación en alerta" : "estaciones en alerta"} a menos de ${KM_RIO} km`, nota: l[0] ? `${l[0].x.n}, a ${num(Math.round(l[0].km))} km` : "", corta: conEdad("en alerta", l.length ? Math.max(...l.map(({ x }) => x.t)) : d.rios.fuente.visto, ahora) };
        },
        sismos() {
            if (!d.sismos) return nada("sismos", d.sismos);
            const l = d.sismos.sismos.map((x) => ({ x, km: lejos(x) })).filter((x) => x.km <= KM_SISMO), m = l.length ? l.reduce((a, b) => (b.x.m > a.x.m ? b : a)) : null;
            const falta = avisoEmsc(d.sismos, ahora), hasta = d.sismos.emsc ? Math.min(d.sismos.hecho, d.sismos.emsc) : d.sismos.hecho;
            if (!m && falta && d.sismos.emsc === null) return { cifra: null, unidad: falta, nota: "", corta: "" };
            return m ? { cifra: uno(m.x.m), unidad: `el mayor a menos de ${KM_SISMO} km`, nota: enFrases(falta, `A ${num(Math.round(m.km))} km y ${num(Math.round(m.x.k))} de profundidad, ${cuando(m.x.t, ahora)}`), corta: conEdad("el mayor en 7\u00a0días", hasta, ahora, "hasta ") }
                : { cifra: "0", unidad: `sismos a menos de ${KM_SISMO} km`, nota: enFrases(falta, "Desde magnitud 2,5, en 7 días"), corta: falta ? conSuEdad("sismos en 7\u00a0días", hasta, ahora, "hasta ") : conEdad("sismos en 7\u00a0días", hasta, ahora, "hasta ") };
        },
        aeropuertos() {
            if (!d.medido) return nada("aeropuertos", d.medido);
            const c = d.medido.estaciones.flatMap((x) => { const s = LUGARES.get(x.k), km = s ? lejos(s) : Infinity; return km <= KM_AEROPUERTO ? [{ x, km, n: s!.n }] : []; }).sort((a, b) => Number(seSabe(b.x)) - Number(seSabe(a.x)) || a.km - b.km)[0];
            if (!c) return { cifra: null, unidad: `Ningún aeropuerto informa a menos de ${KM_AEROPUERTO} km`, nota: "", corta: "" };
            if (c.x.ve === undefined) return { cifra: null, unidad: seSabe(c.x) ? `${mayuscula(diceVista(c.x))} en ${c.n}` : `El aeropuerto de ${c.n} no mide la visibilidad`, nota: "", corta: "" };
            const [cifra, ...resto] = aCuanto(c.x.ve).split("\u00a0");
            return { cifra: cifra!, unidad: `${resto.join(" ")} de visibilidad en ${c.n}`, nota: enFrases(c.x.te !== undefined && c.x.te < NUBES ? `Nubes desde ${num(c.x.te)} m de altura` : "", medidoEn({ n: c.n, k: c.km, x: c.x }, ahora)), corta: conEdad(`${resto.join(" ")} de vista`, c.x.t, ahora) };
        },
    };
    return chile.map((f) => ({ ...una[f.id](), id: f.id }));
}
const medidoEn = (e: { n: string; k: number; x: Medicion }, ahora: Minuto) => `Medido ${cuando(e.x.t, ahora)} en el aeropuerto de ${e.n}, a ${num(Math.max(1, Math.round(e.k)))} km`;
/** Como `cuando`, para lo que viene. */
export function cuandoSera(m: Minuto, ahora: Minuto): string {
    return `${dia(m) === dia(ahora) ? "hoy" : dia(m) === dia(ahora + 1440) ? "mañana" : elDia(m)} a las ${hora(m)}`;
}
