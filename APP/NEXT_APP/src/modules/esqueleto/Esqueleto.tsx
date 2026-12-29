import type { ReactNode } from "react";
import { InvitacionInstalar } from "@/components/pwa/InvitacionInstalar";
import { Barra } from "./Barra";
import { Pie } from "./Pie";
import { Secciones } from "./Secciones";
import { Adornos } from "@/modules/temporadas/Adornos";
import { anioDe } from "@/modules/temporadas/calendario";
import "./esqueleto.css";
import "@/modules/temporadas/base.css";

/**
 * Lo que comparten las páginas públicas: la barra y el pie.
 *
 * - `portada`: activa los estilos de sección, títulos y planos de profundidad de la portada.
 * - `soloOscuro`: para páginas cuyo interior todavía no se rediseña. Se quedan en oscuro y sin botón de tema,
 *   porque su contenido viejo no tiene versión clara.
 * - `barraQueda`: la barra se queda arriba de la página en vez de seguir a quien baja. Para lo que ocupa toda la pantalla, como el mapa.
 * - `anio`: el año del pie (el de Chile). Por omisión lo calcula aquí, que corre en el servidor. Un componente de cliente que usa el
 *   esqueleto (las páginas de error y de acceso) lo pasa desde su página de servidor, o `null`: así el navegador no pone
 *   su propio año al hidratar y el pie lo completa al montar.
 */
export function Esqueleto({ children, portada = false, soloOscuro = false, inicio, contacto, anio, barraQueda }: {
    children: ReactNode; portada?: boolean; soloOscuro?: boolean; inicio?: string; contacto?: string; anio?: number | null; barraQueda?: boolean;
}) {
    const clases = ["viva", soloOscuro && "solo-oscuro", portada && "viva-portada"].filter(Boolean).join(" ");
    return (
        <Secciones>
            <div className={clases}>
                <Barra inicio={inicio} contacto={contacto} conTema={!soloOscuro} queda={barraQueda} />
                {/* Los adornos de la temporada (Navidad, Halloween…): fuera de fecha no descargan nada. */}
                <Adornos />
                <div id="contenido" tabIndex={-1}>{children}</div>
                <Pie anioServidor={anio === undefined ? anioDe() : anio} />
                <div className="avisos" popover="manual" role="status" aria-live="polite" />
                <InvitacionInstalar />
            </div>
        </Secciones>
    );
}
