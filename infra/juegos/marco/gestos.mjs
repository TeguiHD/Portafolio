/**
 * Toques → gestos de mouse, para juegos que solo entienden mouse (OpenTTD).
 *
 * - Tocar y soltar: clic.
 * - Mantener presionado sin moverse: clic derecho (cerrar ventanas, menús contextuales).
 * - Un dedo que se mueve: arrastre (mover el mapa).
 * - Dos dedos que se separan o se juntan: rueda (zoom), un paso por cada 12 % de cambio en la distancia.
 *
 * El mouse de verdad no se traduce: el juego ya lo entiende. Las coordenadas son las del viewport (clientX/Y).
 */
const ESPERA_CLIC_DERECHO = 500;
const TOLERANCIA = 10;
const PASO_PELLIZCO = 1.12;
/** Con los dedos casi juntos la distancia no sirve de referencia (y en cero no hay proporción que medir). */
const PELLIZCO_MINIMO = 24;
/** Tope de pasos de rueda por movimiento: un salto brusco del sensor no debe disparar decenas de zooms. */
const PASOS_MAXIMOS = 6;

/**
 * @param {EventTarget} el
 * @param {(g: import("./gestos").Gesto) => void} emitir
 * @returns {() => void} deja de escuchar
 */
export function traducirGestos(el, emitir) {
    /** @type {Map<number, { x: number, y: number, x0: number, y0: number }>} */
    const dedos = new Map();
    let modo = "nada"; // nada | toque | arrastre | pellizco | hecho
    let temporizador;
    let ultimo = { x: 0, y: 0 };
    let base = 0;

    const cancelar = () => clearTimeout(temporizador);
    const par = () => [...dedos.values()];
    const distancia = () => { const [a, b] = par(); return Math.hypot(a.x - b.x, a.y - b.y); };
    const centro = () => { const [a, b] = par(); return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };

    const abajo = (e) => {
        if (e.pointerType === "mouse") return;
        e.preventDefault();
        el.setPointerCapture?.(e.pointerId);
        dedos.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY });
        if (dedos.size === 1) {
            modo = "toque";
            temporizador = setTimeout(() => {
                if (modo !== "toque") return;
                modo = "hecho";
                const [d] = par();
                emitir({ tipo: "clic-derecho", x: d.x0, y: d.y0 });
            }, ESPERA_CLIC_DERECHO);
        } else if (dedos.size === 2) {
            cancelar();
            if (modo === "arrastre") emitir({ tipo: "arrastre", x: ultimo.x, y: ultimo.y, dx: 0, dy: 0, fase: "fin" });
            modo = "pellizco";
            base = distancia();
        }
    };

    const mover = (e) => {
        const d = dedos.get(e.pointerId);
        if (!d) return;
        d.x = e.clientX;
        d.y = e.clientY;
        if (modo === "toque" && Math.hypot(d.x - d.x0, d.y - d.y0) > TOLERANCIA) {
            cancelar();
            modo = "arrastre";
            ultimo = { x: d.x0, y: d.y0 };
            emitir({ tipo: "arrastre", x: d.x0, y: d.y0, dx: 0, dy: 0, fase: "inicio" });
        }
        if (modo === "arrastre") {
            emitir({ tipo: "arrastre", x: d.x, y: d.y, dx: d.x - ultimo.x, dy: d.y - ultimo.y, fase: "medio" });
            ultimo = { x: d.x, y: d.y };
        } else if (modo === "pellizco" && dedos.size === 2) {
            const actual = distancia();
            if (base < PELLIZCO_MINIMO) { base = actual; return; }
            const c = centro();
            let pasos = 0;
            while (actual > base * PASO_PELLIZCO && pasos++ < PASOS_MAXIMOS) { base *= PASO_PELLIZCO; emitir({ tipo: "rueda", ...c, delta: -1 }); }
            while (actual < base / PASO_PELLIZCO && pasos++ < PASOS_MAXIMOS) { base /= PASO_PELLIZCO; emitir({ tipo: "rueda", ...c, delta: 1 }); }
        }
    };

    const arriba = (e) => {
        const d = dedos.get(e.pointerId);
        if (!d) return;
        dedos.delete(e.pointerId);
        cancelar();
        if (modo === "toque" && e.type === "pointerup") {
            emitir({ tipo: "clic", x: d.x0, y: d.y0 });
            modo = "hecho";
        } else if (modo === "arrastre") {
            emitir({ tipo: "arrastre", x: d.x, y: d.y, dx: 0, dy: 0, fase: "fin" });
            modo = "hecho";
        } else if (modo === "pellizco") {
            modo = "hecho"; // el dedo que queda después de pellizcar no hace nada hasta soltarlo
        }
        if (dedos.size === 0) modo = "nada";
    };

    const eventos = { pointerdown: abajo, pointermove: mover, pointerup: arriba, pointercancel: arriba };
    for (const [tipo, f] of Object.entries(eventos)) el.addEventListener(tipo, f);
    return () => {
        cancelar();
        for (const [tipo, f] of Object.entries(eventos)) el.removeEventListener(tipo, f);
    };
}
