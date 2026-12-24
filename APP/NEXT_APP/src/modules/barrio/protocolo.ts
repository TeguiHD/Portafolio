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
    /** Cuánto va de su sección: −1 al entrar por abajo, 0 a la mitad, 1 al salir por arriba. La maqueta gira y se inclina con eso. */
    | { t: "avance"; id: number; v: number }
    | { t: "cursor"; id: number; punto: [number, number] | null }
    | { t: "toque"; id: number; x: number; y: number; dedo: boolean }
    | { t: "acciona"; id: number; pieza: string }
    /** Resalta una pieza desde un enlace de la página. */
    | { t: "senala"; id: number; pieza: string | null }
    /** Arma el archivo 3D de la maqueta, con los colores de la hora que se ve. */
    | { t: "exporta"; id: number }
    /** La historia de la portada: su lienzo, en qué punto va y qué ramo se eligió (ver viaje/guion.ts). */
    | ({ t: "historia"; id: number; lienzo: OffscreenCanvas; s: number; ramo: number } & Medida)
    | { t: "paso"; id: number; s: number }
    | { t: "ramo"; id: number; v: number }
    /** Contar de nuevo una de sus escenas: el ticket, el ramo o la entrega. */
    | { t: "acto"; id: number; cual: "pedido" | "venta" | "puerta" };

export type DelBarrio =
    | { t: "lista"; id: number; piezas: { id: string; toca: string }[]; triangulos: number }
    | { t: "sobre"; id: number; pieza: string | null; x: number; y: number }
    | { t: "accion"; id: number; pieza: string; activa: boolean }
    | { t: "glb"; id: number; datos: ArrayBuffer }
    /** Dónde van los nombres del mapa (x, y de cada uno, en píxeles), o null si no es momento de mostrarlos. */
    | { t: "nombres"; id: number; puntos: number[] | null }
    /** Tocaron un lugar del mapa, o el cursor pasa por él. */
    | { t: "lugar"; id: number; seccion: string | null; toque: boolean }
    | { t: "falla"; motivo: string };
