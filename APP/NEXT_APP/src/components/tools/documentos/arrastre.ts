"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type RefObject } from "react";
import { sinMovimiento } from "@/lib/movimiento";

/**
 * Reordenar arrastrando un asa, en una lista o en una rejilla. Mientras se arrastra no se mueve nada más que lo tomado:
 * una marca dice dónde va a quedar y recién al soltar cambia el orden. Los botones «antes» y «después» hacen lo mismo sin arrastrar.
 */
export function useArrastre(lista: RefObject<HTMLElement | null>, orden: readonly string[], alMover: (de: number, a: number) => void, rejilla = false) {
    const [marca, setMarca] = useState<{ i: number; lado: "antes" | "despues" } | null>(null);
    const vuelo = useRef<{ id: number; de: number; x: number; y: number; px: number; py: number; hueco: number; el: HTMLElement; cuadro: number } | null>(null);
    const cajas = useRef(new Map<string, DOMRect>());
    const hijos = useCallback(() => [...(lista.current?.children ?? [])] as HTMLElement[], [lista]);
    // Lo último que se dibujó, por referencia: si las funciones cambiaran en cada dibujo, el efecto de abajo soltaría a medio arrastre.
    const vivo = useRef({ orden, alMover });
    useLayoutEffect(() => { vivo.current = { orden, alMover }; });

    /** Antes de cualquier cambio de orden: dónde estaba cada cosa, para llevarla deslizándose a su nuevo lugar. */
    const recordar = useCallback(() => { cajas.current = new Map(hijos().map((h, i) => [vivo.current.orden[i]!, h.getBoundingClientRect()])); }, [hijos]);
    useLayoutEffect(() => {
        const antes = cajas.current; cajas.current = new Map();
        if (!antes.size || sinMovimiento()) return;
        hijos().forEach((h, i) => {
            const a = antes.get(orden[i]!); if (!a) return;
            const b = h.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
            if (dx || dy) h.animate({ translate: [`${dx}px ${dy}px`, "0 0"] }, { duration: 260, easing: "cubic-bezier(.2,.8,.2,1)" });
        });
    }, [orden, hijos]);
    const mover = useCallback((de: number, a: number) => { if (a < 0 || a >= vivo.current.orden.length || a === de) return; recordar(); vivo.current.alMover(de, a); }, [recordar]);

    const buscar = useCallback(() => {
        const v = vuelo.current; if (!v) return;
        v.el.style.translate = `${v.px - v.x}px ${v.py - v.y + scrollY}px`;
        let mejor = 0, cerca = Infinity, lado = "antes" as "antes" | "despues";
        hijos().forEach((h, i) => {
            if (i === v.de) return;
            const r = h.getBoundingClientRect(), mx = (r.left + r.right) / 2, my = (r.top + r.bottom) / 2;
            const d = rejilla ? Math.hypot(v.px - mx, (v.py - my) * 1.4) : Math.abs(v.py - my);
            if (d < cerca) { cerca = d; mejor = i; lado = (rejilla ? v.px > mx : v.py > my) ? "despues" : "antes"; }
        });
        v.hueco = mejor + (lado === "despues" ? 1 : 0);
        setMarca(cerca === Infinity || v.hueco === v.de || v.hueco === v.de + 1 ? null : { i: mejor, lado });
    }, [hijos, rejilla]);
    const soltar = useCallback((cancelar = false) => {
        const v = vuelo.current; if (!v) return;
        cancelAnimationFrame(v.cuadro); vuelo.current = null; setMarca(null);
        document.documentElement.classList.remove("do-arrastrando");
        const a = v.hueco > v.de ? v.hueco - 1 : v.hueco, cambia = !cancelar && a !== v.de;
        if (cambia) recordar();
        v.el.style.translate = ""; delete v.el.dataset.tomado;
        if (cambia) vivo.current.alMover(v.de, a);
    }, [recordar]);
    useEffect(() => {
        const tecla = (e: KeyboardEvent) => { if (e.key === "Escape" && vuelo.current) { e.preventDefault(); soltar(true); } };
        addEventListener("keydown", tecla);
        return () => { removeEventListener("keydown", tecla); soltar(true); };
    }, [soltar]);

    const asa = (i: number) => ({
        onPointerDown: (e: PointerEvent<HTMLElement>) => {
            const el = hijos()[i];
            if (e.button || vuelo.current || !el) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            el.dataset.tomado = ""; document.documentElement.classList.add("do-arrastrando");
            vuelo.current = { id: e.pointerId, de: i, x: e.clientX, y: e.clientY + scrollY, px: e.clientX, py: e.clientY, hueco: i, el, cuadro: 0 };
            // Cerca del borde de la pantalla la página avanza sola, más rápido mientras más cerca.
            let antes = performance.now();
            const paso = (t: number) => {
                const v = vuelo.current; if (!v) return;
                const zona = Math.min(90, innerHeight / 4), fuera = v.py < zona ? v.py - zona : v.py > innerHeight - zona ? v.py - innerHeight + zona : 0;
                if (fuera) { scrollBy({ top: (fuera / zona) * 0.9 * Math.min(40, t - antes), behavior: "instant" }); buscar(); }
                antes = t; v.cuadro = requestAnimationFrame(paso);
            };
            vuelo.current.cuadro = requestAnimationFrame(paso);
        },
        onPointerMove: (e: PointerEvent) => { const v = vuelo.current; if (v?.id === e.pointerId) { v.px = e.clientX; v.py = e.clientY; buscar(); } },
        onPointerUp: (e: PointerEvent) => { if (vuelo.current?.id === e.pointerId) soltar(); },
        onPointerCancel: (e: PointerEvent) => { if (vuelo.current?.id === e.pointerId) soltar(true); },
        onLostPointerCapture: (e: PointerEvent) => { if (vuelo.current?.id === e.pointerId) soltar(true); },
    });
    return { asa, mover, recordar, marcaDe: (i: number) => (marca?.i === i ? marca.lado : undefined) };
}

/** Cambia un elemento de lugar en una copia de la lista. */
export function reubicar<T>(lista: readonly T[], de: number, a: number): T[] {
    const copia = [...lista], [x] = copia.splice(de, 1);
    copia.splice(a, 0, x!);
    return copia;
}
