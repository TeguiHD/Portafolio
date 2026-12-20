import type { IdAlarma, Mundo } from "./planta";
import { alarmaVisible, caudales } from "./planta";

export const ALARMAS: Record<IdAlarma, { nombre: string; revisar: string }> = {
    "nivel-alto": { nombre: "Nivel alto", revisar: "Revisa la entrada y la descarga" },
    "nivel-bajo": { nombre: "Nivel bajo", revisar: "Revisa la alimentación y si hay pérdidas" },
    "falla-bomba": { nombre: "Falla de bomba", revisar: "Se le ordenó andar y no anda" },
    "falla-valvula": { nombre: "Falla de válvula", revisar: "No está en la posición que se le ordenó" },
};
const uno = new Intl.NumberFormat("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const litros = (x: number) => `${uno.format(x)} L/s`;
export const segundos = (ms: number) => `${new Intl.NumberFormat("es-CL", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(ms / 1000)} s`;
export const porciento = (x: number) => `${Math.round(x)} %`;
export const posicion = (apertura: number) => (apertura > 0.995 ? "Abierta" : apertura < 0.005 ? "Cerrada" : `${Math.round(apertura * 100)} % abierta`);
/** La pantalla en palabras, para quien no la ve. */
export function enPalabras(m: Mundo): string {
    const q = caudales(m.planta), a = alarmaVisible(m);
    return `Estanque al ${porciento(m.planta.lectura)}. Bomba ${m.planta.marcha ? "en marcha" : "detenida"}, entran ${litros(q.entrada)}. Válvula ${posicion(m.planta.apertura).toLowerCase()}, salen ${litros(q.salida)}. ${a ? `Alarma: ${ALARMAS[a].nombre.toLowerCase()}.` : "Sin alarmas."}`;
}
