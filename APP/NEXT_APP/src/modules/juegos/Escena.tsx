"use client";

import type { Juego } from "@/lib/juegos";
import { Fachada } from "./Fachada";
import { ESCENAS } from "./registro";

/** El juego en su página: un incrustado detrás de su fachada, o el componente del juego propio. */
export function Escena({ juego }: { juego: Juego }) {
    if (juego.tipo === "incrustado") return <Fachada juego={juego} />;
    const Componente = ESCENAS[juego.slug];
    return Componente ? <Componente /> : null;
}
