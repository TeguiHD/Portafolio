import type { NombreMaqueta } from "./maquetas";

export type NombreLamina = NombreMaqueta | "esquina";
/** Sube al regenerar las láminas (scripts/barrio-laminas.mjs): Cloudflare guarda lo estático 30 días por dirección. */
export const VERSION = 4;
/** Ancho y alto de cada lámina, en la proporción del lugar donde va. La maqueta viva se dibuja en el mismo recuadro. */
export const TAMANO: Record<NombreLamina, [number, number]> = {
    esquina: [1500, 1290], kiosko: [1500, 1200], plaza: [1500, 1200], ferreteria: [1500, 1200], mirador: [1500, 1320], puerta: [1500, 1200], oficina: [1500, 1200],
};
