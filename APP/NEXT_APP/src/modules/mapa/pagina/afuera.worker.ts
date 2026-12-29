/** Deja una tesela de OpenFreeMap con lo que este mapa dibuja. Va en un hilo aparte: la del centro de Tokio toma un quinto de segundo en un teléfono. */
import { adelgaza } from "../adelgaza";
import { NIVEL_MAXIMO } from "../niveles";

const CUARTOS = [[0, 0], [1, 0], [0, 1], [1, 1]] as const;
export interface Encargo { id: number; z: number; b: ArrayBuffer }
/** Las calles y, en el último nivel, las casas en cuatro cuartos. Null: no se pudo leer. */
export interface Hecho { id: number; partes: Uint8Array<ArrayBuffer>[] | null }

const suelto = (u: Uint8Array): Uint8Array<ArrayBuffer> => new Uint8Array(u);
self.onmessage = ({ data }: MessageEvent<Encargo>) => {
    const { id, z } = data; let partes: Hecho["partes"] = null;
    try {
        const b = new Uint8Array(data.b);
        partes = [suelto(adelgaza(b, z, "openmaptiles")), ...(z === NIVEL_MAXIMO ? CUARTOS.map((q) => suelto(adelgaza(b, z, "openmaptiles", "casas", q))) : [])];
    } catch { /* Se contesta igual: quien espera decide. */ }
    (self as unknown as Worker).postMessage({ id, partes } satisfies Hecho, partes?.map((p) => p.buffer) ?? []);
};
