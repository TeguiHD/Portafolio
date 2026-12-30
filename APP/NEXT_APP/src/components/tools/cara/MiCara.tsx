"use client";

import { useState, type MouseEvent } from "react";
import { ToolPageHeader } from "@/components/tools/ToolPageHeader";
import { ToolAccessBlocked } from "@/components/tools/ToolAccessBlocked";
import { Estado, LadoCabecera, MesaDos } from "@/components/tools/mesa/MesaDos";
import { useToolTracking } from "@/hooks/useDebounce";
import { useToolAccess } from "@/hooks/useToolAccess";
import "@/components/tools/chile/chile.css";
import "./cara.css";

const SLUG = "mi-cara-en-internet";
/** Leído en los propios sitios el 30-12-2026: condiciones, privacidad y formulario de cada uno. */
const SITIOS = [
    { n: "ProFaceFinder", dice: "Sus condiciones prohíben investigar a otras personas. Dice que borra la foto al terminar. Ver los enlaces se paga; sacarte es gratis y no pide documento.", buscar: "https://profacefinder.com/es/", sacar: "https://profacefinder.com/es/solicitud-de-exclusion/" },
    { n: "FaceCheck.ID", dice: "Dice que bota la foto después de leer la cara, y la miniatura a las 24 horas. Sacarte es gratis: pide una selfi o un documento con los datos tapados.", buscar: "https://facecheck.id/es", sacar: "https://facecheck.id/Face-Search/RemoveMyPhotos" },
    { n: "PimEyes", dice: "Da tres búsquedas gratis, y los planes pagados muestran de qué página es cada foto. Para sacarte pide una foto, tu correo y un documento con los datos tapados.", buscar: "https://pimeyes.com/en", sacar: "https://pimeyes.com/en/opt-out-request-form" },
] as const;

export function MiCara() {
    const { isLoading, isAuthorized, accessType, toolName } = useToolAccess(SLUG);
    const { trackImmediate } = useToolTracking(SLUG);
    const [permiso, setPermiso] = useState(false), [falta, setFalta] = useState(false);
    if (isLoading) return null;
    if (!isAuthorized) return <ToolAccessBlocked accessType={accessType} toolName={toolName || "Mi cara en internet"} />;

    const abre = (e: MouseEvent, tipo: string) => { if (tipo === "buscar" && !permiso) { e.preventDefault(); setFalta(true); return; } trackImmediate("process", { type: tipo }); };
    const entrada = (
        <>
            <LadoCabecera titulo="Antes de buscar" />
            <label className="mc-permiso"><input type="checkbox" checked={permiso} aria-describedby="mc-falta" onChange={(e) => { setPermiso(e.target.checked); setFalta(false); }} /><span>Soy mayor de edad, y la foto que voy a usar es mía o de alguien que me dio permiso.</span></label>
            <p id="mc-falta" className="cl-estado cl-mal" role="alert">{falta ? "Marca la casilla para abrir la búsqueda." : ""}</p>
            <p className="cl-nota">Son buscadores de otras empresas. La foto se la subes a ellas, no a esta página.</p>
            <p className="cl-nota">Buscar la cara de otra persona sin que lo sepa puede ponerla en peligro.</p>
        </>
    );
    const resultado = (
        <>
            <LadoCabecera titulo="Dónde buscar" />
            <ul className="mc-sitios">{SITIOS.map((s) => (
                <li key={s.n}>
                    <h3>{s.n}</h3><p>{s.dice}</p>
                    <div className="mc-enlaces">
                        <a href={s.buscar} target="_blank" rel="noopener noreferrer" aria-disabled={!permiso || undefined} onClick={(e) => abre(e, "buscar")}>Buscar mi cara<span className="sr-only"> en {s.n}</span></a>
                        <a href={s.sacar} target="_blank" rel="noopener noreferrer" onClick={(e) => abre(e, "sacar")}>Pedir que me saquen<span className="sr-only"> de {s.n}</span></a>
                    </div>
                </li>
            ))}</ul>
            <p className="cl-nota mc-nota">Salir de un buscador no borra la foto del sitio donde está: eso se le pide a ese sitio. Si es una foto íntima o privada, <a href="https://support.google.com/websearch/answer/2744324?hl=es" target="_blank" rel="noopener noreferrer">Google también puede sacarla de sus resultados</a>.</p>
            <Estado partes={["Condiciones leídas el 30 de diciembre de 2026."]} />
        </>
    );
    return (
        <div className="tool-page">
            <main className="tool-main pt-24 pb-12 sm:pt-28 sm:pb-16">
                <ToolPageHeader slug={SLUG} conDonde={false} />
                <MesaDos etiqueta="Mi cara en internet" entrada={entrada} resultado={resultado} />
            </main>
        </div>
    );
}
