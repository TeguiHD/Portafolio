import type { ReactNode, Ref } from "react";
import { LadoCabecera, MesaDos } from "./MesaDos";
import "@/components/tools/chile/chile.css";
import "./mesa-imagen.css";

/**
 * La mesa de dos lados de las herramientas de imagen: a un lado la imagen, con lo que se hace sobre ella; al otro, los
 * ajustes con la descarga. En el celular, `acompana` deja la imagen a la vista mientras se mueven los ajustes, y
 * `ajustesPrimero` los pone arriba (cuando ahí va el avance o un error).
 */
export function MesaImagen({ etiqueta, nombre, acciones, obra, ajustes, etiquetaAjustes, titulo = "Ajustes", descarga, acompana = false, ajustesPrimero = false }: {
    etiqueta: string; nombre: string; acciones?: ReactNode; obra: ReactNode; ajustes: ReactNode; etiquetaAjustes: string; titulo?: string; descarga?: ReactNode; acompana?: boolean; ajustesPrimero?: boolean;
}) {
    return (
        <div className="mi" data-acompana={acompana || undefined}>
            <MesaDos etiqueta={etiqueta} resultadoPrimero={ajustesPrimero} entrada={<div className="mi-obra"><LadoCabecera titulo={nombre}>{acciones}</LadoCabecera>{obra}</div>}
                resultado={<><LadoCabecera titulo={titulo}>{descarga}</LadoCabecera><div role="group" aria-label={etiquetaAjustes} className="mi-ajustes">{ajustes}</div></>} />
        </div>
    );
}

/** Donde se ve la imagen, y debajo la línea que dice qué se está viendo o qué hacer. `vista`: una sola imagen centrada, con alto fijo. */
export function MesaEscenario({ ref, vista = false, pista, cambios = 0, pulso, className = "", children }: {
    ref?: Ref<HTMLDivElement>; vista?: boolean; pista?: ReactNode; cambios?: number; pulso?: string | null; className?: string; children: ReactNode;
}) {
    return (
        <>
            <div ref={ref} className={`mesa-escenario${vista ? " mi-vista" : ""}${className ? ` ${className}` : ""}`} data-pulso={pulso ?? undefined}>{children}</div>
            <p className="mi-pista"><span role="status">{pista}</span>{cambios > 0 && <span className="mesa-cambios" aria-live="polite">{cambios} {cambios === 1 ? "cambio" : "cambios"}</span>}</p>
        </>
    );
}
