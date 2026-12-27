import type { V3 } from "@/modules/barrio/kit";

/** Medidas que comparten los modelos y el guion. Aparte, para que la página pueda leer el guion sin cargar los modelos. */

/** Metros entre un lugar y el siguiente, de centro a centro. */
export const PASO = 13.4;
/** En la casa: el teléfono, de donde nace el catálogo. */
export const TELEFONO: V3 = [0.36, 1.62, -0.35];
/** En la sala de servidores: lo que lleva cada equipo del mueble, de arriba hacia abajo. */
export const EQUIPOS = ["Tienda", "Pagos", "Bodega", "Correo", "Respaldo"] as const;
/** A qué altura va el equipo `i`, y cuánto baja el vigilante para quedar frente a él (la fracción que usa el guion). */
export const alturaEquipo = (i: number) => 0.62 + (EQUIPOS.length - 1 - i) * 0.55;
export const BAJADA = 2.6;
export const bajada = (i: number) => (3.1 - alturaEquipo(i)) / BAJADA;
/** En la oficina: los papeles de la pila. El que no se alcanza a leer queda para que lo vea una persona. */
export const PAPELES = [["Luz", "48.200"], ["Agua", "12.900"], ["Cintas", "9.800"], null, ["Bencina", "31.000"], ["Papel", "6.500"]] as const;
