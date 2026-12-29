/**
 * De dónde sale cada tesela del mapa: el mundo de lejos y Chile hasta la calle, de archivos propios. Los de Chile pesan cientos de megas y van en
 * un volumen aparte (MAPA_DATOS). Las calles del resto no pasan por aquí: las pide el navegador de quien las quiere ver (pagina/afuera.ts).
 *
 * Lo que falta nunca se entrega como vacío: quien mira creería que ahí no hay nada.
 */
import type { Parte } from "../clases";
import type { Teselas } from "./teselas";
import { NIVEL_CASAS, NIVEL_MAXIMO, NIVEL_MUNDO } from "../niveles";

export interface Origenes { mundo: () => Promise<Teselas>; chile: () => Promise<Teselas>; casas: () => Promise<Teselas> }
/**
 * `null`: fuera de la cuadrícula. `falla`: no se pudo ahora. `no-hay`: aquí no se tiene tan de cerca.
 */
export type Entrega = Buffer | "falla" | "no-hay" | null;

/** Un archivo que falta se avisa una vez por minuto y no en cada tesela. */
const avisado = new Map<string, number>();
const avisa = (m: string) => { const t = Date.now(); if (t - (avisado.get(m) ?? 0) < 60_000) return; if (avisado.size > 50) avisado.clear(); avisado.set(m, t); console.error("[mapa] archivo:", m); };
/** Un archivo que no abre es una falla, no un lugar sin mapa. */
const guardado = async (abre: () => Promise<Teselas>, z: number, x: number, y: number): Promise<Exclude<Entrega, null>> => {
    try { return (await (await abre()).tesela(z, x, y)) ?? "no-hay"; } catch (e) { avisa(e instanceof Error ? e.message : "falla"); return "falla"; }
};

export async function tesela(o: Origenes, parte: Parte, z: number, x: number, y: number): Promise<Entrega> {
    const n = 2 ** z;
    if (![z, x, y].every(Number.isSafeInteger) || z < 0 || (parte === "casas" ? z !== NIVEL_CASAS : z > NIVEL_MAXIMO) || x < 0 || y < 0 || x >= n || y >= n) return null;
    // El mundo de lejos está completo: si ahí falta una, el archivo está mal.
    if (z <= NIVEL_MUNDO) { const t = await guardado(o.mundo, z, x, y); return t === "no-hay" ? "falla" : t; }
    return guardado(parte === "casas" ? o.casas : o.chile, z, x, y);
}
