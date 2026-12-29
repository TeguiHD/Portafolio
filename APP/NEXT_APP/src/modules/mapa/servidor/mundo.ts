/**
 * De dónde sale cada tesela del mapa: el mundo de lejos y Chile hasta la calle, de archivos propios; las calles del resto, de afuera.
 * Los archivos de Chile pesan cientos de megas y van en un volumen aparte (MAPA_DATOS).
 *
 * Lo de afuera está detrás de un interruptor (MAPA_CALLES_AFUERA). Apagado, el mundo llega hasta el nivel 7 y de más cerca se agranda; Chile sigue
 * hasta la calle. Lo que falta nunca se entrega como vacío: quien mira creería que ahí no hay nada.
 */
import type { Parte } from "../clases";
import type { Ajenas } from "./ajenas";
import type { Teselas } from "./teselas";
import { NIVEL_CASAS, NIVEL_MAXIMO, NIVEL_MUNDO } from "../niveles";

export interface Origenes { mundo: () => Promise<Teselas>; chile: () => Promise<Teselas>; casas: () => Promise<Teselas>; /** Null: apagado. */ ajenas: Ajenas | null }
/**
 * `null`: fuera de la cuadrícula. `falla`: no se pudo ahora. `no-hay`: aquí no se tiene tan de cerca. `vacia`: la fuente dice que ahí no hay nada.
 * `ajena`: viene de OpenFreeMap, y hay que decirlo en el mapa.
 */
export type Entrega = { gz: Buffer; ajena: boolean } | "falla" | "no-hay" | "vacia" | null;

/** Un archivo que falta se avisa una vez por minuto y no en cada tesela. */
const avisado = new Map<string, number>();
const avisa = (m: string) => { const t = Date.now(); if (t - (avisado.get(m) ?? 0) < 60_000) return; if (avisado.size > 50) avisado.clear(); avisado.set(m, t); console.error("[mapa] archivo:", m); };
/** Un archivo que no abre es una falla, no un lugar sin mapa. */
const guardado = async (abre: () => Promise<Teselas>, z: number, x: number, y: number): Promise<Exclude<Entrega, "vacia" | null>> => {
    try { const gz = await (await abre()).tesela(z, x, y); return gz ? { gz, ajena: false } : "no-hay"; } catch (e) { avisa(e instanceof Error ? e.message : "falla"); return "falla"; }
};

/** `quien` pide, solo para repartir el cupo de lo de afuera: no se guarda ni sale de aquí. */
export async function tesela(o: Origenes, parte: Parte, z: number, x: number, y: number, quien?: string): Promise<Entrega> {
    const n = 2 ** z;
    if (![z, x, y].every(Number.isSafeInteger) || z < 0 || (parte === "casas" ? z !== NIVEL_CASAS : z > NIVEL_MAXIMO) || x < 0 || y < 0 || x >= n || y >= n) return null;
    // El mundo de lejos está completo: si ahí falta una, el archivo está mal.
    if (z <= NIVEL_MUNDO) { const t = await guardado(o.mundo, z, x, y); return t === "no-hay" ? "falla" : t; }
    const propia = await guardado(parte === "casas" ? o.casas : o.chile, z, x, y);
    if (typeof propia === "object" || !o.ajenas) return propia;
    const r = await o.ajenas.tesela(parte, z, x, y, quien);
    return r === "vacia" ? r : r ? { gz: r, ajena: true } : "falla";
}
