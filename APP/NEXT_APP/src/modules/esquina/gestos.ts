/** Lo que hay que mover para que sea un arrastre y no un clic tembloroso. */
const ARRASTRE_PX = 6;

interface Oyente {
    /** ¿La maqueta está lista para que la toquen? */
    puede(): boolean;
    /** El cursor entra o sale (los dedos no cuentan). */
    alEntrar?(dentro: boolean): void;
    alAgarrar?(): void;
    alGirar(dx: number, dy: number): void;
    alSoltar(): void;
    alTocar(x: number, y: number, dedo: boolean): void;
    /** El gesto terminó, haya sido giro, toque o nada. */
    alTerminar?(): void;
}

/**
 * Arrastrar la gira; soltar sin haber movido es un toque. El puntero queda capturado: se puede salir de la maqueta al girar.
 * Devuelve si hay un gesto en curso.
 */
export function escucharGestos(c: HTMLCanvasElement, o: Oyente): () => boolean {
    let gesto: { id: number; x: number; y: number; gira: boolean } | null = null;
    c.addEventListener("pointerenter", (e) => { if (e.pointerType !== "touch") o.alEntrar?.(true); });
    c.addEventListener("pointerleave", () => o.alEntrar?.(false));
    c.addEventListener("pointerdown", (e) => {
        if (gesto || e.button !== 0 || !e.isPrimary || !o.puede()) return;
        c.setPointerCapture(e.pointerId);
        gesto = { id: e.pointerId, x: e.clientX, y: e.clientY, gira: false };
    });
    c.addEventListener("pointermove", (e) => {
        if (gesto?.id !== e.pointerId) return;
        const dx = e.clientX - gesto.x, dy = e.clientY - gesto.y;
        if (!gesto.gira) {
            if (Math.hypot(dx, dy) < ARRASTRE_PX) return;
            // Con el dedo, hacia arriba o abajo es bajar la página: el navegador toma el gesto y la maqueta lo suelta.
            if (e.pointerType === "touch" && Math.abs(dy) > Math.abs(dx)) { gesto = null; c.releasePointerCapture(e.pointerId); return; }
            gesto.gira = true; c.dataset.agarrada = ""; o.alAgarrar?.();
        }
        gesto.x = e.clientX; gesto.y = e.clientY;
        o.alGirar(dx, dy);
    });
    const soltar = (e: PointerEvent) => {
        if (gesto?.id !== e.pointerId) return;
        const { gira } = gesto;
        gesto = null;
        if (gira) { delete c.dataset.agarrada; c.dataset.giro = String(Number(c.dataset.giro ?? 0) + 1); o.alSoltar(); }
        else if (e.type === "pointerup") { const b = c.getBoundingClientRect(); o.alTocar(e.clientX - b.left, e.clientY - b.top, e.pointerType === "touch"); }
        o.alTerminar?.();
    };
    c.addEventListener("pointerup", soltar); c.addEventListener("pointercancel", soltar); c.addEventListener("lostpointercapture", soltar);
    return () => gesto !== null;
}
