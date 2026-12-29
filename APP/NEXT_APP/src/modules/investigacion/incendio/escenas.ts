import datos from "./escenas.json" with { type: "json" };

/** Ocho horas de cuatro incendios. Cada lámina es un cuadrado de `lado` celdas de 250 m; las cifras las arma scripts/estudio-incendio/armar.mjs. */
export type Marca = "modelo" | "igual";
export interface Escena {
    caso: string; hora: "tipica" | "peor"; dia: string; reloj: string; /** Viento a 10 m y hacia dónde sopla, en grados desde el norte. */ kmh: number; hacia: number;
    /** De lo que se quemó después, cuánto estaba marcado. */ acierto: Record<Marca, number>; /** De lo marcado, cuánto no se quemó; nulo si no marcó nada. */ sobra: Record<Marca, number> | null;
    lado: number; mar: string; antes: string; nuevo: string; modelo: string; igual: string; lugares: [nombre: string, x: number, y: number][];
}
export const ESCENAS = datos as unknown as Escena[];
export const INCENDIOS = [["santa-juana-2023", "Santa Juana, 2023"], ["tome-2023", "Tomé, 2023"], ["valparaiso-2024", "Viña del Mar, 2024"], ["penco-2026", "Penco, 2026"]] as const;
export const escena = (caso: string, hora: Escena["hora"]): Escena => ESCENAS.find((e) => e.caso === caso && e.hora === hora)!;
const RUMBOS = ["el norte", "el noreste", "el este", "el sureste", "el sur", "el suroeste", "el oeste", "el noroeste"];
export const rumbo = (grados: number): string => RUMBOS[Math.round(grados / 45) % 8]!;
/** Una distancia redonda que ocupe entre un sexto y un tercio de la lámina: [kilómetros, parte del ancho]. */
export const escala = (lado: number): [km: number, parte: number] => { const km = [20, 10, 5, 2].find((k) => (k * 4) / lado <= 1 / 3)!; return [km, (km * 4) / lado]; };
