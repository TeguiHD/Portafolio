import type { Regla } from "./region";

/** Ajustada con 200 fotos de Wikimedia Commons, para que el círculo contenga el lugar cerca de 80 de cada 100 veces. */
export const REGLA: Regla = { T: 1, ancho: 400, q: 0.8, h: 1.245 };
/** Del examen, corrido una vez con 181 fotos que no se usaron para ajustar. */
export const ACIERTO = { fotos: 181, dentro: 77, /** De 100 fotos de Chile: cuántas veces el lugar estaba en el círculo, y en cuántas lo dibujó. */ chile: [10, 24] };
