/** Qué pasa ahora en un país. Todo sale de lo que ya se baja para el mundo: mirar otro país no le pide nada más a ninguna fuente. */
import type { Cortes } from "../cortes/tipos-mundo";
import { estacionesDe } from "../pais/estaciones";
import { cajaDe, paisDe, paisesCerca, type Caja } from "../pais/paises";
import { cerradosPorPais } from "../pais/toma";
import { luzDe } from "../pais/electricidad";
import { deAyer } from "../pais/memoria";
import { EDAD_MAX, SIN_DATO } from "../planeta/capas";
import { nombrePais } from "../planeta/lugares";
import type { EstacionPais, Estado, PaisAhora } from "../planeta/tipos";
import type { Medido } from "../tipos";
import { ambienteDe } from "./ambiente";
import { aMinuto } from "./hora";
import { deCortes, deSismos, estadoDe, memoria, type Memoria } from "./planeta";
import type { Lectura } from "./reserva";

/** Un sismo mar adentro es de la costa más cercana, si está a menos de esto. Con la frontera al lado, se siente en los dos países. */
const CERCA_KM = 150, AL_LADO_KM = 50, DIA = 1440, SEMANA = 7 * DIA, SISMOS = 200, ESTACIONES = 150;
const nada = { dato: null, revisado: null, falla: false };
export const sinFuente = (pais: string) => `${pais} no publica sus cortes de ruta con permiso de uso: no sabemos si hay.`;

const vecinos = new Map<string, readonly string[]>();
/** De qué países es un sismo. Medir la distancia a una frontera cuesta, y el mismo sismo se mira muchas veces. */
function deQuienes(id: string, la: number, lo: number): readonly string[] {
    const k = `${id}/${la}/${lo}`; let v = vecinos.get(k);
    if (!v) { if (vecinos.size > 6000) vecinos.clear(); vecinos.set(k, (v = [paisDe(la, lo, CERCA_KM), ...paisesCerca(la, lo, AL_LADO_KM)])); }
    return v;
}
/** Descarta de una vez lo que queda lejos, antes de medir. */
function enCaja([o, s, e, n]: Caja, la: number, lo: number): boolean {
    const dy = CERCA_KM / 111, dx = dy / Math.max(0.2, Math.cos((la * Math.PI) / 180));
    return la >= s - dy && la <= n + dy && (o <= e ? lo >= o - dx && lo <= e + dx : lo >= o - dx || lo <= e + dx);
}

export async function paisAhora(iso: string, medidoEn: (k: ReadonlySet<string>) => Promise<Medido>, m: Memoria = memoria(), ahoraMs: () => number = Date.now): Promise<PaisAhora | null> {
    const caja = cajaDe(iso), nombre = nombrePais(iso);
    if (!caja || !nombre) return null;
    const suyas = estacionesDe(iso);
    const [viaje, sismos, graves, focos, indice, cortes, fotos, medido] = await Promise.all([m.viaje.leer(2000), m.sismos.leer(), m.graves.leer(), m.paises?.leer() ?? nada, m.fuego?.leer() ?? nada, m.cortes?.leer() ?? nada, m.ayer?.leer() ?? nada, medidoEn(new Set(suyas.map((e) => e[0])))]);
    const t = aMinuto(ahoraMs());

    const es = estadoDe(sismos, t, EDAD_MAX.sismos, SIN_DATO.sismos), l = es.estado === "sin-dato" ? [] : sismos.dato!.datos.sismos.filter((x) => x.t >= t - SEMANA && enCaja(caja, x.la, x.lo) && deQuienes(x.id, x.la, x.lo).includes(iso));
    const eg = estadoDe(graves, t, EDAD_MAX.eventos, SIN_DATO.eventos), g = eg.estado === "sin-dato" ? [] : graves.dato!.datos.filter((x) => x.paises?.includes(iso) || paisDe(x.la, x.lo, 30) === iso || (x.tipo === "sismo" && enCaja(caja, x.la, x.lo) && deQuienes(x.id, x.la, x.lo).includes(iso)));

    const f = focos.dato, suyo = f?.paises[iso];
    const ef = estadoDe({ ...focos, dato: f && { estado: "al-dia", fuente: indice.dato?.fuente ?? "NASA FIRMS", respaldo: indice.dato?.respaldo ?? false, hasta: f.hasta, dice: indice.dato?.faltan.length ? `No pudimos leer ${indice.dato.faltan.join(" ni ")}: pueden faltar focos.` : "" } }, t, EDAD_MAX.firms, SIN_DATO.focos), hay = ef.estado !== "sin-dato";

    const c = deCortes(cortes as Lectura<Cortes>, t), mira = c.paises.includes(iso.toLowerCase()), suyos = c.lista.filter((x) => x.pais === iso.toLowerCase());
    const ec: Estado = mira ? { estado: c.estado, fuente: c.fuente, respaldo: c.respaldo, hasta: c.hasta, dice: c.dice } : { estado: "sin-dato", fuente: "", respaldo: false, hasta: null, dice: c.estado === "sin-dato" ? c.dice : sinFuente(nombre) };

    const por = new Map(suyas.map((e) => [e[0], e]));
    return {
        hecho: t, iso, nombre, caja,
        fuego: { ...ef, total: hay ? (suyo?.n ?? 0) : 0, ayer: hay && f!.ayer !== null ? (suyo?.a ?? 0) : null, zonas: hay ? (suyo?.z ?? []) : [] },
        sismos: { ...es, dia: l.filter((x) => x.t > t - DIA).length, ayer: l.filter((x) => x.t <= t - DIA && x.t > t - 2 * DIA).length, lista: deSismos(l, -9).slice(0, SISMOS) },
        graves: { ...eg, lista: g },
        cortes: { ...ec, mira, cerrados: mira ? (cerradosPorPais({ paises: [], lista: suyos })[iso] ?? 0) : 0, ayer: mira ? (deAyer(fotos.dato, t)?.cortes?.[iso] ?? null) : null, lista: mira ? suyos : [] },
        medido: { fuente: medido.fuente, estaciones: medido.estaciones.map((x): EstacionPais => { const [, n, la, lo, , p] = por.get(x.k)!; return { ...x, n, la, lo, p }; }).sort((a, b) => b.p - a.p).slice(0, ESTACIONES) },
        ambiente: await ambienteDe(iso, m, t),
        viaje: { ...(viaje.dato ? { estado: "al-dia" as const, fuente: "CDC", hasta: viaje.dato.hasta } : { estado: "sin-dato" as const, fuente: "", hasta: null }), respaldo: false, dice: "", avisos: viaje.dato?.paises[iso] ?? [], casiTodos: viaje.dato?.casiTodos.map((a) => a.que) ?? [] },
        luzDe: luzDe(iso),
    };
}
