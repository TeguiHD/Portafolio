import "server-only";
import { leerIndicadores } from "./indicadores.server";
import { leerIpc } from "./ipc.server";
import type { DatosDelDia } from "./datos-dia";

const CON_INDICADORES = new Set(["uf-utm", "sueldo-liquido", "finiquito", "credito-hipotecario", "entender-carta"]), CON_IPC = new Set(["reajuste-ipc"]);

/** Lo que una herramienta chilena necesita del servidor: la página, el modo escritorio y la versión insertable piden lo mismo. */
export async function datosDelDia(slug: string): Promise<DatosDelDia> {
    const [indicadores, ipc] = await Promise.all([CON_INDICADORES.has(slug) ? leerIndicadores() : null, CON_IPC.has(slug) ? leerIpc() : null]);
    return { hoy: new Date().toLocaleDateString("en-CA", { timeZone: "America/Santiago" }), indicadores, ipc };
}
