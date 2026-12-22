import type { Temporada } from "@/modules/temporadas/calendario";
import type { NombreMaqueta } from "./maquetas";

/** Mensajes entre la página y el Worker que dibuja las maquetas (barrio.worker.ts). `id` es cada lugar de la página con una. */
export interface Medida { ancho: number; alto: number; dpr: number }
export type AlBarrio =
    | { t: "iniciar"; modesto: boolean; noche: boolean; temporada: Temporada | null; anima: boolean }
    | ({ t: "monta"; id: number; nombre: NombreMaqueta; lienzo: OffscreenCanvas } & Medida)
    | ({ t: "medida"; id: number } & Medida)
    | { t: "desmonta"; id: number }
    /** ¿Se ve? Solo se dibuja lo que está en pantalla. */
    | { t: "ve"; id: number; si: boolean }
    | { t: "anima"; si: boolean }
    | { t: "aspecto"; noche: boolean; temporada: Temporada | null }
    /** El arrastre, en píxeles, y cuándo termina. */
    | { t: "gira"; id: number; dx: number; dy: number }
    | { t: "suelta"; id: number }
    /** Dónde va en la pantalla: −1 al entrar por abajo, 0 al centro, 1 al salir por arriba. La maqueta gira un poco con eso. */
    | { t: "avance"; id: number; v: number }
    | { t: "cursor"; id: number; punto: [number, number] | null }
    | { t: "toque"; id: number; x: number; y: number; dedo: boolean }
    | { t: "acciona"; id: number; pieza: string }
    /** Resalta una pieza desde un enlace de la página. */
    | { t: "senala"; id: number; pieza: string | null }
    /** Arma el archivo 3D de la maqueta, con los colores de la hora que se ve. */
    | { t: "exporta"; id: number };

export type DelBarrio =
    | { t: "lista"; id: number; piezas: { id: string; toca: string }[]; triangulos: number }
    | { t: "sobre"; id: number; pieza: string | null; x: number; y: number }
    | { t: "accion"; id: number; pieza: string; activa: boolean }
    | { t: "glb"; id: number; datos: ArrayBuffer }
    | { t: "falla"; motivo: string };
