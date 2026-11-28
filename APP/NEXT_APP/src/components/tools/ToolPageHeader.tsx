import type { CSSProperties } from "react";
import { TOOL_ICONS } from "./ToolIcons";
import { DEFAULT_TOOL_REGISTRY } from "@/lib/tool-registry";
import { COLOR_CATEGORIA } from "@/modules/landing/viva/siglas";
import { sinCortes } from "@/lib/sin-cortes";

const CATALOGO = new Map(DEFAULT_TOOL_REGISTRY.map((t) => [t.slug, t]));
/** Lo que corre entero en el navegador (30 de 33, verificado en el código el 24-11-2026; el registro de uso no manda contenido).
 *  Las demás traen su `donde` en el registro: regex (IA), dns (servidor) y qr (vista 3D). */
const NAVEGADOR = "Funciona en tu navegador: lo que escribes o subes no sale de tu equipo.";

/**
 * La misma cabecera en todas: el ícono de su familia, el nombre y la línea del catálogo, y dónde se procesa. Va a la
 * izquierda, alineada con la mesa de trabajo (rediseño del 28-11). Las que ya usan la mesa de dos lados dicen dónde se
 * procesa en su línea de estado (`conDonde={false}` y `dondeSeProcesa`).
 */
export function dondeSeProcesa(slug: string): string {
    return CATALOGO.get(slug)?.donde ?? NAVEGADOR;
}

export function ToolPageHeader({ slug, conDonde = true }: { slug: string; conDonde?: boolean }) {
    const t = CATALOGO.get(slug);
    const Icon = TOOL_ICONS[slug];
    const color = COLOR_CATEGORIA[t?.publicCategory ?? ""] ?? "#5eead4";
    return (
        <header className="tool-page-heading th" style={{ "--c": color } as CSSProperties}>
            <div className="th-titulo">
                {Icon && <span className="th-icono"><Icon aria-hidden="true" /></span>}
                <h1>{t?.name ?? slug}</h1>
            </div>
            {t ? <p>{sinCortes(t.description)}</p> : null}
            {conDonde ? <p className="th-donde">{dondeSeProcesa(slug)}</p> : null}
        </header>
    );
}
