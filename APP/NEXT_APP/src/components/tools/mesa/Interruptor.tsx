import type { ReactNode } from "react";
import "./mesa-dos.css";

/**
 * Encender o apagar una opción: una casilla nativa con aspecto de interruptor (teclado, formulario y lector de pantalla
 * los da el navegador) y role="switch". No lleva el atributo `switch` de Safari: ahí activa el control propio de WebKit,
 * con su pista y su perilla internas, y el dibujo de mesa-dos.css (appearance: none + ::before) no se pudo probar encima.
 */
export function Interruptor({ activo, alCambiar, children }: { activo: boolean; alCambiar: (v: boolean) => void; children: ReactNode }) {
    return (
        <label className="md-interruptor">
            <input type="checkbox" role="switch" checked={activo} onChange={(e) => alCambiar(e.target.checked)} />
            <span>{children}</span>
        </label>
    );
}
