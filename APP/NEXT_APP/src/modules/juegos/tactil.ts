import { useSyncExternalStore } from "react";

/**
 * Si el aparato es solo táctil (sin mouse ni lápiz que pase por encima). Los juegos de otro origen que piden teclado y
 * mouse no se cargan ahí: en la página (Fachada) ni en una ventana del modo escritorio.
 */
const SOLO_TACTIL = "(pointer: coarse) and (hover: none)";

function alCambiar(aviso: () => void) {
    const consulta = matchMedia(SOLO_TACTIL);
    consulta.addEventListener("change", aviso);
    return () => consulta.removeEventListener("change", aviso);
}

/** En el servidor, y antes de hidratar, se supone que no. */
export const useSoloTactil = () => useSyncExternalStore(alCambiar, () => matchMedia(SOLO_TACTIL).matches, () => false);
