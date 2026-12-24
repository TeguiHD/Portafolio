/** Lo que se dicen la página y el Worker que entrena (aprende.worker.ts). */
export interface Salida { texto: string; /** Ya estaba entre los ejemplos: lo repite, no lo inventa. */ real: boolean }
/** «ahora» es como va; «mejor», como estaba cuando mejor le iba con lo que nunca vio. */
export type Version = "ahora" | "mejor";
export type AlTaller =
    | { t: "empieza"; lineas: string[]; largo: number; semilla: number }
    | { t: "sigue" } | { t: "pausa" }
    | { t: "adivina"; id: number; antes: string; temperatura: number; version: Version }
    | { t: "escribe"; id: number; antes: string; temperatura: number; version: Version; cuantos: number };
export type DelTaller =
    | { t: "listo"; abc: string[]; pesos: number; entrena: number; prueba: number }
    /** `duda` es entre cuántas letras vacila: con lo que estudia y con lo que nunca vio. */
    | { t: "avance"; paso: number; duda: [number, number]; mejor: number; salidas: Salida[]; mapa: [number, number][]; hito: boolean; porSegundo: number; termino: boolean }
    | { t: "sigue"; id: number; letras: { letra: string; p: number }[]; mira: number[] }
    | { t: "escrito"; id: number; salidas: Salida[] };
/** Pasos en que se guarda una muestra para compararla después. */
export const HITOS = [0, 10, 30, 100, 300, 1000, 3000], TOPE = 3000;
