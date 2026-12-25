"use client";

import { useEffect } from "react";
import { mostrarFila } from "./mostrar";

/** Para las páginas que se arman en el servidor: la dirección conserva el ?ver=, porque de él depende que la fila esté en la lista. */
export function MostrarFila({ id }: { id: string }) {
    useEffect(() => { mostrarFila(id); }, [id]);
    return null;
}
