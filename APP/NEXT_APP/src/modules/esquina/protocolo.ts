import type { Temporada } from "@/modules/temporadas/calendario";

/** Mensajes entre la portada (Esquina.tsx) y el Worker que dibuja la esquina (esquina.worker.ts). */
export type Tema = "oscuro" | "claro";
export interface Aspecto { noche: boolean; tema: Tema; temporada: Temporada | null }
/** Puntos relativos al centro del lienzo, en px de pantalla (con el zoom de las pantallas grandes ya aplicado). */
export interface Silueta { x: Float32Array; y: Float32Array; marca: Uint8Array; n: number }
/** Polígono convexo de cada local, en px de pantalla desde la esquina de arriba a la izquierda del lienzo. */
export interface Zona { servicio: 0 | 1 | 2; puntos: number[] }

export type AlTrabajador =
    | ({ t: "iniciar"; lienzo: OffscreenCanvas; ancho: number; alto: number; dpr: number; modesto: boolean; sel: number; anima: boolean; paso: number } & Aspecto)
    | { t: "medida"; ancho: number; alto: number; dpr: number; paso: number }
    | { t: "sel"; k: number }
    | { t: "anima"; si: boolean }
    | ({ t: "aspecto" } & Aspecto);

export type DelTrabajador =
    | { t: "lista"; silueta: Silueta; zonas: Zona[]; triangulos: number }
    | { t: "medida"; silueta: Silueta; zonas: Zona[] }
    | { t: "sel"; k: number }
    | { t: "falla"; motivo: string };
