import type { V3 } from "@/modules/barrio/kit";

/** Medidas que comparten los modelos y el guion. Aparte, para que la página pueda leer el guion sin cargar los modelos. */

/** Metros entre un lugar y el siguiente, de centro a centro. */
export const PASO = 13.4;
/** En la casa: el teléfono (de ahí nace el catálogo) y el portón (ahí termina el reparto). */
export const TELEFONO: V3 = [0.36, 1.62, -0.35], PORTON: V3 = [-2.6, 1.55, 4.15];
/** En la bicicleta: el canasto donde viaja el ramo. */
export const CANASTO: V3 = [1.32, 1.42, 0];
/** Hasta dónde llega la bicicleta: antes de la puerta, para que se vea quién sale. */
export const PARADA = 8.9;
/** El ramo terminado sobre el mesón de la florería: de ahí sale a la bicicleta. */
export const MESON: V3 = [1.17, 1.18, -0.05];
/** El ramo en el canasto cuando la bicicleta se detiene, visto desde la casa: de ahí salta a las manos de quien recibe. */
export const DESDE_EL_CANASTO: V3 = [PARADA + CANASTO[0] - PASO, CANASTO[1] - 0.16, 6.45];
