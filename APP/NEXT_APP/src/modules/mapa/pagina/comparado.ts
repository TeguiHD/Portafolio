/** Si algo subió o bajó. Siempre contra ayer a esta hora, y solo si esa hora se guardó: sin con qué comparar no hay flecha. */
import type { Medicion, Minuto } from "../tipos";
import { AIRE_ENTERA, num, sinEmsc, type Datos, type Indicador } from "./filas";
import { mp25 } from "./pinturas";

export interface Flecha {
    dif: number;
    /** Lo que va junto a la flecha: «47», «2°». */
    n: string;
    /** Rojo si creció algo que daña y verde si bajó. Un día más frío no es ni bueno ni malo. */
    tono: "mal" | "bien" | "igual";
    /** «47 menos que ayer a esta hora, que eran 54.» */
    dice: string;
}
export const CONTRA = "que ayer a esta hora";
export function cambio(hoy: number | null | undefined, ayer: number | null | undefined, { malo = true, sufijo = "" } = {}): Flecha | undefined {
    if (hoy === null || hoy === undefined || ayer === null || ayer === undefined) return undefined;
    const dif = Math.round(hoy) - Math.round(ayer), n = `${num(Math.abs(dif))}${sufijo}`;
    if (!dif) return { dif, n: "igual", tono: "igual", dice: `Igual ${CONTRA}.` };
    return { dif, n, tono: malo ? (dif > 0 ? "mal" : "bien") : "igual", dice: `${n} ${dif > 0 ? "más" : "menos"} ${CONTRA}, que ${Math.abs(Math.round(ayer)) === 1 ? "era" : "eran"} ${num(Math.round(ayer))}${sufijo}.` };
}

const DIA = 1440;
/** Los de las últimas 24 horas y los de las 24 anteriores. */
export const enDosDias = (l: readonly { t: Minuto }[], ahora: Minuto): [hoy: number, ayer: number] => [l.filter((x) => x.t > ahora - DIA).length, l.filter((x) => x.t <= ahora - DIA && x.t > ahora - 2 * DIA).length];

const mayor = (l: readonly (number | null | undefined)[]) => l.reduce<number | null>((m, x) => (typeof x === "number" && (m === null || x > m) ? x : m), null);
/** El extremo de hoy contra el de ayer, solo entre las estaciones que tienen los dos: si falta una, el máximo cambia sin que cambie el tiempo. */
export function delTiempo(l: readonly Medicion[], de: "c" | "v"): Flecha | undefined {
    const i = de === "c" ? 0 : 1, dos = l.filter((x) => x[de] !== null && typeof x.a?.[i] === "number");
    // Con menos de la mitad guardada ya no es el mismo mapa.
    if (dos.length * 2 < l.filter((x) => x[de] !== null).length) return undefined;
    return cambio(mayor(dos.map((x) => x[de])), mayor(dos.map((x) => x.a![i])), de === "c" ? { malo: false, sufijo: "°" } : {});
}

export function cambiosDeChile(d: Datos, ahora: Minuto, norma: number): Partial<Record<Indicador, Flecha>> {
    // Con la lista de hoy a medias, la diferencia con ayer sería la de las que faltan.
    const aire = d.aire?.ayer && d.aire.estaciones.filter(mp25).length >= AIRE_ENTERA && d.aire.estaciones.flatMap((e) => { const m = mp25(e), a = d.aire!.ayer![e.k]; return m && a !== undefined ? [[m.x, a] as const] : []; });
    const sismos = d.sismos && !sinEmsc(d.sismos) && enDosDias(d.sismos.sismos, ahora), medido = d.medido?.estaciones ?? [];
    return {
        fuego: cambio(d.hoy?.lugares.reduce((s, x) => s + x.f, 0), d.hoy?.ayer),
        sismos: sismos ? cambio(sismos[0], sismos[1]) : undefined,
        luz: cambio(d.luz?.total, d.luz?.ayer),
        rios: cambio(d.rios?.alertas.length, d.rios?.ayer),
        aire: aire && aire.length ? cambio(aire.filter(([h]) => h > norma).length, aire.filter(([, a]) => a > norma).length) : undefined,
        temperatura: d.futura ? undefined : delTiempo(medido, "c"),
        viento: d.futura ? undefined : delTiempo(medido, "v"),
    };
}
