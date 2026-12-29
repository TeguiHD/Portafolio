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
/** Cerca del borde derecho, el nombre va a la izquierda de su punto. */
export const aLaIzquierda = (lado: number, x: number): boolean => x > lado * 0.68;
/** Lo que ocupa un nombre en la lámina del teléfono más angosto, en píxeles: con letra de 14, ningún nombre pasa de 7,5 por letra. */
const ANGOSTA = 250, LETRA = 7.5, ALTO = 15, PUNTO = 9;
type Hueco = readonly [izq: number, arr: number, der: number, aba: number];
const chocan = (a: Hueco, b: Hueco) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
/** Los nombres que no caben en el teléfono más angosto. Primero va el del incendio, y los demás entran si no tapan a uno puesto ni a la escala. */
export function noCaben({ caso, lado, lugares }: Pick<Escena, "caso" | "lado" | "lugares">): string[] {
    const titulo = INCENDIOS.find(([c]) => c === caso)?.[1] ?? "", px = ANGOSTA / lado, puestos: Hueco[] = [[14, ANGOSTA - 36, 14 + Math.max(escala(lado)[1] * ANGOSTA, 44), ANGOSTA]];
    return lugares.toSorted((a, b) => Number(titulo.includes(b[0])) - Number(titulo.includes(a[0]))).flatMap(([n, x, y]) => {
        const largo = n.length * LETRA + PUNTO, cx = x * px, cy = y * px, h: Hueco = aLaIzquierda(lado, x) ? [cx - largo, cy - ALTO / 2, cx + 3, cy + ALTO / 2] : [cx - 3, cy - ALTO / 2, cx + largo, cy + ALTO / 2];
        if (h[0] < 0 || h[2] > ANGOSTA || puestos.some((p) => chocan(p, h))) return [n];
        puestos.push(h); return [];
    });
}
const RUMBOS = ["el norte", "el noreste", "el este", "el sureste", "el sur", "el suroeste", "el oeste", "el noroeste"];
export const rumbo = (grados: number): string => RUMBOS[Math.round(grados / 45) % 8]!;
/** Una distancia redonda que ocupe entre un sexto y un tercio de la lámina: [kilómetros, parte del ancho]. */
export const escala = (lado: number): [km: number, parte: number] => { const km = [20, 10, 5, 2].find((k) => (k * 4) / lado <= 1 / 3)!; return [km, (km * 4) / lado]; };
