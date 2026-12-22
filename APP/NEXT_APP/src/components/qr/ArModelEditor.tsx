"use client";

import { useState } from "react";
import { Accion, Campo } from "@/components/tools/mesa/MesaDos";
import { arQuery, parseArParams } from "@/lib/ar-launch";
import { AR_DEMO } from "@/lib/ar-demo";
import type { ARData } from "@/utils/qr-data-formats";

export function arValidation(data: ARData): string | null {
    const model = parseArParams({ t: data.title, glb: data.glb, usdz: data.usdz, p: data.poster });
    if (data.glb?.trim() && !model?.glb) return "El modelo 3D debe ser una URL HTTPS pública que termine en .glb o .gltf, sin usuario ni contraseña en la URL.";
    if (data.usdz?.trim() && !model?.usdz) return "El archivo para iPhone debe ser una URL HTTPS que termine en .usdz.";
    if (data.poster?.trim() && !model?.poster) return "La portada debe usar HTTPS y terminar en .png, .jpg, .jpeg o .webp.";
    return null;
}

export function ArModelEditor({ data, onChange }: { data: ARData; onChange: (value: ARData) => void }) {
    const [preview, setPreview] = useState<string | null>(null);
    const model = parseArParams({ t: data.title, glb: data.glb, usdz: data.usdz, p: data.poster });
    const invalid = arValidation(data), query = model ? arQuery(model) : "", abierta = !!preview && preview === query;
    return (
        <>
            <p className="cl-nota">Al abrir el QR, tu modelo se puede poner en la habitación con la cámara del teléfono. Los archivos deben estar publicados en una dirección con HTTPS.</p>
            <div className="md-fila-acciones"><Accion onClick={() => { onChange(AR_DEMO); setPreview(null); }}>Usar modelo de ejemplo</Accion></div>
            <Campo etiqueta="Nombre de la experiencia" htmlFor="ar-title"><input id="ar-title" className="cl-entrada cl-chica" value={data.title} maxLength={80} placeholder="Ej. Sillón de diseño, plato del día…" onChange={(e) => onChange({ ...data, title: e.target.value })} /></Campo>
            <Campo etiqueta="Modelo 3D (GLB o glTF)" htmlFor="ar-glb"><input id="ar-glb" className="cl-entrada cl-chica" aria-describedby="ar-glb-hint" type="url" value={data.glb ?? ""} placeholder="https://tu-sitio.com/producto.glb" onChange={(e) => onChange({ ...data, glb: e.target.value })} /><p id="ar-glb-hint" className="cl-nota">Para Android y la vista 3D.</p></Campo>
            <Campo etiqueta="Versión para iPhone y iPad (USDZ)" htmlFor="ar-usdz"><input id="ar-usdz" className="cl-entrada cl-chica" aria-describedby="ar-usdz-hint" type="url" value={data.usdz ?? ""} placeholder="https://tu-sitio.com/producto.usdz" onChange={(e) => onChange({ ...data, usdz: e.target.value })} /><p id="ar-usdz-hint" className="cl-nota">Sin este archivo, en un iPhone se ve en 3D pero no se puede poner en la habitación.</p></Campo>
            <dl className="cl-filas" data-cortas="">
                <div className="cl-fila"><dt>Android y vista 3D</dt><dd className={model?.glb ? "md-ok" : "md-tenue"}>{model?.glb ? "Formato incluido" : "Falta el GLB"}</dd></div>
                <div className="cl-fila"><dt>iPhone y iPad</dt><dd className={model?.usdz ? "md-ok" : "md-tenue"}>{model?.usdz ? "Formato incluido" : "Falta el USDZ"}</dd></div>
            </dl>
            {invalid ? <p role="alert" className="cl-nota md-mal">{invalid}</p> : null}
            <div className="md-fila-acciones">
                <Accion disabled={!model?.glb || !!invalid} aria-expanded={abierta} aria-controls="ar-model-preview" onClick={() => setPreview(abierta ? null : query)}>{abierta ? "Cerrar vista previa" : "Previsualizar modelo 3D"}</Accion>
                {model && !invalid ? <a href={`/ar?${query}`} target="_blank" rel="noopener noreferrer" className="md-accion">Probar experiencia<span className="sr-only"> (otra pestaña)</span></a> : null}
            </div>
            {abierta && !invalid ? <iframe id="ar-model-preview" key={preview} src={`/ar/preview?${preview}`} title="Vista previa interactiva del modelo 3D" className="qr-marco-3d" referrerPolicy="no-referrer" /> : null}
            {data.glb === AR_DEMO.glb ? <p className="cl-nota">Modelo Astronaut de Poly, licencia CC BY. <a href="https://modelviewer.dev/examples/augmentedreality/" target="_blank" rel="noopener noreferrer">Fuente y atribución</a>.</p> : null}
            <details className="md-desplegable">
                <summary>Portada y cómo preparar el modelo</summary>
                <Campo etiqueta="Imagen de portada" ayuda="opcional" htmlFor="ar-poster"><input id="ar-poster" className="cl-entrada cl-chica" type="url" value={data.poster ?? ""} placeholder="https://tu-sitio.com/producto.webp" onChange={(e) => onChange({ ...data, poster: e.target.value })} /></Campo>
                <p className="cl-nota">El servidor de los modelos debe permitir que otras páginas los carguen (CORS). Para probarlo en la habitación, abre el QR en un celular compatible y toca «Ver en mi espacio». <a href="/ar" target="_blank" rel="noopener noreferrer">Guía de realidad aumentada</a></p>
            </details>
        </>
    );
}
