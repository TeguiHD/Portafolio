"use client";

import { useEffect, useState } from "react";
import { Accion } from "./MesaDos";
import { descargarTexto } from "@/lib/tools/descargar";

/** El QR de un enlace ya hecho, para imprimirlo o mostrarlo. Se dibuja en el navegador y la librería llega recién aquí. */
export function QrDeEnlace({ enlace, nombre }: { enlace: string; nombre: string }) {
    const [svg, setSvg] = useState<string | null | undefined>(undefined);
    useEffect(() => {
        let vigente = true;
        const reloj = setTimeout(async () => {
            try {
                const { renderQRToSVG } = await import("@/utils/qr-renderer");
                const s = await renderQRToSVG({ text: enlace, size: 480, fg: "#0b1220", bg: "#ffffff", style: "square", eyeStyle: "square", level: "M" });
                if (vigente) setSvg(s);
            } catch { if (vigente) setSvg(null); } // más de 2.300 letras no caben en un QR
        }, 250);
        return () => { vigente = false; clearTimeout(reloj); };
    }, [enlace]);
    if (svg === null) return <p className="cl-nota">El enlace es muy largo para un QR: acorta el texto.</p>;
    return (
        <div className="en-qr">
            {svg ? <img src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`} width={180} height={180} alt="Código QR del enlace" /> : <span className="en-qr-hueco" />}
            <div>
                <p className="cl-nota">Al leerlo con la cámara se abre el mismo enlace. {enlace.length > 300 ? "Lleva mucho texto, así que imprímelo grande." : "Pruébalo antes de imprimirlo."}</p>
                <Accion disabled={!svg} onClick={() => svg && descargarTexto(svg, `${nombre}.svg`, "image/svg+xml")}>Descargar QR (SVG)</Accion>
            </div>
        </div>
    );
}
