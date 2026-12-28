"use client";

import dynamic from "next/dynamic";
import { createElement, useEffect, type ComponentType } from "react";
import type { SlugJuego } from "@/lib/juegos";

/** Lo que recibe la escena de un juego propio: en el modo escritorio va dentro de una ventana, no en su página. */
export interface PropsEscena { enVentana?: boolean }

/** El juego, y el toque que alguien alcanzó a dar en él antes de que respondiera (PrimerToque.tsx). */
function conPrimerToque(Juego: ComponentType<PropsEscena>) {
    return function JuegoListo(props: PropsEscena) {
        useEffect(() => {
            const w = window as { __juegoListo?: () => HTMLElement | null }, boton = w.__juegoListo?.();
            delete w.__juegoListo;
            // Si este mismo toque es el que terminó de despertar al juego, React ya lo va a entregar: repetirlo lo contaría dos veces.
            if (!boton?.isConnected || window.event?.type === "click") return;
            // El navegador ya marcó la opción por su cuenta: se desmarca para que el clic vuelva a contar como un cambio.
            if (boton instanceof HTMLInputElement) boton.checked = false;
            boton.click();
        }, []);
        return createElement(Juego, props);
    };
}

/**
 * Los juegos hechos aquí, cada uno cargado con next/dynamic: la página de un juego solo baja el código de ese juego, y
 * la portada o /juegos no bajan ninguno.
 */
export const ESCENAS: Partial<Record<SlugJuego, ComponentType<PropsEscena>>> = {
    "taca-taca": dynamic(() => import("./taca/Taca").then((m) => conPrimerToque(m.Taca))),
    pool: dynamic(() => import("./pool/Pool").then((m) => conPrimerToque(m.Pool))),
    rayuela: dynamic(() => import("./rayuela/Rayuela").then((m) => conPrimerToque(m.Rayuela))),
    "guerra-de-agua": dynamic(() => import("./agua/Agua").then((m) => conPrimerToque(m.Agua))),
    dudo: dynamic(() => import("./dudo/Dudo").then((m) => conPrimerToque(m.Dudo))),
    carioca: dynamic(() => import("./carioca/Carioca").then((m) => conPrimerToque(m.Carioca))),
    "se-corto-la-luz": dynamic(() => import("./luz/Luz").then((m) => conPrimerToque(m.Luz))),
    solitario: dynamic(() => import("./solitario/Klondike").then((m) => conPrimerToque(m.Klondike))),
    garabato: dynamic(() => import("./garabato/Garabato").then((m) => conPrimerToque(m.Garabato))),
    bachillerato: dynamic(() => import("./bachillerato/Bachillerato").then((m) => conPrimerToque(m.Bachillerato))),
    "batalla-naval": dynamic(() => import("./naval/Naval").then((m) => conPrimerToque(m.Naval))),
    "cinco-letras": dynamic(() => import("./palabra/Palabra").then((m) => conPrimerToque(m.Palabra))),
    "la-feria": dynamic(() => import("./feria/Feria").then((m) => conPrimerToque(m.Feria))),
    "turno-de-noche": dynamic(() => import("./turno/Turno").then((m) => conPrimerToque(m.Turno))),
    "antes-o-despues": dynamic(() => import("./antes/Antes").then((m) => conPrimerToque(m.Antes))),
    comuna: dynamic(() => import("./comuna/Comuna").then((m) => conPrimerToque(m.Comuna))),
    pichanga: dynamic(() => import("./pichanga/Pichanga").then((m) => conPrimerToque(m.Pichanga))),
    volantines: dynamic(() => import("./volantines/Volantines").then((m) => conPrimerToque(m.Volantines))),
    empalme: dynamic(() => import("./empalme/Empalme").then((m) => conPrimerToque(m.Empalme))),
    colectivo: dynamic(() => import("./colectivo/Colectivo").then((m) => conPrimerToque(m.Colectivo))),
    gato: dynamic(() => import("./gato/Gato").then((m) => conPrimerToque(m.Gato))),
    "cuatro-en-linea": dynamic(() => import("./cuatro/Cuatro").then((m) => conPrimerToque(m.Cuatro))),
    ajedrez: dynamic(() => import("./ajedrez/Ajedrez").then((m) => conPrimerToque(m.Ajedrez))),
    buscaminas: dynamic(() => import("./buscaminas/Buscaminas").then((m) => conPrimerToque(m.Buscaminas))),
    sudoku: dynamic(() => import("./sudoku/Sudoku").then((m) => conPrimerToque(m.Sudoku))),
    damas: dynamic(() => import("./damas/Damas").then((m) => conPrimerToque(m.Damas))),
    reversi: dynamic(() => import("./reversi/Reversi").then((m) => conPrimerToque(m.Reversi))),
};
