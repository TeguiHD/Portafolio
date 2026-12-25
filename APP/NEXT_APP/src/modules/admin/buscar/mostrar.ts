"use client";

import { useAbrirPorUrl } from "@/hooks/useAbrirPorUrl";
import { sinMovimiento } from "@/lib/movimiento";

/** Lleva la vista a la fila (`data-fila="<id>"`) y la marca un momento. Espera a que aparezca: puede estar en otra página o en un grupo cerrado. */
export function mostrarFila(id: string, alNoEstar?: () => void) {
    const hasta = performance.now() + 1500;
    const mirar = () => {
        // En el tablero la misma ficha está dos veces (celular y escritorio): vale la que se ve.
        const fila = [...document.querySelectorAll<HTMLElement>(`[data-fila="${CSS.escape(id)}"]`)].find((f) => f.offsetParent !== null);
        if (!fila) { if (performance.now() < hasta) requestAnimationFrame(mirar); else alNoEstar?.(); return; }
        fila.scrollIntoView({ block: "center", behavior: sinMovimiento() ? "auto" : "smooth" });
        fila.tabIndex = -1; fila.focus({ preventScroll: true });
        fila.dataset.mostrada = ""; setTimeout(() => { delete fila.dataset.mostrada; }, 4000);
    };
    requestAnimationFrame(mirar);
}

/** El buscador manda aquí con ?ver=<id>: `preparar` deja la fila a la vista (saca el filtro, abre el grupo, cambia de página). */
export function useMostrarFila(preparar?: (id: string) => void, alNoEstar?: () => void) {
    useAbrirPorUrl("ver", (id) => { preparar?.(id); mostrarFila(id, alNoEstar); });
}
