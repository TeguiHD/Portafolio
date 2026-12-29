/** Aire, radiación y vertidos que miden otros países. Lo deja un paso aparte (scripts/mundo/ambiente.mts) en MUNDO_DIR y la web solo lo lee. */
import type { Minuto } from "../tipos";

export const ARCHIVO = "ambiente.json", GUARDADO = "ambiente-guardado.json", BASE = "ambiente-base.json";
export type Que = "aire" | "radiacion" | "vertidos";
export interface Lugar {
    k: string; /** Estación, o el agua que recibe el vertido. */ n: string; la: number; lo: number;
    /** País, por su ubicación y no por quién la mide: Francia tiene estaciones en Tokio. */ p: string;
    /** Polvo fino en µg/m³ o radiación en µSv/h. En un vertido, los minutos que lleva. */ x: number;
    /** Hora de la medición; en un vertido, cuándo lo informó el sensor. */ t: Minuto;
    /** Lo normal en ese lugar, si la red lo publica. */ b?: number;
    /** Lo que medía ayer a esta hora. */ a?: number;
    /** Quién lo mide: la clave de su fuente. */ f: string;
}
export interface Fuente {
    id: string; que: Que; /** Como pide ser nombrada. */ nombre: string; url: string; licencia: string;
    hasta: Minuto | null; /** Cuándo contestó bien por última vez. */ revisado: Minuto | null; falla: boolean;
    /** Solo en vertidos: cuántos sensores hay y cuántos están sin señal. */ sensores?: number; mudos?: number;
}
export interface Ambiente {
    hecho: Minuto; fuentes: Fuente[]; lugares: Record<Que, Lugar[]>;
    /** Lo de cada país ayer a esta hora: la radiación de la estación del medio y cuántos desagües vertían. Null si esa hora no se guardó. */
    ayer: { radiacion: Record<string, number>; vertidos: Record<string, number> } | null;
}
/** Pasado este tiempo una lectura ya no cuenta lo de ahora. */
export const EDAD: Readonly<Record<Que, number>> = { aire: 180, radiacion: 180, vertidos: 90 };

const QUE: readonly Que[] = ["aire", "radiacion", "vertidos"];
const lugar = (x: Lugar) => typeof x.k === "string" && typeof x.n === "string" && /^[A-Z]{2}$/.test(x.p) && Math.abs(x.la) <= 90 && Math.abs(x.lo) <= 180 && Number.isFinite(x.x) && x.x >= 0 && Number.isFinite(x.t);
export function leeAmbiente(s: string): Ambiente {
    const j = JSON.parse(s) as Ambiente;
    if (!Number.isFinite(j.hecho) || !Array.isArray(j.fuentes) || j.ayer === undefined || !QUE.every((q) => Array.isArray(j.lugares?.[q]) && j.lugares[q].every(lugar))) throw new Error("ambiente: archivo ilegible");
    return j;
}
