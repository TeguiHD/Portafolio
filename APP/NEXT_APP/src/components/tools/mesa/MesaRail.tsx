"use client";

import { useRef, type ButtonHTMLAttributes, type ReactNode } from "react";

/** La fila de botones de lo que se hace sobre la imagen. */
export function MesaBarra({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
    return <div role="toolbar" aria-label={etiqueta} className="mi-barra">{children}</div>;
}

export function MesaGrupo({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
    return <div role="group" aria-label={etiqueta} className="md-selector">{children}</div>;
}

export interface MesaBotonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type"> {
    /** Nombre completo: lo que leen las pruebas y el lector de pantalla. */
    pista: string;
    /** Lo que se lee en el botón, si es más corto. Tiene que estar dentro de `pista`: quien dicta por voz dice lo que ve. */
    texto?: string;
    /** El atajo del teclado, como se le dice a una persona. */
    atajo?: string;
    icono?: ReactNode;
    pulsado?: boolean;
    /** Pulsar y mantener: true al bajar, false al soltar o perder el foco. Sigue aunque el puntero se salga del botón. */
    onMantener?: (activo: boolean) => void;
}

/** Un botón con nombre a la vista. */
export function MesaBoton({ pista, texto = pista, atajo, icono, pulsado, onMantener, onClick, ...resto }: MesaBotonProps) {
    const sostenido = useRef(false);
    const cambiar = (activo: boolean) => {
        if (!onMantener || sostenido.current === activo) return;
        sostenido.current = activo;
        onMantener(activo);
    };
    const mantener = onMantener ? {
        onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => { if (e.button === 0) { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); cambiar(true); } },
        onPointerUp: () => cambiar(false), onPointerCancel: () => cambiar(false), onPointerLeave: () => cambiar(false), onBlur: () => cambiar(false),
        // Mantener el dedo no debe abrir el menú del navegador ni marcar el texto.
        onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
        onKeyDown: (e: React.KeyboardEvent) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (!e.repeat) cambiar(true); } },
        onKeyUp: (e: React.KeyboardEvent) => { if (e.key === " " || e.key === "Enter") cambiar(false); },
    } : { onClick };
    return (
        <button type="button" className="md-accion" aria-label={texto === pista ? undefined : pista} aria-pressed={pulsado} title={atajo ? `Con el teclado: ${atajo}` : undefined} {...mantener} {...resto}>
            {icono ? <span className="md-icono" aria-hidden="true">{icono}</span> : null}{texto}
        </button>
    );
}

export interface MesaMuestra { id: string; etiqueta: string; css: string }

export function MesaMuestras({ etiqueta, opciones, valor, onCambio, children }: { etiqueta: string; opciones: MesaMuestra[]; valor: string; onCambio: (id: string) => void; children?: ReactNode }) {
    return (
        <div role="group" aria-label={etiqueta} className="mesa-muestras">
            {opciones.map((o) => (
                <button key={o.id} type="button" className={`mesa-muestra${o.css === "transparent" ? " mesa-muestra-transparente" : ""}`} style={o.css === "transparent" ? undefined : { background: o.css }} aria-label={o.etiqueta} title={o.etiqueta} aria-pressed={valor === o.id} onClick={() => onCambio(o.id)} />
            ))}
            {children}
        </div>
    );
}
