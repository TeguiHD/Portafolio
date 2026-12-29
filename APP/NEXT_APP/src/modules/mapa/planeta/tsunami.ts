/**
 * Tsunami, según los dos centros de alerta de Estados Unidos (tsunami.gov): el del Pacífico y el de Alaska. Para Chile manda siempre el SHOA y
 * SENAPRED: esto solo dice que hay un boletín y de quién es. Publican también boletines que dicen «no hay peligro»: esos no son avisos.
 */
import { leerCap, type Aviso } from "./cap";
import { aMinuto, pedirTexto, type Lectura, type Pedir } from "./comun";
export const CENTROS = [{ id: "ptwc", url: "https://www.tsunami.gov/events/xml/PHEBCAP.xml", nombre: "Centro de Alerta de Tsunamis del Pacífico (PTWC)" }, { id: "ntwc", url: "https://www.tsunami.gov/events/xml/PAAQCAP.xml", nombre: "Centro Nacional de Alerta de Tsunamis de Estados Unidos (NTWC)" }] as const;
export interface Boletin { centro: string; /** El último boletín del centro, aunque ya no valga: demuestra que la fuente está viva. */ ultimo: number; avisos: Aviso[] }
/** El archivo siempre trae el último boletín, a veces de hace días. Vale mientras no vence; pasado eso es historia. */
export function leerBoletin(xml: string, nombre: string, ahora: number): Boletin {
    const enviado = /<sent>\s*([^<]+?)\s*<\/sent>/.exec(xml)?.[1], ultimo = enviado ? Date.parse(enviado) : NaN; if (!Number.isFinite(ultimo)) throw new Error("tsunami: boletín sin hora");
    return { centro: nombre, ultimo: aMinuto(ultimo), avisos: leerCap(xml, { pais: "US", nombre }, ahora).avisos.filter((a) => !/information|cancel/i.test(a.evento)) };
}
export const pedirTsunami = (p: Pedir, ahora = Date.now) => async (): Promise<Lectura<Boletin[]>> => {
    const t = ahora(), r = await Promise.allSettled(CENTROS.map(async (c) => leerBoletin(await pedirTexto(p, c.url, { maxBytes: 1_000_000, plazo: 15_000 }), c.nombre, t))), b = r.flatMap((x) => x.status === "fulfilled" ? [x.value] : []);
    if (!b.length) throw (r[0] as PromiseRejectedResult).reason; return { fuente: "tsunami-gov", hasta: aMinuto(t), datos: b };
};
export const fraseDeTsunami = (b: readonly Boletin[]) => { const a = b.flatMap((x) => x.avisos)[0]; return a ? `Hay un boletín de tsunami vigente de ${a.de}. En Chile, sigue al SHOA y a SENAPRED.` : b.length < CENTROS.length ? "Solo contestó uno de los dos centros de tsunami. En Chile, consulta al SHOA." : "Sin avisos de tsunami de los centros del Pacífico y de Alaska."; };
