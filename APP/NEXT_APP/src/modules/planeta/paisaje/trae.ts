/** Baja y abre los archivos del mapa de cambios. Cada uno cubre 82 × 82 km: el punto exacto no sale del equipo. */
import { abreGz } from "@/lib/abrir-gz";
import { limpia, PESA, type Tesela } from "./celdas";

/** Cambia cuando se rehace el mapa, una vez al año. */
export const VERSION = "2025";
/** Abiertos pesan 0,8 MB cada uno. */
const GUARDA = 12;
const guardados = new Map<string, Promise<Tesela | null>>();

/** Null donde no hay mapa: el mar, las islas o el otro lado de la frontera. Si falla la red no se guarda la falla: se puede volver a intentar. */
export function trae(tesela: string): Promise<Tesela | null> {
    const ya = guardados.get(tesela);
    if (ya) { guardados.delete(tesela); guardados.set(tesela, ya); return ya; }
    const p = fetch(`/api/planeta/paisaje/${tesela}.gz?v=${VERSION}`).then(async (r) => {
        if (r.status === 404) return null;
        if (!r.ok) { await r.body?.cancel(); throw new Error(`${tesela} respondió ${r.status}`); }
        const t = await abreGz(r);
        if (t.length !== PESA) throw new Error(`${tesela} no mide lo que debe`);
        return limpia(t);
    });
    guardados.set(tesela, p); p.catch(() => { if (guardados.get(tesela) === p) guardados.delete(tesela); });
    if (guardados.size > GUARDA) guardados.delete(guardados.keys().next().value!);
    return p;
}
export async function traeTodas(teselas: readonly string[]): Promise<Map<string, Tesela | null>> { return new Map(await Promise.all(teselas.map(async (t) => [t, await trae(t)] as const))); }
