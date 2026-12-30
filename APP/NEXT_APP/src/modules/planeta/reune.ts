/** Qué archivos hacen falta para un lugar, sin importar quién los trae: el navegador por la red o el servidor desde su carpeta. */
import { anual, tesela, vecinas, type Archivo } from "./lector/lector";

export interface DelLugar { lugar: Archivo; reciente: Archivo | null; vecino: Archivo | null }

export async function reune(lat: number, lon: number, trae: (ruta: string) => Promise<Archivo>): Promise<DelLugar> {
    const k = tesela(lat, lon), [lugar, reciente] = await Promise.all([trae(`lugar/${k}.gz`), trae(`reciente/${k}.gz`).catch(() => null)]);
    // En la costa el agua por satélite puede estar en el cuadro del lado.
    const otra = anual("agua", lat, lon, lugar, reciente) ? undefined : vecinas(lat, lon)[0];
    return { lugar, reciente, vecino: otra ? await trae(`lugar/${otra}.gz`).catch(() => null) : null };
}
