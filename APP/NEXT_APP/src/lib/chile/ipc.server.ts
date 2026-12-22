import "server-only";
import { pedirTexto } from "@/modules/pulse/lib/red";
import { getCached, setCached } from "@/lib/redis";
import { crearLectorIndicadores, type Guardado } from "./lector-indicadores";
import { IPC_REFERENCIA, leerTablaSii, type SerieIpc } from "./ipc";

/** La serie del IPC con los meses que el SII haya publicado después de la tabla revisada. Se mira dos veces al día. */
const CLAVE = "ipc-cl:serie", DIA = 24 * 60 * 60_000;
async function cargar(): Promise<SerieIpc> {
    const anio = Number(new Date().toLocaleDateString("en-CA", { timeZone: "America/Santiago" }).slice(0, 4));
    // En enero la tabla del año nuevo parte vacía y diciembre recién aparece en la del anterior: se leen las dos.
    const paginas = await Promise.allSettled([anio - 1, anio].map(async (a) => leerTablaSii(await pedirTexto(`https://www.sii.cl/valores_y_fechas/utm/utm${a}.htm`, { plazo: 10_000, tipos: ["html"] }), a)));
    const nuevos = Object.assign({}, ...paginas.map((p) => (p.status === "fulfilled" ? p.value : {}))) as SerieIpc;
    if (!Object.keys(nuevos).length) throw new Error("el SII respondió sin la tabla del IPC");
    return { ...IPC_REFERENCIA, ...nuevos };
}
const lector = crearLectorIndicadores<SerieIpc>({
    cargar,
    guardar: (v) => setCached(CLAVE, v, (45 * DIA) / 1000),
    leerGuardado: () => getCached<Guardado<SerieIpc>>(CLAVE),
    frescoMs: DIA / 2, rancioMs: 45 * DIA, esperaMs: 1500, pausaTrasFalloMs: 10 * 60_000,
});
export const leerIpc = async (): Promise<SerieIpc> => (await lector()) ?? IPC_REFERENCIA;
