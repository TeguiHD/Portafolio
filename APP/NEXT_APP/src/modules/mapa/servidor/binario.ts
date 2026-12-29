import { promisify } from "node:util";
import { gzip } from "node:zlib";
import type { Capa } from "../tipos";
import { PASOS, type Tiempo } from "./tiempo";

const gz = promisify(gzip);

/**
 * Una capa a una hora, o a todas, en un .gz que abre la página. Se comprime aquí, una vez por versión: el servidor de adelante no
 * comprime binarios, y Next quita Content-Encoding de lo que responde una ruta, así que el navegador no lo abriría solo.
 */
export async function binarioDe(t: Tiempo, c: Capa, hora: number | null): Promise<Buffer | null> {
    if (hora !== null && (hora < 0 || hora >= PASOS)) return null;
    const k = `${c.k} ${hora}`, ya = t.comprimidos.get(k); if (ya) return ya;
    const v = t.capas[c.k], n = t.malla.nx * t.malla.ny * c.canales, b = Buffer.from(v.buffer, v.byteOffset, v.byteLength);
    const s = await gz(hora === null ? b : b.subarray(hora * n * c.octetos, (hora + 1) * n * c.octetos), { level: 9 });
    t.comprimidos.set(k, s); return s;
}
