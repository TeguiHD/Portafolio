"use client";

import { abrirPregunta } from "./pregunta";

/**
 * Confirmación con el diseño del panel, en lugar de `confirm()` del navegador.
 *
 *     if (!(await confirmar({ titulo: "¿Eliminar la propuesta?", detalle: "No se puede deshacer.", accion: "Eliminar", peligro: true }))) return;
 *
 * Foco atrapado, Escape cancela y el fondo queda inerte. Si ya hay una ventana abierta, pregunta dentro de ella (pregunta.ts).
 * El texto va con textContent: nunca se interpreta como HTML. Estilos en armazon.css (.ad-confirmar).
 */
export interface OpcionesConfirmar {
    titulo: string;
    detalle?: string;
    /** Texto del botón que confirma. */
    accion?: string;
    cancelar?: string;
    /** Acción destructiva: el botón va en color de alerta. */
    peligro?: boolean;
}

export function confirmar({ titulo, detalle, accion = "Confirmar", cancelar = "Cancelar", peligro = false }: OpcionesConfirmar): Promise<boolean> {
    if (typeof document === "undefined") return Promise.resolve(false);
    return new Promise((resolver) => {
        const crear = <K extends "h2" | "p" | "div">(e: K, texto = "") => { const x = document.createElement(e); x.textContent = texto; return x; };
        const boton = (texto: string, clase: string) => { const x = document.createElement("button"); x.type = "button"; x.className = clase; x.textContent = texto; return x; };
        const no = boton(cancelar, "ad-confirmar-no"), si = boton(accion, peligro ? "ad-confirmar-si ad-confirmar-peligro" : "ad-confirmar-si"), fila = crear("div"); fila.append(no, si);
        const { cerrar, alCerrar } = abrirPregunta(crear("h2", titulo), detalle ? crear("p", detalle) : null, fila);

        let respuesta = false; void alCerrar.then(() => resolver(respuesta));
        no.addEventListener("click", cerrar);
        si.addEventListener("click", () => { respuesta = true; cerrar(); });
        // En lo destructivo el foco parte en «Cancelar»: un Enter apresurado no borra nada.
        (peligro ? no : si).focus();
    });
}
