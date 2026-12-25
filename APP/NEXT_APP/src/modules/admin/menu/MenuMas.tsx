"use client";

import { useId, useRef, type ReactNode } from "react";
import { MoreHorizontal } from "lucide-react";
import "./menu.css";

export interface OpcionMenu { nombre: string; icono?: ReactNode; alElegir: () => void; peligro?: boolean; ocupado?: boolean; abreDialogo?: boolean }

/**
 * El resto de las acciones de una fila: a la vista queda lo que más se usa y lo demás aquí, con lo que borra al final y separado.
 * Es un popover del navegador: se cierra con Escape o tocando fuera y devuelve el foco al botón. Va junto al botón; si abajo
 * no cabe, se abre hacia arriba.
 */
export function MenuMas({ de, opciones, className }: { /** De qué son las acciones: lo lee el lector de pantalla. */ de: string; opciones: OpcionMenu[]; className: string }) {
    const id = useId(), boton = useRef<HTMLButtonElement>(null), menu = useRef<HTMLUListElement>(null);
    if (!opciones.length) return null;
    const ubicar = () => {
        const b = boton.current?.getBoundingClientRect(), m = menu.current; if (!b || !m) return;
        const alto = m.offsetHeight, ancho = m.offsetWidth, vista = document.documentElement;
        const abajo = b.bottom + 6 + alto <= vista.clientHeight - 8 || b.top - 6 - alto < 8;
        m.style.top = `${Math.round((abajo ? b.bottom + 6 : b.top - 6 - alto) + scrollY)}px`;
        m.style.left = `${Math.round(Math.min(Math.max(8, b.right - ancho), vista.clientWidth - ancho - 8) + scrollX)}px`;
        m.dataset.puesto = "";
    };
    const normales = opciones.filter((o) => !o.peligro), peligrosas = opciones.filter((o) => o.peligro);
    const fila = (o: OpcionMenu) => (
        <li key={o.nombre} data-peligro={o.peligro ? "" : undefined}>
            <button type="button" disabled={o.ocupado} aria-haspopup={o.abreDialogo ? "dialog" : undefined} onClick={() => { menu.current?.hidePopover(); o.alElegir(); }}>{o.icono}{o.nombre}</button>
        </li>
    );
    return (
        <>
            <button ref={boton} type="button" className={className} popoverTarget={id} aria-label={`Más acciones de ${de}`} title="Más acciones"><MoreHorizontal size={18} aria-hidden="true" /></button>
            <ul ref={menu} id={id} popover="auto" className="ad-menu" aria-label={`Acciones de ${de}`} onToggle={(e) => { if (e.newState === "open") ubicar(); else delete e.currentTarget.dataset.puesto; }}>
                {normales.map(fila)}{peligrosas.map(fila)}
            </ul>
        </>
    );
}
