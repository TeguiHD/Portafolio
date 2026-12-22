import type { Temporada } from "@/modules/temporadas/calendario";
import type { EstadoObjeto, Malla, Objeto } from "./escena.js";

/** Mensajes entre una página que muestra la esquina (la portada o /3d) y el Worker que la dibuja (esquina.worker.ts). */
export type Tema = "oscuro" | "claro";
export type Fase = "solida" | "estallando" | "figura" | "volviendo";
export interface Aspecto { noche: boolean; tema: Tema; temporada: Temporada | null }
/** Puntos relativos al centro del lienzo, en px de pantalla (con el zoom de las pantallas grandes ya aplicado). */
export interface Silueta { x: Float32Array; y: Float32Array; marca: Uint8Array; n: number }
/** Polígono convexo de cada local, en px de pantalla desde la esquina de arriba a la izquierda del lienzo. */
export interface Zona { servicio: 0 | 1 | 2; puntos: number[] }
export type { EstadoObjeto, Malla, Objeto };

export type AlTrabajador =
    | ({ t: "iniciar"; lienzo: OffscreenCanvas; ancho: number; alto: number; dpr: number; modesto: boolean; sel: number; anima: boolean; paso: number } & Aspecto)
    | { t: "medida"; ancho: number; alto: number; dpr: number; paso: number }
    | { t: "sel"; k: number }
    | { t: "anima"; si: boolean }
    /** El cursor: (x, y) en el lienzo, o null si está fuera de él; (nx, ny) entre −1 y 1, para la inclinación. */
    | { t: "cursor"; punto: [number, number] | null; nx: number; ny: number }
    | { t: "gira"; dx: number; dy: number }
    | { t: "suelta" }
    /** Un giro corto por su cuenta: muestra que se puede girar. */
    | { t: "saluda" }
    /** Lo que haya ahí responde; una fachada libre acerca la cámara a su local. dedo: con tolerancia para lo más chico. */
    | { t: "toque"; x: number; y: number; dedo: boolean }
    | { t: "acciona"; id: string }
    /** Acercarse al local k, o volver a la esquina completa (−1). */
    | { t: "enfoca"; k: number }
    /** Se deshace en partículas que forman la figura dada y vuelve a armarse sola. */
    | { t: "estalla"; destino: Silueta }
    /** El letrero de la florería (null: el de siempre). */
    | { t: "rotula"; texto: string | null }
    /** De 0 (malla) a 4 (terminada). */
    | { t: "capa"; v: number }
    | { t: "pide"; que: "malla" | "foto" | "objetos" }
    | ({ t: "aspecto" } & Aspecto);

export type DelTrabajador =
    | { t: "lista"; silueta: Silueta; zonas: Zona[]; triangulos: number }
    | { t: "medida"; silueta: Silueta; zonas: Zona[] }
    | { t: "sel"; k: number }
    /** Lo que hay bajo el cursor, contando lo que tapa a qué: el local (−1: ninguno) y la pieza que responde. */
    | { t: "sobre"; k: number; id: string | null }
    /** Una pieza respondió al toque. k: su local. */
    | { t: "accion"; id: string; k: number }
    | { t: "enfoque"; k: number }
    /** El farol cambió la hora. */
    | { t: "hora"; noche: boolean }
    | { t: "malla"; malla: Malla }
    | { t: "foto"; blob: Blob }
    | { t: "objetos"; lista: (Objeto & { estado: EstadoObjeto })[] }
    | { t: "fase"; fase: Fase }
    | { t: "falla"; motivo: string };
