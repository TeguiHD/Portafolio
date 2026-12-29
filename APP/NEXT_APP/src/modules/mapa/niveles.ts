/** Hasta dónde llegan las teselas. Lo usan el servidor y la página. */
/** Mundo de lejos, propio: siempre responde. */
export const NIVEL_MUNDO = 7;
/** La última tesela con calles. Más cerca se agranda: sus coordenadas dan para medio metro. */
export const NIVEL_MAXIMO = 14;
/** Los edificios y la numeración vienen solo en este nivel, aparte de las calles. */
export const NIVEL_CASAS = 15;
/** Quien entrega las calles de fuera de Chile. La página del mapa es la única que puede pedirle algo (src/proxy.ts), y solo si quien mira acepta. */
export const ORIGEN_CALLES = "https://tiles.openfreemap.org";
