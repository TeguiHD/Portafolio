/**
 * Cada capa del mundo con su fuente principal, su respaldo, cuántos minutos puede tener el dato y qué se dice si no hay ninguno. Los minutos
 * salen de una regla escrita antes de medir: tres veces el ritmo de la fuente o su atraso medido más un ciclo, el mayor de los dos.
 */
import { SIN_CORTES } from "../cortes/tipos-mundo";
import { conRespaldo, type Capa, type Pedir } from "./comun";
import { juntar, pedirEonet, pedirGdacs, type Evento } from "./eventos";
import { completar, FIRMS, Focos, pedirFirms } from "./focos";
import { pedirSismos, SIN_NUEVOS, sismosImposibles, type Sismo, type SismosMundo } from "./sismos";
import { CENTROS, pedirTsunami, type Boletin } from "./tsunami";

export const EDAD_MAX = { sismos: SIN_NUEVOS, firms: 6 * 60, efire: 90, eventos: 30, tsunami: 30, cortes: 60, /** Hay una corrida cada 6 horas y sale 5 después: hasta 12 es lo normal. */ tiempo: 14 * 60 } as const;
export const SIN_DATO = {
    sismos: "Ahora no pudimos leer ningún catálogo de sismos del mundo.",
    focos: "Ahora no pudimos leer los satélites que ven fuego. Que el mapa esté vacío no significa que no haya incendios.",
    eventos: "Ahora no pudimos armar la lista de lo más grave.",
    cortes: SIN_CORTES,
    tsunami: "Ahora no contestan los centros de tsunami. En Chile, consulta al SHOA.",
    tiempo: "Ahora no tenemos el pronóstico del mundo.",
} as const;
type Reloj = () => number;

export const capaSismos = (p: Pedir, ahora: Reloj = Date.now): Promise<Capa<SismosMundo>> =>
    conRespaldo("sismos", [{ fuente: "usgs+emsc", nombre: "USGS y EMSC", edadMax: EDAD_MAX.sismos, pide: pedirSismos(p, ahora), imposible: sismosImposibles }], { sinDato: SIN_DATO.sismos }, ahora);

export const capaTsunami = (p: Pedir, ahora: Reloj = Date.now): Promise<Capa<Boletin[]>> =>
    conRespaldo("tsunami", [{ fuente: "tsunami-gov", nombre: CENTROS.map((c) => c.nombre).join(" y "), edadMax: EDAD_MAX.tsunami, pide: pedirTsunami(p, ahora) }], { sinDato: SIN_DATO.tsunami }, ahora);

/** Lo más grave del planeta. Con GDACS, su nivel; sin él, la misma lista con los sismos ya leídos y los ciclones de EONET. */
export function capaEventos(p: Pedir, sismos: readonly Sismo[] | null, ahora: Reloj = Date.now): Promise<Capa<Evento[]>> {
    const abiertos = pedirEonet(p, ahora)().then((l) => l.datos, () => null);
    return conRespaldo<Evento[]>("eventos", [
        { fuente: "gdacs", nombre: "GDACS", edadMax: EDAD_MAX.eventos, pide: async () => { const g = await pedirGdacs(p, ahora)(); return { ...g, datos: juntar(g.datos, sismos ?? [], await abiertos ?? [], ahora()) }; } },
        { fuente: "usgs+eonet", nombre: "USGS y NASA EONET", edadMax: EDAD_MAX.eventos, pide: async () => { const e = await abiertos; if (!e || !sismos) throw new Error("faltan sismos o ciclones"); return { fuente: "usgs+eonet", hasta: Math.floor(ahora() / 60_000), datos: juntar(null, sismos, e, ahora()) }; } },
    ], { sinDato: SIN_DATO.eventos }, ahora);
}

/** Ningún día del año baja de decenas de miles: menos de mil es una respuesta cortada. */
const pocos = (f: Focos) => (f.n < 1000 ? `solo ${f.n} focos en el mundo` : null);
/** `noaa` es lo que el recolector ya juntó de la NOAA en las últimas 24 horas, pasada por pasada. Con FIRMS caída, queda solo eso. */
export const capaFocos = (firms: () => Promise<Focos>, noaa: Focos, ahora: Reloj = Date.now): Promise<Capa<Focos>> =>
    conRespaldo<Focos>("focos", [
        { fuente: "firms", nombre: "NASA FIRMS", edadMax: EDAD_MAX.firms, imposible: pocos, pide: async () => { const f = await firms(), datos = completar(f, noaa); return { fuente: "firms", hasta: f.masNuevo, datos }; } },
        { fuente: "efire", nombre: "NOAA", edadMax: EDAD_MAX.efire, imposible: pocos, pide: async () => ({ fuente: "efire", hasta: noaa.masNuevo, datos: noaa }) },
    ], { sinDato: SIN_DATO.focos }, ahora);
export { FIRMS, pedirFirms };
