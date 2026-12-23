"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import type { SlugJuego } from "@/lib/juegos";

/** Lo que recibe la escena de un juego propio: en el modo escritorio va dentro de una ventana, no en su página. */
export interface PropsEscena { enVentana?: boolean }

/**
 * Los juegos hechos aquí, cada uno cargado con next/dynamic: la página de un juego solo baja el código de ese juego, y
 * la portada o /juegos no bajan ninguno.
 */
export const ESCENAS: Partial<Record<SlugJuego, ComponentType<PropsEscena>>> = {
    "taca-taca": dynamic(() => import("./taca/Taca").then((m) => m.Taca)),
    pool: dynamic(() => import("./pool/Pool").then((m) => m.Pool)),
    "la-feria": dynamic(() => import("./feria/Feria").then((m) => m.Feria)),
    comuna: dynamic(() => import("./comuna/Comuna").then((m) => m.Comuna)),
    pichanga: dynamic(() => import("./pichanga/Pichanga").then((m) => m.Pichanga)),
    volantines: dynamic(() => import("./volantines/Volantines").then((m) => m.Volantines)),
    empalme: dynamic(() => import("./empalme/Empalme").then((m) => m.Empalme)),
    colectivo: dynamic(() => import("./colectivo/Colectivo").then((m) => m.Colectivo)),
    gato: dynamic(() => import("./gato/Gato").then((m) => m.Gato)),
    "cuatro-en-linea": dynamic(() => import("./cuatro/Cuatro").then((m) => m.Cuatro)),
    ajedrez: dynamic(() => import("./ajedrez/Ajedrez").then((m) => m.Ajedrez)),
    buscaminas: dynamic(() => import("./buscaminas/Buscaminas").then((m) => m.Buscaminas)),
    sudoku: dynamic(() => import("./sudoku/Sudoku").then((m) => m.Sudoku)),
    damas: dynamic(() => import("./damas/Damas").then((m) => m.Damas)),
    reversi: dynamic(() => import("./reversi/Reversi").then((m) => m.Reversi)),
};
