import type { NombreMaqueta } from "./maquetas";

/** Proporción de cada lámina, medida por scripts/barrio-laminas.mjs. */
export const TAMANO: Record<NombreMaqueta, [number, number]> = { kiosko: [1500, 960] };
