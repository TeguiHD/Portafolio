"use client";

/**
 * El único pedazo interactivo de la página 404: así la página puede salir del servidor.
 * Quien llega a un enlace roto en una pestaña nueva (o escribiendo la dirección) no tiene de dónde volver: history.back()
 * no hacía nada o salía a una página en blanco. Sin página de origen, lleva al inicio.
 */
export function VolverAtras() {
    // Es un enlace al inicio: si alguien lo toca antes de que cargue el código, igual sale de la página del error.
    return <a className="enlace-ir" href="/" onClick={(e) => { if (document.referrer && history.length > 1) { e.preventDefault(); history.back(); } }}>Volver atrás</a>;
}
