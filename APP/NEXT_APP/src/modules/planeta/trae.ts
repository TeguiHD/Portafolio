/** Baja y abre los archivos de un lugar. Al servidor solo se le pide el cuadro de 4° (unos 400 km): el punto exacto no sale del equipo. */
import { abreGz } from "@/lib/abrir-gz";
import { abre, anual, tesela, vecinas, type Archivo } from "./lector/lector";

export interface Version { base: string; reciente: string }
export interface DelLugar { lugar: Archivo; reciente: Archivo | null; vecino: Archivo | null }

const guardados = new Map<string, Promise<Archivo>>();
/** Cada archivo se pide una vez. Si falla no se guarda la falla: se puede volver a intentar. */
export function archivo(ruta: string, v: string): Promise<Archivo> {
    const url = `/api/planeta/${ruta}?v=${v}`, ya = guardados.get(url);
    if (ya) return ya;
    const p = fetch(url).then(async (r) => { if (!r.ok) { await r.body?.cancel(); throw new Error(`${ruta} respondió ${r.status}`); } return abre(await abreGz(r)); });
    guardados.set(url, p); p.catch(() => guardados.delete(url));
    return p;
}
export async function delLugar(lat: number, lon: number, v: Version): Promise<DelLugar> {
    const k = tesela(lat, lon), [lugar, reciente] = await Promise.all([archivo(`lugar/${k}.gz`, v.base), archivo(`reciente/${k}.gz`, v.reciente).catch(() => null)]);
    // En la costa el agua por satélite puede estar en el cuadro del lado.
    const otra = anual("agua", lat, lon, lugar, reciente) ? undefined : vecinas(lat, lon)[0];
    return { lugar, reciente, vecino: otra ? await archivo(`lugar/${otra}.gz`, v.base).catch(() => null) : null };
}
