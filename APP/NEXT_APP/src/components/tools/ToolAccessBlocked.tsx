"use client";

import Link from "next/link";
import { type ToolAccessType } from "@/hooks/useToolAccess";

/** Lo que se ve en vez de una herramienta que no se puede abrir: qué pasa y qué hacer. */
const MENSAJE: Partial<Record<ToolAccessType, [titulo: string, texto: string]>> = {
    private: ["Esta herramienta está en arreglos.", "Vuelve a estar disponible cuando terminen los cambios."],
    admin_only: ["Esta herramienta pide entrar.", "Solo la usa quien administra el sitio."],
    blocked: ["Hiciste muchos intentos seguidos.", "Espera unos minutos y vuelve a abrir la herramienta."],
};
const SIN_RESPUESTA: [string, string] = ["No se pudo abrir la herramienta.", "Falló la conexión con el servidor. Inténtalo de nuevo."];

export function ToolAccessBlocked({ accessType, toolName }: { accessType: ToolAccessType; toolName?: string }) {
    const [titulo, texto] = MENSAJE[accessType] ?? SIN_RESPUESTA;
    return (
        <section className="ancho tool-bloqueada" role="status">
            {toolName ? <p className="tool-bloqueada-nombre">{toolName}</p> : null}
            <h2>{titulo}</h2>
            <p>{texto}</p>
            <div className="tool-bloqueada-salidas">
                {/* <a> y no Link: la página de acceso necesita su propia política de permisos para las llaves. */}
                {accessType === "admin_only" ? <a className="boton lleno" href="/acceso">Entrar</a> : null}
                {MENSAJE[accessType] ? null : <button type="button" className="boton lleno" onClick={() => window.location.reload()}>Reintentar</button>}
                <Link className="boton linea" href="/herramientas">Ver otras herramientas</Link>
            </div>
        </section>
    );
}
