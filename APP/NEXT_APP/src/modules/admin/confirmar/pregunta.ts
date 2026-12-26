"use client";

/**
 * Dónde se hace una pregunta del panel (`confirmar`, `pedirIdentidad`). Si no hay nada abierto, en su propia ventana.
 * Si ya hay una ventana abierta, dentro de ella: se tapa su contenido, que queda igual abajo, y vuelve al responder.
 * Así nunca hay una ventana sobre otra.
 */
export interface Pregunta { caja: HTMLElement; cerrar: () => void; alCerrar: Promise<void> }

export function abrirPregunta(titulo: HTMLElement, detalle: HTMLElement | null, cuerpo: HTMLElement): Pregunta {
    const id = `ad-p-${Math.random().toString(36).slice(2)}`, ventana = [...document.querySelectorAll<HTMLDialogElement>("dialog:modal")].at(-1);
    const caja = document.createElement(ventana ? "div" : "dialog"); caja.className = "ad-confirmar";
    titulo.id = `${id}-t`; caja.setAttribute("aria-labelledby", titulo.id); caja.append(titulo);
    if (detalle) { detalle.id = `${id}-d`; caja.setAttribute("aria-describedby", detalle.id); caja.append(detalle); }
    caja.append(cuerpo);
    let avisar!: () => void; const alCerrar = new Promise<void>((r) => { avisar = r; });

    if (caja instanceof HTMLDialogElement) {
        // Clic en el fondo (fuera de la caja) cancela.
        caja.addEventListener("click", (e) => { if (e.target === caja) caja.close(); });
        caja.addEventListener("close", () => { caja.remove(); avisar(); }, { once: true });
        document.body.append(caja); caja.showModal();
        return { caja, cerrar: () => caja.close(), alCerrar };
    }

    const v = ventana!, antes = document.activeElement as HTMLElement | null, minimo = v.style.minHeight, fin = new AbortController(), tapa = document.createElement("div");
    caja.setAttribute("role", "alertdialog"); tapa.className = "ad-tapa"; tapa.append(caja);
    // La ventana puede estar desplazada: la pregunta va sobre lo que se está viendo.
    tapa.style.top = `${v.scrollTop}px`; tapa.style.height = `${v.clientHeight}px`;
    const cerrar = () => {
        if (fin.signal.aborted) return;
        fin.abort(); tapa.remove(); v.removeAttribute("data-pregunta"); v.style.minHeight = minimo;
        if (v.open) antes?.focus({ preventScroll: true });
        avisar();
    };
    // Escape y el gesto atrás responden «no» a la pregunta, sin cerrar la ventana de abajo.
    v.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); cerrar(); } }, { capture: true, signal: fin.signal });
    v.addEventListener("cancel", (e) => { e.preventDefault(); e.stopImmediatePropagation(); cerrar(); }, { capture: true, signal: fin.signal });
    v.addEventListener("close", (e) => { if (e.target === v) cerrar(); }, { signal: fin.signal });
    v.setAttribute("data-pregunta", ""); v.append(tapa);
    // En una ventana más baja que la pregunta, crece lo justo.
    const alto = caja.offsetHeight + 8; if (alto > v.clientHeight) { v.style.minHeight = `${alto}px`; tapa.style.height = `${alto}px`; }
    return { caja, cerrar, alCerrar };
}
