/** Los números que viajan en las teselas. Los escribe el servidor (adelgaza.ts) y los lee la página: van aparte para que la página no baje las tablas. */
/** `calles` es el mapa; `casas`, los edificios y la numeración, que se piden después y solo de cerca. */
export type Parte = "calles" | "casas";

export const VIA = { autopista: 1, troncal: 2, primaria: 3, secundaria: 4, terciaria: 5, calle: 6, servicio: 7, peatonal: 8, sendero: 9, tren: 10, transbordador: 11, pista: 12 } as const;
export const SUELO = { parque: 1, bosque: 2, hospital: 3, arena: 4, hielo: 5, aerodromo: 6, plaza: 7, ciudad: 8 } as const;
export const SERVICIO = { hospital: 1, bomberos: 2, policia: 3, estacion: 4, parque: 5, colegio: 6 } as const;
export const MARCA = { puente: 1, tunel: 2, enlace: 4 } as const;
