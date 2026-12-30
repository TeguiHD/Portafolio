/** Baja y abre los archivos de un lugar. Al servidor solo se le pide el cuadro de 4° (unos 400 km): el punto exacto no sale del equipo. */
import { abreGz } from "@/lib/abrir-gz";
import { abre, type Archivo } from "./lector/lector";
import { reune, type DelLugar } from "./reune";

export interface Version { base: string; reciente: string }
export type { DelLugar };

const guardados = new Map<string, Promise<Archivo>>();
/** Cada archivo se pide una vez. Si falla no se guarda la falla: se puede volver a intentar. */
export function archivo(ruta: string, v: string): Promise<Archivo> {
    const url = `/api/planeta/${ruta}?v=${v}`, ya = guardados.get(url);
    if (ya) return ya;
    const p = fetch(url).then(async (r) => { if (!r.ok) { await r.body?.cancel(); throw new Error(`${ruta} respondió ${r.status}`); } return abre(await abreGz(r)); });
    guardados.set(url, p); p.catch(() => guardados.delete(url));
    return p;
}
export const delLugar = (lat: number, lon: number, v: Version): Promise<DelLugar> => reune(lat, lon, (ruta) => archivo(ruta, ruta.startsWith("reciente/") ? v.reciente : v.base));
