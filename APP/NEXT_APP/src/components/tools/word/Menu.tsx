"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Icono, type NombreIcono } from "./iconos";

/** Que apretar un botón no le quite el cursor al documento (ni cierre el teclado del teléfono). */
export const sinRobar = { onMouseDown: (e: { preventDefault(): void }) => e.preventDefault() };

/** Pone el menú pegado a su botón, dentro de la pantalla: hacia abajo si cabe y, si no, hacia arriba. A mano: Firefox todavía no lo ancla con CSS. */
export function acomodar(menu: HTMLElement, x: number, arriba: number, abajo: number) {
    const v = document.documentElement, alto = window.visualViewport?.height ?? v.clientHeight, cabe = abajo + 6 + menu.offsetHeight <= alto - 8 || arriba - 6 < alto - abajo;
    menu.style.maxHeight = `${Math.round(Math.max(120, (cabe ? alto - abajo : arriba) - 16))}px`;
    menu.style.top = `${Math.round(cabe ? abajo + 6 : Math.max(8, arriba - 6 - menu.offsetHeight))}px`;
    menu.style.left = `${Math.round(Math.max(8, Math.min(x, v.clientWidth - menu.offsetWidth - 8)))}px`;
    menu.style.transformOrigin = cabe ? "top left" : "bottom left";
}

/** Un botón de la barra que abre algo: sus opciones existen solo mientras está abierto. */
export function Menu({ nombre, icono, cara, apagado, alAbrir, children }: { nombre: string; icono?: NombreIcono; cara?: ReactNode; apagado?: boolean; alAbrir?: () => void; children: (cerrar: () => void) => ReactNode }) {
    const id = useId(), boton = useRef<HTMLButtonElement>(null), caja = useRef<HTMLDivElement>(null), [abierto, setAbierto] = useState(false);
    useLayoutEffect(() => {
        const b = boton.current?.getBoundingClientRect(), c = caja.current;
        if (abierto && b && c) { acomodar(c, b.left, b.top, b.bottom); c.querySelector<HTMLElement>("[data-primero]")?.focus({ preventScroll: true }); }
    }, [abierto]);
    // Si la ventana cambia de tamaño (se abre el teclado, se gira el teléfono), el menú quedaría en cualquier parte.
    useEffect(() => { if (!abierto) return; const c = caja.current, cerrar = () => { if (!c?.contains(document.activeElement)) c?.hidePopover(); }; addEventListener("resize", cerrar); return () => removeEventListener("resize", cerrar); }, [abierto]);
    return (
        <>
            <button ref={boton} type="button" className="wd-boton" popoverTarget={id} aria-expanded={abierto} aria-label={nombre} title={nombre} disabled={apagado} {...sinRobar}>
                {cara ?? (icono ? <Icono n={icono} /> : null)}
            </button>
            <div ref={caja} id={id} popover="auto" className="wd-menu" role="group" aria-label={nombre} onToggle={(e) => { const si = e.newState === "open"; setAbierto(si); if (si) alAbrir?.(); }}>
                {abierto ? children(() => caja.current?.hidePopover()) : null}
            </div>
        </>
    );
}

/** Una opción de un menú: la fila entera se toca. */
export function Opcion({ hacer, children, marcada, apagada }: { hacer: () => void; children: ReactNode; marcada?: boolean; apagada?: boolean }) {
    return <button type="button" className="wd-opcion" aria-pressed={marcada} disabled={apagada} onClick={hacer} {...sinRobar}>{children}</button>;
}
