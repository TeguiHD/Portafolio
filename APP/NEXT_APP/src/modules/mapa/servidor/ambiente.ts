/** Aire, radiación y vertidos: los deja listos un paso aparte (scripts/mundo/ambiente.mts). Mirarlos no le pide nada a ninguna red. */
import { lecturas, QUE, resumen, type Lecturas, type Resumen } from "../ambiente/resumen";
import type { Ambiente, Que } from "../ambiente/tipos";
import type { Minuto } from "../tipos";
import { aMinuto } from "./hora";
import { memoria, type Memoria } from "./planeta";

/** Si el paso que los baja se detuvo hace más de esto, lo guardado ya no cuenta lo de ahora. */
const PARADO = 120;
const vigente = async (m: Memoria, t: Minuto): Promise<Ambiente | null> => { const x = (await m.ambiente?.leer())?.dato ?? null; return x && t - x.hecho <= PARADO ? x : null; };
export type DeAmbiente = Partial<Record<Que, Resumen>>;
export async function ambienteDe(iso: string | null, m: Memoria, t: Minuto): Promise<DeAmbiente> {
    const x = await vigente(m, t);
    return !x ? {} : Object.fromEntries(QUE.flatMap((q) => { const r = resumen(x, q, iso, t); return r ? [[q, r]] : []; }));
}
export async function leeLecturas(que: string, m: Memoria = memoria(), ahoraMs: () => number = Date.now): Promise<Lecturas | null> {
    const t = aMinuto(ahoraMs()), x = (QUE as readonly string[]).includes(que) ? await vigente(m, t) : null;
    return x && lecturas(x, que as Que, t);
}
