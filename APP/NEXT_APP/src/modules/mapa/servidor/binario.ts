import { promisify } from "node:util";
import { brotliCompress, constants, gzip } from "node:zlib";
import type { Capa } from "../tipos";
import { PASOS, type Tiempo } from "./tiempo";

export const CODIFICACIONES = ["br", "gzip"] as const;
export type Codificacion = (typeof CODIFICACIONES)[number] | "";
const br = promisify(brotliCompress), gz = promisify(gzip);

/** Una capa a una hora, o a todas. Se comprime aquí, una vez por versión: el servidor de adelante no comprime binarios. */
export async function binarioDe(t: Tiempo, c: Capa, hora: number | null, cod: Codificacion): Promise<Buffer | null> {
    if (hora !== null && (hora < 0 || hora >= PASOS)) return null;
    const v = t.capas[c.k], n = t.malla.nx * t.malla.ny * c.canales, b = Buffer.from(v.buffer, v.byteOffset, v.byteLength), crudo = hora === null ? b : b.subarray(hora * n * c.octetos, (hora + 1) * n * c.octetos);
    if (!cod) return crudo;
    const k = `${c.k} ${hora} ${cod}`, ya = t.comprimidos.get(k); if (ya) return ya;
    const s = cod === "br" ? await br(crudo, { params: { [constants.BROTLI_PARAM_QUALITY]: 9, [constants.BROTLI_PARAM_SIZE_HINT]: crudo.length } }) : await gz(crudo, { level: 8 });
    t.comprimidos.set(k, s); return s;
}
