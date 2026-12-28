import { join } from "node:path";
import type { Aire, Fuente, Hoy, Luz, Minuto, Rios, Sismos } from "../tipos";
import { alDia as aireAlDia, pedirAire } from "./aire";
import { armarHoy, pedirSatelite, SATELITES } from "./focos";
import { aMinuto } from "./hora";
import { pedirLuz } from "./luz";
import { pedir } from "./red";
import { Reserva, type Lectura } from "./reserva";
import { alDia as riosAlDia, pedirRios } from "./rios";
import { pedirSismos } from "./sismos";
import { Teselas } from "./teselas";
import { cabeceraDe, pedirTiempo, vientoEn, type Tiempo } from "./tiempo";

const MIN = 60_000;
function crear() {
    return {
        satelites: SATELITES.map((s) => new Reserva({ pedir: pedirSatelite(pedir, s.url), cadaMs: 20 * MIN, pausaMs: 3 * MIN })),
        tiempo: new Reserva<Tiempo>({ pedir: pedirTiempo(pedir), cadaMs: 10 * MIN, pausaMs: 3 * MIN }),
        sismos: new Reserva({ pedir: pedirSismos(pedir), cadaMs: 5 * MIN }),
        aire: new Reserva({ pedir: pedirAire(pedir), cadaMs: 15 * MIN, pausaMs: 3 * MIN }),
        luz: new Reserva({ pedir: pedirLuz(pedir), cadaMs: 10 * MIN, pausaMs: 2 * MIN }),
        rios: new Reserva({ pedir: pedirRios(pedir), cadaMs: 15 * MIN, pausaMs: 5 * MIN }),
        versiones: new Map<string, Tiempo>(),
        base: null as Promise<Teselas> | null,
    };
}
// Cada ruta puede venir en un paquete aparte: en globalThis comparten lo guardado y no piden dos veces lo mismo.
const global = globalThis as typeof globalThis & { __mapa?: ReturnType<typeof crear> };
const memoria = () => (global.__mapa ??= crear());

const ahora = () => aMinuto(Date.now());
const fuente = (l: Lectura<unknown>, visto: Minuto | null): Fuente => ({ visto, revisado: l.revisado === null ? null : aMinuto(l.revisado), falla: l.falla });
const masNuevo = (l: readonly { t: Minuto }[]) => l.reduce<Minuto | null>((m, x) => (m === null || x.t > m ? x.t : m), null);

async function leerTiempo() {
    const m = memoria(), l = await m.tiempo.leer();
    if (l.dato && !m.versiones.has(l.dato.v)) { m.versiones.set(l.dato.v, l.dato); if (m.versiones.size > 3) m.versiones.delete(m.versiones.keys().next().value!); }
    return l;
}
export async function hoy(): Promise<Hoy> {
    const [tiempo, ...satelites] = await Promise.all([leerTiempo(), ...memoria().satelites.map((s) => s.leer())]);
    return armarHoy(satelites, { fuente: fuente(tiempo, tiempo.dato && aMinuto(tiempo.dato.corrida)), en: vientoEn(tiempo.dato) }, ahora());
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
    const l = await memoria().sismos.leer(), t = ahora(), lista = (l.dato ?? []).filter((s) => s.t >= t - 7 * 1440); return { hecho: t, fuente: fuente(l, masNuevo(lista)), sismos: lista };
}
export async function aire(): Promise<Aire> {
    const l = await memoria().aire.leer(), t = ahora(), estaciones = aireAlDia(l.dato ?? [], t); return { hecho: t, fuente: fuente(l, masNuevo(estaciones.flatMap((e) => e.m))), estaciones };
}
export async function luz(): Promise<Luz> {
    const l = await memoria().luz.leer(), t = ahora(), d = l.dato && t - l.dato.t <= 1440 ? l.dato : null;
    return { hecho: t, fuente: { ...fuente(l, l.dato?.t ?? null), falla: l.falla || !d }, total: d?.total ?? 0, comunas: d?.comunas ?? [], sinUbicar: d?.sinUbicar ?? { nombres: 0, clientes: 0 } };
}
export async function rios(): Promise<Rios> {
    const l = await memoria().rios.leer(), t = ahora(), alertas = riosAlDia(l.dato ?? [], t); return { hecho: t, fuente: fuente(l, masNuevo(alertas)), alertas };
}
export function base(): Promise<Teselas> {
    const m = memoria();
    // El comentario evita que la compilación copie el archivo (55 MB) junto al servidor: ya va en public/.
    return (m.base ??= Teselas.abrir(join(/* turbopackIgnore: true */ process.cwd(), "public", "ia", "mapa", "chile-z11.pmtiles")).catch((e: unknown) => { m.base = null; throw e; }));
}
