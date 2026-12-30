import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { INICIO, NOMBRE_INICIO } from "./enlace";
import type { Indice } from "./lector/csv";
import { abre } from "./lector/lector";
import { enChile } from "./lugares";
import { renglon, respuesta } from "./resumen";
import { reune } from "./reune";
import { dice, laQueSirve, tirasDe } from "./tiras";
import type { Version } from "./trae";

const CARPETA = process.env.PLANETA_DIR ?? join(/* turbopackIgnore: true */ process.cwd(), "public", "planeta", "datos");
let hecha: { v: string; frase: Promise<string> } | null = null;

/**
 * Lo que la página dice del lugar con que abre, ya escrito: quien entra lo lee sin esperar tres descargas. Sale de los mismos archivos
 * y la misma cuenta que en el navegador, y se rehace cuando cambian los datos. Vacía si no se pueden leer: la página la escribe después.
 */
export async function primeraFrase(carpeta = CARPETA): Promise<string> {
    try {
        const indice = JSON.parse(await readFile(join(carpeta, "indice.json"), "utf8")) as Indice & Version, v = `${carpeta} ${indice.base} ${indice.reciente}`;
        if (hecha?.v !== v) hecha = { v, frase: escribe(indice, carpeta) };
        return await hecha.frase;
    } catch { hecha = null; return ""; }
}
async function escribe(indice: Indice, carpeta: string): Promise<string> {
    const { en, antes, despues } = INICIO, { lat, lon } = en!;
    const d = await reune(lat, lon, async (ruta) => abre(new Uint8Array(gunzipSync(await readFile(join(carpeta, ruta))))));
    const tiras = tirasDe(lat, lon, d.lugar, d.reciente, d.vecino, indice.cierre).map((t) => laQueSirve(t, antes, despues));
    const dichos = tiras.map((t) => dice(t, antes, despues, indice, lat, lon, enChile(lat, lon)));
    return respuesta(NOMBRE_INICIO, tiras.map((t, i) => renglon(t, dichos[i]!)), tiras, dichos, antes);
}
