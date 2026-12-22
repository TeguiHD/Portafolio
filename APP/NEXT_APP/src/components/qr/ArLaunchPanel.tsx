"use client";

import { useEffect, useState } from "react";
import { ScanLine } from "lucide-react";
import { detectPlatform, sceneViewerIntent, type ArModel, type ArPlatform } from "@/lib/ar-launch";

/** Native world tracking belongs to Quick Look / Scene Viewer, not the inline 3D preview. */
export function ArLaunchPanel({ model, initialPlatform, qrSvg }: { model: ArModel; initialPlatform: ArPlatform; qrSvg: string }) {
    const [platform, setPlatform] = useState(initialPlatform);
    useEffect(() => { setPlatform(detectPlatform(navigator.userAgent, navigator.maxTouchPoints)); }, []);
    const hasNativeModel = platform === "ios" ? !!model.usdz : platform === "android" && !!model.glb;

    return (
        <section aria-labelledby="ar-placement-title" className="ar-poner">
            <h2 id="ar-placement-title">Colócalo en tu espacio</h2>
            <p>Pon el objeto sobre una mesa o el suelo y camina a su alrededor. Al mover el teléfono lo ves desde otro ángulo, y se queda en el lugar que elegiste.</p>

            <div className="ar-lanzar" data-ar-platform={platform}>
                {platform === "ios" && model.usdz ? (
                    // Quick Look exige un solo hijo img o picture: el texto del botón es un seudoelemento (ar.css).
                    <a rel="ar" href={model.usdz} aria-label="Ver en mi espacio" className="boton lleno">
                        <img src="/images/ar/place-model.svg" alt="" width={24} height={24} />
                    </a>
                ) : platform === "android" && model.glb ? (
                    <a href={sceneViewerIntent(model.glb, model.title)} className="boton lleno"><ScanLine size={24} aria-hidden="true" />Ver en mi espacio</a>
                ) : platform !== "other" ? (
                    <p role="status" className="ar-falta">Este enlace no incluye {platform === "ios" ? "el archivo USDZ para iPhone o iPad" : "el archivo GLB o glTF para Android"}. Pide a quien creó el QR que añada esa versión del modelo.</p>
                ) : (
                    <div className="ar-qr">
                        <div role="img" aria-label="Código QR para abrir este modelo en el móvil" dangerouslySetInnerHTML={{ __html: qrSvg }} />
                        <p>Escanea este código con la cámara del teléfono y abre el enlace.</p>
                    </div>
                )}
                {hasNativeModel && <p>{platform === "ios" ? "Abre Quick Look de Apple. Si muestra la pestaña Objeto, cambia a RA." : "Abre Scene Viewer de Google en modo de realidad aumentada. Si tu teléfono no la admite, puede mostrar solo la vista 3D."}</p>}
            </div>

            <ol className="ar-guia">
                <li><b>Abre la experiencia</b> Toca «Ver en mi espacio» y permite usar la cámara si el visor la pide.</li>
                <li><b>Encuentra una superficie</b> Mueve el teléfono lentamente sobre una mesa o el suelo, con buena luz, hasta que el visor deje colocar el objeto.</li>
                <li><b>Míralo por todos lados</b> Acércate o camina alrededor. Con los gestos del visor cambias su posición o su tamaño. Ya no necesitas mantener el QR frente a la cámara.</li>
            </ol>
            <details className="ar-ayuda">
                <summary>¿No aparece la cámara o detectamos otro dispositivo?</summary>
                <p>Si abriste el enlace dentro de una red social, ábrelo en Safari (iPhone o iPad) o en Chrome (Android). En Android hace falta un dispositivo compatible, con los servicios de realidad aumentada de Google al día. Elegir un dispositivo aquí no le agrega compatibilidad al navegador.</p>
                <div className="ar-equipos" role="group" aria-label="Elegir dispositivo">
                    {([ ["ios", "iPhone / iPad"], ["android", "Android"], ["other", "Computador"] ] as const).map(([value, label]) => <button key={value} type="button" aria-pressed={platform === value} onClick={() => setPlatform(value)}>{label}</button>)}
                </div>
            </details>
        </section>
    );
}
