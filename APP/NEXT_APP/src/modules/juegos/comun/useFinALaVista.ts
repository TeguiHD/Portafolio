import { useEffect, type RefObject } from "react";

/** Si se ve: con su ventana del escritorio minimizada (display: none), el elemento no tiene cajas. */
const seVe = (el: Element) => el.getClientRects().length > 0;

/**
 * El final se abre como diálogo modal, pero solo a la vista: dentro de una ventana minimizada dejaría todo el escritorio
 * inerte detrás de un diálogo que no se ve. Si la ventana se va con el final recién abierto (minimizarla toma unos
 * 200 ms), se cierra con ella y se abre de nuevo cuando vuelve. El que cierra la persona no reaparece.
 */
export function useFinALaVista(raiz: RefObject<HTMLElement | null>, dialogo: RefObject<HTMLDialogElement | null>, abierto: boolean) {
    useEffect(() => {
        const d = dialogo.current, r = raiz.current;
        if (!d || !r) return;
        if (!abierto) { if (d.open) d.close(); return; }
        let pendiente = !d.open;
        const poner = () => {
            if (!seVe(r)) { if (d.open) { d.close(); pendiente = true; } return; }
            if (pendiente) { pendiente = false; if (!d.open) d.showModal(); }
        };
        poner();
        const ojo = new ResizeObserver(poner);
        ojo.observe(r);
        return () => ojo.disconnect();
    }, [raiz, dialogo, abierto]);
}
