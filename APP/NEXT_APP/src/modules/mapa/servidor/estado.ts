import { join } from "node:path";
import type { Parte } from "../clases";
import type { Aire, Fuente, Hoy, Luz, Medicion, Medido, Minuto, Rios, Sismos } from "../tipos";
import { alDia as aireAlDia, pedirAire } from "./aire";
import { armarHoy, pedirSatelite, SATELITES } from "./focos";
import { aMinuto } from "./hora";
import { pedirLuz } from "./luz";
import { alDia as medidoAlDia, CONOCIDAS, pedirMedido } from "./medido";
import { deAyer } from "../pais/memoria";
import { ESTACIONES_MUNDO } from "../pais/estaciones";
import { memoria as delPlaneta } from "./planeta";
import { tesela as deMundo, type Entrega } from "./mundo";
import { recuerda } from "./recuerda";
import { pedir } from "./red";
import { Reserva, type Lectura } from "./reserva";
import { alDia as riosAlDia, pedirRios } from "./rios";
import { pedirSismos } from "./sismos";
import { leeMalla, personasCerca, type Malla } from "../mallas";
import { Teselas, type Forma } from "./teselas";
import { cabeceraDe, pedirTiempo, vientoEn, type Tiempo } from "./tiempo";

const MIN = 60_000;
/** A qué distancia se cuenta la gente. No es un radio de daño: es una medida pareja para poder comparar un evento con otro. */
export const CERCA_FUEGO_KM = 5, CERCA_SISMO_KM = 50;
function crear() {
    return {
        satelites: SATELITES.map((s) => new Reserva({ pedir: pedirSatelite(pedir, s.url), cadaMs: 20 * MIN, pausaMs: 3 * MIN })),
        tiempo: new Reserva<Tiempo>({ pedir: pedirTiempo(pedir), cadaMs: 10 * MIN, pausaMs: 3 * MIN }),
        sismos: new Reserva({ pedir: pedirSismos(pedir), cadaMs: 3 * MIN }),
        medido: new Reserva({ pedir: pedirMedido(pedir, new Set([...CONOCIDAS, ...ESTACIONES_MUNDO.map((e) => e[0])])), cadaMs: 5 * MIN }),
        aire: new Reserva({ pedir: pedirAire(pedir), cadaMs: 15 * MIN, pausaMs: 3 * MIN }),
        luz: new Reserva({ pedir: pedirLuz(pedir), cadaMs: 10 * MIN, pausaMs: 2 * MIN }),
        rios: new Reserva({ pedir: pedirRios(pedir), cadaMs: 15 * MIN, pausaMs: 5 * MIN }),
        versiones: new Map<string, Tiempo>(),
        archivos: new Map<string, Promise<Teselas>>(),
        gente: new Map<string, Malla | null>(),
    };
}
// Cada ruta puede venir en un paquete aparte: en globalThis comparten lo guardado y no piden dos veces lo mismo.
const global = globalThis as typeof globalThis & { __mapa?: ReturnType<typeof crear> };
const memoria = () => (global.__mapa ??= crear());

const ahora = () => aMinuto(Date.now());
/** Cómo estaba todo ayer a esta hora. Null si esa hora no se guardó. */
export const ayer = async (t: Minuto) => deAyer((await delPlaneta().ayer?.leer())?.dato ?? null, t);
const fuente = (l: Lectura<unknown>, visto: Minuto | null): Fuente => ({ visto, revisado: l.revisado === null ? null : aMinuto(l.revisado), falla: l.falla });
const masNuevo = (l: readonly { t: Minuto }[]) => l.reduce<Minuto | null>((m, x) => (m === null || x.t > m ? x.t : m), null);

async function leerTiempo() {
    const m = memoria(), l = await m.tiempo.leer();
    if (l.dato && !m.versiones.has(l.dato.v)) { m.versiones.set(l.dato.v, l.dato); if (m.versiones.size > 3) m.versiones.delete(m.versiones.keys().next().value!); }
    return l;
}
export async function hoy(): Promise<Hoy> {
    const [tiempo, ...satelites] = await Promise.all([leerTiempo(), ...memoria().satelites.map((s) => s.leer())]);
    const h = armarHoy(satelites, { fuente: fuente(tiempo, tiempo.dato && aMinuto(tiempo.dato.corrida)), en: vientoEn(tiempo.dato) }, ahora());
    return { ...h, lugares: await Promise.all(h.lugares.map(async (l) => ({ ...l, g: await genteCerca(l.la, l.lo, CERCA_FUEGO_KM) }))) };
}
export async function tiempo() {
    const l = await leerTiempo(); return l.dato ? cabeceraDe(l.dato, ahora(), fuente(l, aMinuto(l.dato.corrida))) : null;
}
/** La versión que nombra la cabecera, aunque ya haya otra más nueva: quien la leyó hace unos minutos todavía puede pedir sus capas. */
export async function tiempoDe(v: string): Promise<Tiempo | null> {
    const ya = memoria().versiones.get(v); if (ya) return ya;
    await leerTiempo(); return memoria().versiones.get(v) ?? null;
}
export async function sismos(): Promise<Sismos> {
    const l = await memoria().sismos.leer(), t = ahora(), lista = (l.dato?.l ?? []).filter((s) => s.t >= t - 7 * 1440); return { hecho: t, fuente: fuente(l, masNuevo(lista)), emsc: l.dato?.emsc ?? null, sismos: await Promise.all(lista.map(async (x) => ({ ...x, g: await genteCerca(x.la, x.lo, CERCA_SISMO_KM) }))) };
}
export async function aire(): Promise<Aire> {
    const l = await memoria().aire.leer(), t = ahora(), estaciones = aireAlDia(l.dato ?? [], t); return { hecho: t, fuente: fuente(l, masNuevo(estaciones.flatMap((e) => e.m))), estaciones, ayer: (await ayer(t))?.aire ?? null };
}
export async function luz(): Promise<Luz> {
    const l = await memoria().luz.leer(), t = ahora(), d = l.dato && t - l.dato.t <= 1440 ? l.dato : null;
    return { hecho: t, fuente: { ...fuente(l, l.dato?.t ?? null), falla: l.falla || !d }, total: d?.total ?? 0, ayer: d?.ayer ?? null, comunas: d?.comunas ?? [], sinUbicar: d?.sinUbicar ?? { nombres: 0, clientes: 0 } };
}
export async function rios(): Promise<Rios> {
    const l = await memoria().rios.leer(), t = ahora(), alertas = riosAlDia(l.dato ?? [], t); return { hecho: t, fuente: fuente(l, masNuevo(alertas)), alertas, ayer: (await ayer(t))?.rios ?? null };
}
/** Lo que miden ahora esos aeropuertos, con lo que medían ayer a esta hora si se guardó. */
export async function medidoEn(claves: ReadonlySet<string>): Promise<Medido> {
    const l = await memoria().medido.leer(), t = ahora(), de = (await ayer(t))?.medido, estaciones = medidoAlDia(l.dato ?? [], t).filter((x) => claves.has(x.k)).map((x): Medicion => { const a = de?.[x.k]; return a ? { ...x, a } : x; });
    return { hecho: t, fuente: fuente(l, masNuevo(estaciones)), estaciones };
}
export const medido = (): Promise<Medido> => medidoEn(CONOCIDAS);
/** Los archivos de teselas que se entregan. Los demás nombres no existen: lo que llega en la dirección nunca se junta con una ruta. */
export const ARCHIVOS: Readonly<Record<string, Forma>> = { "chile-z11": "vector", mundo: "vector", chile: "vector", casas: "vector", sombra: "png", pendiente: "png", arboles: "png", gente: "png", personas: "png", altura: "png", tsunami: "vector", protegidas: "vector" };
/** El mapa hasta la calle pesa 300 MB y va en un volumen aparte, no en la imagen: MAPA_DATOS dice dónde. */
const EN_VOLUMEN = new Set(["mundo", "chile", "casas"]);
export function archivo(n: string): Promise<Teselas> {
    const m = memoria(), forma = Object.hasOwn(ARCHIVOS, n) ? ARCHIVOS[n] : undefined;
    if (!forma) return Promise.reject(new Error("archivo desconocido"));
    let a = m.archivos.get(n);
    if (!a) {
        // El comentario evita que la compilación copie los archivos (150 MB) junto al servidor: ya van en public/.
        const carpeta = (EN_VOLUMEN.has(n) && process.env.MAPA_DATOS) || join(/* turbopackIgnore: true */ process.cwd(), "public", "ia", "mapa");
        a = Teselas.abrir(join(/* turbopackIgnore: true */ carpeta, `${n}.pmtiles`), forma);
        // Si no está, no se vuelve a buscar con cada tesela: el volumen puede montarse después.
        m.archivos.set(n, a); a.catch(() => setTimeout(() => m.archivos.delete(n), 15_000).unref());
    }
    return a;
}
export const base = () => archivo("chile-z11");
/** Las calles y los edificios, de los archivos propios: Chile hasta la calle y el mundo de lejos. */
export const calles = (parte: Parte, z: number, x: number, y: number): Promise<Entrega> => deMundo({ mundo: () => archivo("mundo"), chile: () => archivo("chile"), casas: () => archivo("casas") }, parte, z, x, y);
/** Pide todas las fuentes de una vez. Se llama al partir el servidor: sin esto, la primera visita después de cada despliegue veía las filas vacías. */
export const despierta = () => Promise.allSettled([hoy(), sismos(), aire(), luz(), rios(), medido()]);

const MALLAS_GUARDADAS = 200;
/**
 * Cuántas personas viven a menos de `km`. Null si no se sabe: nunca un cero por un archivo que falta.
 * Se cuenta una vez por punto: la cuenta recorre miles de celdas y las rutas son públicas. Repetirla en cada visita (300 ms con los 138 sismos
 * de la peor semana) dejaba todo el sitio esperando justo después de un terremoto.
 */
export const genteCerca = recuerda(async (la: number, lo: number, km: number): Promise<number | null> => {
    const m = memoria().gente;
    try {
        const t = await archivo("personas"), n = await personasCerca(async (z, x, y) => {
            const k = `${x}/${y}`, ya = m.get(k);
            if (ya !== undefined) return ya;
            const b = await t.tesela(z, x, y), v = b ? await leeMalla(b) : null;
            if (m.size >= MALLAS_GUARDADAS) m.delete(m.keys().next().value!);
            m.set(k, v); return v;
        }, la, lo, km);
        return n === null ? null : Math.round(n);
    } catch (e) { console.error("[mapa] gente:", e instanceof Error ? e.message : "falla"); return null; }
}, 3000);
