/**
 * Qué pasa en todo el mundo. Se pide solo cuando alguien mira y lo calculado se guarda junto con lo bajado: por muchas visitas que haya, una bajada
 * se lee una sola vez. Los focos de calor no se bajan aquí (pesan 12 MB): los deja listos un paso aparte (scripts/mundo/focos.mts) en MUNDO_DIR.
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ARCHIVO as CORTES, leeCortes, type Cortes } from "../cortes/tipos-mundo";
import { capaEventos, capaSismos, capaTsunami, EDAD_MAX, SIN_DATO } from "../planeta/capas";
import type { Capa } from "../planeta/comun";
import { titular, type Evento } from "../planeta/eventos";
import { leeAvisos, type Avisos } from "../pais/viaje";
import { leeAurora, leeEscalas, type Aurora, type Solar, type SolarAhora } from "../planeta/solar";
import { dondeQueda, enPaises } from "../planeta/lugares";
import { archivoDe, cuadroPosible, desempaca, INDICE, leeIndice, type Indice, type Paquete } from "../planeta/paquete";
import { DIFIEREN, type Sismo, type SismosMundo } from "../planeta/sismos";
import { capaPosible, leeResumen, RESUMEN, type TiempoMundo } from "../planeta/tiempo-capas";
import { MAGNITUD_MUNDO, type CortesPlaneta, type Estado, type Fuego, type Grave, type Magnitud, type Planeta, type SismoMundo, type TiempoPlaneta, type Vigente } from "../planeta/tipos";
import { CENTROS, type Boletin } from "../planeta/tsunami";
import { ARCHIVO as FOCOS_PAISES, leeFocosPaises, type FocosPaises } from "../pais/focos-paises";
import { ARCHIVO as AYER, leeAyer, type Ayer } from "../pais/memoria";
import { ARCHIVO as AMBIENTE, leeAmbiente, type Ambiente } from "../ambiente/tipos";
import { ambienteDe } from "./ambiente";
import type { Minuto } from "../tipos";
import { aMinuto } from "./hora";
import { pedir, pedirJson, pedirTexto, type Pedir } from "./red";
import { Reserva, type Lectura } from "./reserva";

const MIN = 60_000;
const SEMANA = 7 * 1440;
const DIA = 1440;
const ESCALAS = "https://services.swpc.noaa.gov/products/noaa-scales.json", AURORA = "https://services.swpc.noaa.gov/json/ovation_aurora_latest.json", VIAJE = "https://wwwnc.cdc.gov/travel/rss/notices.xml";
const SIN_SOLAR = "Ahora no contesta el centro de clima espacial de la NOAA.";
type Hecho<T> = Estado & { hasta: Minuto; datos: T };

const coma = (m: number) => m.toFixed(1).replace(".", ",");
/** «6,1» si están de acuerdo; «6,1 o 6,5» si difieren. Nunca un promedio. */
const magnitudes = (l: readonly Magnitud[]) => [...new Set(l.map((x) => coma(x.m)))].join(" o ");
const difieren = (l: readonly Magnitud[]) => l.some((x) => Math.abs(x.m - l[0]!.m) >= DIFIEREN - 1e-9);

/** Sin dato es una falla para la reserva: así se queda lo anterior, con su hora, en vez de cambiarlo por nada. */
function vale<T>(c: Capa<T>): Capa<T> & { datos: T; hasta: Minuto } {
    if (c.datos === null || c.hasta === null) throw new Error(`${c.capa}: ${c.fallas.map((f) => `${f.fuente} ${f.por}`).join("; ")}`);
    if (c.fallas.length) console.warn("[mapa]", c.capa, c.fallas.map((f) => `${f.fuente} ${f.por}`).join("; "));
    return c as Capa<T> & { datos: T; hasta: Minuto };
}

export function deSismos(l: readonly Sismo[], minima = MAGNITUD_MUNDO): SismoMundo[] {
    return l
        .filter((x) => Math.max(x.m, ...x.otras.map((o) => o.m)) >= minima)
        .map((x): SismoMundo => ({ id: x.id, t: x.t, la: x.la, lo: x.lo, k: x.prof, m: x.m, s: x.segun, ...(x.otras.length && { otras: x.otras.map((o) => ({ m: o.m, s: o.segun })) }), d: dondeQueda(x.la, x.lo) }))
        .sort((a, b) => b.m - a.m || b.t - a.t);
}
export function deEventos(l: readonly Evento[], sismos: readonly Sismo[]): Grave[] {
    return l.map((e): Grave => {
        const s = e.tipo === "sismo" ? sismos.find((x) => x.id === e.id || e.mismos.includes(x.id)) : undefined;
        const m: Magnitud[] = s ? [{ m: s.m, s: s.segun }, ...s.otras.map((o) => ({ m: o.m, s: o.segun }))] : e.tipo === "sismo" && e.medida ? [{ m: e.medida, s: "GDACS" }] : [];
        // GDACS publica la primera magnitud y a veces no la corrige: si quedó lejos de las demás, también se dice.
        if (s && e.fuente === "gdacs" && e.medida && m.every((x) => Math.abs(x.m - e.medida!) >= DIFIEREN - 1e-9)) m.push({ m: e.medida, s: "GDACS" });
        const [la, lo] = s ? [s.la, s.lo] : [e.la, e.lo];
        return {
            id: e.id, tipo: e.tipo, nivel: e.nivel, la, lo, desde: e.desde, hasta: e.hasta, enlace: e.enlace, paises: e.paises,
            titulo: m.length ? `Sismo de magnitud ${magnitudes(difieren(m) ? m : m.slice(0, 1))}` : titular(e),
            d: (["sequia", "inundacion", "incendio"].includes(e.tipo) && enPaises(e.paises)) || dondeQueda(la, lo),
            nota: difieren(m) ? m.map((x) => `${coma(x.m)} según ${x.s}`).join(", ") : e.tipo === "ciclon" && e.medida ? `Vientos de hasta ${e.medida} km/h` : "",
        };
    });
}
const CLASES: [RegExp, string][] = [[/warning/i, "Alerta de tsunami"], [/advisory/i, "Aviso de tsunami"], [/watch/i, "Vigilancia de tsunami"], [/threat/i, "Amenaza de tsunami"]];
export const deBoletines = (l: readonly Boletin[]): Vigente[] =>
    l.flatMap((b) => b.avisos).map((a) => ({
        id: a.id, titulo: CLASES.find(([r]) => r.test(a.evento))?.[1] ?? "Boletín de tsunami", de: a.de, emitido: a.emitido, hasta: a.hasta,
        enlace: a.enlace?.startsWith("https://www.tsunami.gov/") ? a.enlace : "https://www.tsunami.gov/",
    }));

const faltaSismos = { usgs: "El USGS no contesta: pueden faltar sismos.", emsc: "El EMSC no contesta: pueden faltar sismos y la magnitud que da cada país." } as const;

export function crear(p: Pedir = pedir, carpeta = process.env.MUNDO_DIR ?? "", ahora: () => number = Date.now) {
    const sismos = new Reserva<Hecho<{ sismos: Sismo[]; lista: SismoMundo[] }>>({
        cadaMs: 5 * MIN, ahora,
        pedir: async () => {
            const c = vale<SismosMundo>(await capaSismos(p, ahora));
            return { estado: c.estado as "al-dia", respaldo: false, hasta: c.hasta, fuente: c.datos.faltan.includes("usgs") ? "EMSC" : c.datos.faltan.includes("emsc") ? "USGS" : "USGS y EMSC", dice: c.datos.faltan.map((f) => faltaSismos[f]).join(" "), datos: { sismos: c.datos.sismos, lista: deSismos(c.datos.sismos) } };
        },
    });
    return {
        sismos,
        graves: new Reserva<Hecho<Grave[]>>({
            cadaMs: 10 * MIN, ahora,
            pedir: async () => {
                const l = (await sismos.leer()).dato?.datos.sismos ?? null;
                const c = vale(await capaEventos(p, l, ahora));
                return { estado: c.estado as "al-dia", respaldo: c.respaldo, hasta: c.hasta, fuente: c.respaldo ? "USGS y NASA EONET" : "GDACS", dice: c.respaldo ? `${c.porque} Mientras tanto, la lista trae solo sismos y ciclones.` : "", datos: deEventos(c.datos, l ?? []) };
            },
        }),
        tsunami: new Reserva<Hecho<Vigente[]>>({
            cadaMs: 3 * MIN, ahora,
            pedir: async () => {
                const c = vale(await capaTsunami(p, ahora));
                return { estado: c.estado as "al-dia", respaldo: false, hasta: c.hasta, fuente: c.datos.map((b) => b.centro).join(" y "), dice: c.datos.length < CENTROS.length ? "Solo contestó uno de los dos centros de tsunami. En Chile, consulta al SHOA." : "", datos: deBoletines(c.datos) };
            },
        }),
        solar: new Reserva<Hecho<Solar>>({
            cadaMs: 5 * MIN, ahora,
            pedir: async () => ({ estado: "al-dia", respaldo: false, fuente: "NOAA, clima espacial", dice: "", ...leeEscalas(await pedirJson(p, ESCALAS, { maxBytes: 20_000 })) }),
        }),
        /** Pesa casi un megabyte: se pide solo cuando alguien abre esa línea. */
        aurora: new Reserva<Hecho<{ para: Minuto; valores: string }>>({
            cadaMs: 10 * MIN, ahora,
            pedir: async () => { const a = leeAurora(await pedirJson(p, AURORA, { maxBytes: 2_500_000 })); return { estado: "al-dia", respaldo: false, fuente: "NOAA, clima espacial", dice: "", hasta: a.hasta, datos: { para: a.para, valores: Buffer.from(a.valores.buffer).toString("base64") } }; },
        }),
        /** Cambian cada varios días. Si el CDC deja de contestar valen tres días más. */
        viaje: new Reserva<Avisos>({ cadaMs: 360 * MIN, pausaMs: 30 * MIN, maxMs: 3 * 1440 * MIN, ahora, pedir: async () => leeAvisos(await pedirTexto(p, VIAJE, { maxBytes: 400_000 })) }),
        fuego: carpeta ? new Reserva<Indice>({ cadaMs: MIN, ahora, pedir: async () => leeIndice(await readFile(join(/* turbopackIgnore: true */ carpeta, INDICE), "utf8")) }) : null,
        cortes: carpeta ? new Reserva<Cortes>({ cadaMs: MIN, ahora, pedir: async () => leeCortes(await readFile(join(/* turbopackIgnore: true */ carpeta, CORTES), "utf8")) }) : null,
        tiempo: carpeta ? new Reserva<TiempoMundo>({ cadaMs: MIN, ahora, pedir: async () => leeResumen(await readFile(join(/* turbopackIgnore: true */ carpeta, RESUMEN), "utf8")) }) : null,
        /** Los mismos focos, por país, y las fotos de hace un día: los dejan otros dos pasos del recolector. */
        paises: carpeta ? new Reserva<FocosPaises>({ cadaMs: MIN, ahora, pedir: async () => leeFocosPaises(await readFile(join(/* turbopackIgnore: true */ carpeta, FOCOS_PAISES), "utf8")) }) : null,
        ayer: carpeta ? new Reserva<Ayer>({ cadaMs: MIN, ahora, pedir: async () => leeAyer(await readFile(join(/* turbopackIgnore: true */ carpeta, AYER), "utf8")) }) : null,
        ambiente: carpeta ? new Reserva<Ambiente>({ cadaMs: MIN, ahora, pedir: async () => leeAmbiente(await readFile(join(/* turbopackIgnore: true */ carpeta, AMBIENTE), "utf8")) }) : null,
        paquetes: new Map<string, Promise<Paquete | null>>(),
        carpeta,
    };
}
export type Memoria = ReturnType<typeof crear>;
// Cada ruta puede venir en un paquete aparte: en globalThis comparten lo guardado y no piden dos veces lo mismo.
const global = globalThis as typeof globalThis & { __planeta?: Memoria };
export const memoria = () => (global.__planeta ??= crear());

/** Lo guardado se mira de nuevo al entregarlo: lo que estaba al día cuando llegó puede haber envejecido. */
export function estadoDe(l: Lectura<Estado & { hasta: Minuto | null }>, t: Minuto, edadMax: number, sinDato: string): Estado {
    const d = l.dato;
    if (!d || d.hasta === null || t - d.hasta > Math.max(DIA, edadMax)) return { estado: "sin-dato", fuente: "", respaldo: false, hasta: null, dice: sinDato };
    const viejo = d.estado === "atrasada" || t - d.hasta > edadMax;
    return { estado: viejo ? "atrasada" : "al-dia", fuente: d.fuente, respaldo: d.respaldo, hasta: d.hasta, dice: [viejo ? "Este dato está atrasado." : "", d.dice].filter(Boolean).join(" ") };
}

/** Los países con más focos que van en la vista del mundo. */
const PAISES_FUEGO = 12;
function deFuego(l: Lectura<Indice>, t: Minuto, porPais: FocosPaises | null = null): Fuego {
    const i = l.dato;
    const avisos = !i ? "" : [i.respaldo ? `${i.porque} Lo más nuevo viene de la NOAA.` : "", i.faltan.length ? `No pudimos leer ${i.faltan.join(" ni ")}: pueden faltar focos.` : "", i.pendientes ? "Quedan pasadas de satélite por leer: puede haber más focos." : ""].filter(Boolean).join(" ");
    const e = estadoDe({ ...l, dato: i && { estado: "al-dia", fuente: i.fuente, respaldo: i.respaldo, hasta: i.hasta, dice: avisos } }, t, EDAD_MAX.firms, SIN_DATO.focos);
    return !i || e.estado === "sin-dato" ? { ...e, v: null, hecho: t, horas: 0, total: 0, zonas: [] } : { ...e, v: i.v, hecho: i.hecho, horas: i.horas, total: i.total, zonas: i.zonas,
        // El reparto por país se escribe en la misma vuelta: si es de otra, sus cuentas no calzan con el total.
        ...(porPais && Math.abs(porPais.hecho - i.hecho) <= 5 && { ayer: porPais.ayer, paises: Object.entries(porPais.paises).map(([k, x]): [string, number, number | null] => [k, x.n, x.a]).sort((a, b) => b[1] - a[1]).slice(0, PAISES_FUEGO) }) };
}

/** Los países que miramos van siempre con la cuenta: fuera de ellos no hay cero, no se sabe. */
export function deCortes(l: Lectura<Cortes>, t: Minuto): CortesPlaneta {
    const x = l.dato, caidas = x?.caidas ?? [];
    const e = estadoDe({ ...l, dato: x && { estado: "al-dia", fuente: "", respaldo: false, hasta: x.hasta, dice: caidas.length ? `Sin respuesta de ${caidas.length > 3 ? `${caidas.length} fuentes` : new Intl.ListFormat("es-CL").format(caidas)}: pueden faltar cortes.` : "" } }, t, EDAD_MAX.cortes, SIN_DATO.cortes);
    // Un corte atrasado en un día ya no dice nada del camino: mejor ninguno que uno que manda a dar la vuelta por nada.
    const vale = x && e.estado !== "sin-dato" && t - (x.hasta ?? 0) <= 6 * 60;
    return vale ? { ...e, cerrados: x.cerrados, aMedias: x.aMedias, obras: x.obras, sinLugar: x.sinLugar, paises: x.paises, lista: x.lista, aChile: x.aChile } : { ...e, estado: "sin-dato", dice: SIN_DATO.cortes, hasta: null, cerrados: 0, aMedias: 0, obras: 0, sinLugar: 0, paises: [], lista: [], aChile: [] };
}

export async function planeta(m: Memoria = memoria(), ahoraMs: () => number = Date.now): Promise<Planeta> {
    const nada = { dato: null, revisado: null, falla: false };
    const [sismos, graves, tsunami, fuego, cortes, paises, sol] = await Promise.all([m.sismos.leer(), m.graves.leer(), m.tsunami.leer(), m.fuego?.leer() ?? nada, m.cortes?.leer() ?? nada, m.paises?.leer() ?? nada, m.solar.leer(3000)]);
    const t = aMinuto(ahoraMs());
    const de = <T,>(l: Lectura<Hecho<T>>, edad: number, frase: string) => { const e = estadoDe(l, t, edad, frase); return { e, datos: e.estado === "sin-dato" ? null : l.dato!.datos }; };
    const [s, g, a] = [de(sismos, EDAD_MAX.sismos, SIN_DATO.sismos), de(graves, EDAD_MAX.eventos, SIN_DATO.eventos), de(tsunami, EDAD_MAX.tsunami, SIN_DATO.tsunami)];
    return {
        hecho: t,
        sismos: { ...s.e, lista: (s.datos?.lista ?? []).filter((x) => x.t >= t - SEMANA) },
        graves: { ...g.e, lista: g.datos ?? [] },
        // Un boletín vale mientras no vence, aunque el centro haya dejado de contestar.
        tsunami: { ...a.e, avisos: (a.datos ?? []).filter((x) => x.hasta >= t) },
        fuego: deFuego(fuego, t, paises.dato),
        cortes: deCortes(cortes, t),
        solar: deSolar(sol, t),
        ambiente: await ambienteDe(null, m, t),
    };
}
/** Sin dato los niveles van en cero, pero el estado lo dice y la página no los muestra. */
function deSolar(l: Lectura<Hecho<Solar>>, t: Minuto): SolarAhora {
    const e = estadoDe(l, t, 60, SIN_SOLAR);
    return { ...e, ...(e.estado === "sin-dato" ? { g: 0, r: 0, s: 0, manana: null } : l.dato!.datos) };
}
/** Dónde podría verse una aurora dentro de una hora. */
export async function aurora(m: Memoria = memoria(), ahoraMs: () => number = Date.now): Promise<Aurora> {
    const l = await m.aurora.leer(), e = estadoDe(l, aMinuto(ahoraMs()), 90, SIN_SOLAR);
    return { ...e, para: null, valores: null, ...(e.estado !== "sin-dato" && l.dato!.datos) };
}
/** Cuántos segundos puede guardarse la respuesta: poco si falta algo o hay un aviso de tsunami, para que el cambio se note luego. */
export function dura(d: Planeta, conFuego = !!memoria().fuego): number {
    const l = [d.sismos, d.graves, d.tsunami, ...(conFuego ? [d.fuego, d.cortes] : [])];
    if (l.some((x) => x.estado === "sin-dato")) return 15;
    return d.tsunami.avisos.length || l.some((x) => x.dice) ? 60 : 300;
}

/** Un cuadro de focos, comprimido. Solo se abren los dos paquetes que nombra el índice: una versión inventada no llega al disco. */
export async function cuadro(v: string, nombre: string, m: Memoria = memoria()): Promise<Uint8Array | null> {
    if (!m.fuego || !cuadroPosible(nombre)) return null;
    const i = (await m.fuego.leer()).dato;
    if (!i || (v !== i.v && v !== i.previa)) return null;
    let x = m.paquetes.get(v);
    if (!x) {
        for (const k of m.paquetes.keys()) if (k !== i.v && k !== i.previa) m.paquetes.delete(k);
        x = readFile(join(/* turbopackIgnore: true */ m.carpeta, archivoDe(v))).then(desempaca);
        // Si no está, no se busca de nuevo con cada pedido.
        x = x.catch((e: unknown) => { console.warn("[mapa] focos:", e instanceof Error ? e.message : "falla"); setTimeout(() => m.paquetes.delete(v), 15_000).unref(); return null; });
        m.paquetes.set(v, x);
    }
    return (await x)?.(nombre) ?? null;
}

const TRES_HORAS = 180;
/** Sirve mientras le quede futuro: un pronóstico que ya no llega a mañana no es un pronóstico. */
export async function tiempoMundo(m: Memoria = memoria(), ahoraMs: () => number = Date.now): Promise<TiempoPlaneta> {
    const d = (await m.tiempo?.leer())?.dato ?? null, t = aMinuto(ahoraMs());
    if (!d || t < d.corrida || t > d.horas.at(-1)! - 8 * TRES_HORAS) return { estado: "sin-dato", fuente: "", respaldo: false, hasta: null, dice: SIN_DATO.tiempo, tiempo: null };
    const viejo = t - d.corrida > EDAD_MAX.tiempo;
    return { estado: viejo ? "atrasada" : "al-dia", fuente: "GFS de la NOAA", respaldo: false, hasta: d.corrida, dice: viejo ? "El pronóstico nuevo no ha llegado: este es el anterior." : "", tiempo: d };
}
/** Una capa comprimida, o null si no está. El nombre se revisa antes de tocar el disco. */
export async function capaDeTiempo(v: string, archivo: string, m: Memoria = memoria()): Promise<Uint8Array | null> {
    if (!m.carpeta || !capaPosible(v, archivo)) return null;
    return readFile(join(/* turbopackIgnore: true */ m.carpeta, `tiempo-${v}`, archivo)).catch(() => null);
}
