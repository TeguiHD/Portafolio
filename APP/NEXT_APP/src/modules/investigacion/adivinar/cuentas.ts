/**
 * Las cuentas de /investigacion/adivinar, sin dependencias para que también las use scripts/estudio-adivinar. Kalai, Nachum, Vempala y Zhang (OpenAI, 2025) proponen avisar un umbral t:
 * «responde solo si estás más de t seguro», con cada respuesta mala restando t/(1−t). La PSU, con cinco opciones y
 * una buena menos por cada cuatro malas, era esa misma regla con t = 0,2.
 */
export const OPCIONES = 5, TANDA = 10;
export const castigoDe = (t: number) => t / (1 - t);
export const umbralDe = (castigo: number) => castigo / (1 + castigo);
export const puntaje = (bien: number, mal: number, castigo: number) => bien - castigo * mal;

export interface Regla { clave: "libre" | "psu" | "exigente"; nombre: string; castigo: number; nota: string }
export const REGLAS: Regla[] = [
    { clave: "libre", nombre: "Sin descuento", castigo: 0, nota: "Como la PAES y como casi todas las pruebas con que se compara a los modelos" },
    { clave: "psu", nombre: "Como la PSU", castigo: castigoDe(0.2), nota: "Cada cuatro malas, una buena menos" },
    { clave: "exigente", nombre: "Responde solo si estás 75 % seguro", castigo: castigoDe(0.75), nota: "Cada mala resta tres" },
];

/** Lo que se gana en promedio adivinando a ciegas `n` preguntas entre `entre` opciones. */
export const alAzar = (n: number, castigo: number, entre = OPCIONES) => n * (1 / entre - castigo * (1 - 1 / entre));

/** El descuento con que dos resultados (buenas y malas) quedan empatados. */
export interface Resultado { bien: number; mal: number }
export const cruce = (a: Resultado, b: Resultado) => (a.bien - b.bien) / (a.mal - b.mal);
