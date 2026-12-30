"use client";

import { ToolPageHeader } from "@/components/tools/ToolPageHeader";

import { useCallback, useEffect, useRef, useState } from "react";
import { LoaderCircle } from "lucide-react";
import Cropper, { type Area } from "react-easy-crop";
import { useToolTracking } from "@/hooks/useDebounce";
import { useToolAccess } from "@/hooks/useToolAccess";
import { ToolAccessBlocked } from "@/components/tools/ToolAccessBlocked";
import { ImageDropzone, useSinAbrirArchivoSoltado } from "@/components/tools/ImageDropzone";

import { SubjectBrush, type SubjectBrushHandle } from "@/components/tools/SubjectBrush";
import { BackgroundProcessor } from "@/components/tools/BackgroundProcessor";
import { calcularMascaraSujeto, esCancelacion, mensajeErrorDetector, type MascaraSujeto } from "@/lib/tools/mascara-sujeto";
import { bboxFromAlpha, bboxFromMask, fitCropToSubject, scaleRect, type Rect } from "@/lib/crop-geometry";
import { Accion, Selector } from "@/components/tools/mesa/MesaDos";
import { MesaEscenario, MesaImagen } from "@/components/tools/mesa/MesaImagen";
import { MesaBarra, MesaBoton, MesaGrupo } from "@/components/tools/mesa/MesaRail";
import { Rango } from "@/components/tools/mesa/Controles";
import { IconoCuadricula, IconoDescargar, IconoEncuadre, IconoGirar, IconoGoma, IconoPincel, IconoRestablecer, IconoVarita } from "@/components/tools/mesa/MesaIcons";
import { canvasToBlob, loadImageSource, type ExportMimeType } from "@/lib/tools/image-processing";
import { FORMATOS_SALIDA, avisoFormato, formatoSalida } from "@/lib/tools/formato-salida";
import { descargarBlob, nombreArchivo } from "@/lib/tools/descargar";

/** El trazo de «Marcar sujeto» se dibuja encima de la foto: un color que casi nunca está en ella. */
const TRAZO = "#EC4899";

const PRESETS: { name: string; aspect: number; label: string }[] = [
    { name: "Original", aspect: 0, label: "Proporción original" },
    { name: "1:1", aspect: 1, label: "cuadrado" },
    { name: "16:9", aspect: 16 / 9, label: "video" },
    { name: "9:16", aspect: 9 / 16, label: "historia" },
    { name: "4:3", aspect: 4 / 3, label: "foto" },
    { name: "3:2", aspect: 3 / 2, label: "paisaje" },
    { name: "4:5", aspect: 4 / 5, label: "publicación" },
];

function getRadianAngle(rotation: number) {
    return (rotation * Math.PI) / 180;
}

function rotateSize(width: number, height: number, rotation: number) {
    const radians = getRadianAngle(rotation);

    return {
        width: Math.abs(Math.cos(radians) * width) + Math.abs(Math.sin(radians) * height),
        height: Math.abs(Math.sin(radians) * width) + Math.abs(Math.cos(radians) * height),
    };
}

/**
 * Genera el archivo del recorte (solo al descargar). `pixelCrop` viene de react-easy-crop y está en la caja de la
 * imagen ya rotada; se dibuja directo en un lienzo del tamaño del recorte, sin el lienzo rotado completo intermedio.
 */
async function exportarRecorte(image: HTMLImageElement, pixelCrop: Area, rotation: number, tipo: ExportMimeType, calidad: number) {
    const safeWidth = Math.max(1, Math.round(pixelCrop.width));
    const safeHeight = Math.max(1, Math.round(pixelCrop.height));
    const rotatedBounds = rotateSize(image.naturalWidth, image.naturalHeight, rotation);
    const outputCanvas = document.createElement("canvas");
    const outputContext = outputCanvas.getContext("2d");

    if (!outputContext) {
        throw new Error("No se pudo exportar el recorte");
    }

    outputCanvas.width = safeWidth;
    outputCanvas.height = safeHeight;
    // JPEG no guarda transparencia: las esquinas que deja una rotación saldrían negras.
    if (tipo === "image/jpeg") {
        outputContext.fillStyle = "#ffffff";
        outputContext.fillRect(0, 0, safeWidth, safeHeight);
    }
    outputContext.translate(-pixelCrop.x, -pixelCrop.y);
    outputContext.translate(rotatedBounds.width / 2, rotatedBounds.height / 2);
    outputContext.rotate(getRadianAngle(rotation));
    outputContext.translate(-image.naturalWidth / 2, -image.naturalHeight / 2);
    outputContext.drawImage(image, 0, 0);

    try {
        return await canvasToBlob(outputCanvas, tipo, calidad);
    } finally {
        outputCanvas.width = outputCanvas.height = 0;
    }
}

export default function ImageCropperPage() {
    const { isLoading, isAuthorized, accessType, toolName } = useToolAccess("recortar-imagen");
    const { trackImmediate } = useToolTracking("recortar-imagen");
    useSinAbrirArchivoSoltado();
    const [sourceImage, setSourceImage] = useState<string | null>(null);
    const [sourceFile, setSourceFile] = useState<File | null>(null);
    const [crop, setCrop] = useState({ x: 0, y: 0 });
    const [zoom, setZoom] = useState(1);
    const [rotation, setRotation] = useState(0);
    const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
    const [selectedPreset, setSelectedPreset] = useState(0);
    const [formato, setFormato] = useState<ExportMimeType>("image/png");
    const [calidad, setCalidad] = useState(0.9);
    const [exportando, setExportando] = useState(false);
    const [aviso, setAviso] = useState<string | null>(null);
    const [imageDimensions, setImageDimensions] = useState<{ width: number; height: number } | null>(null);
    const [error, setError] = useState<string | null>(null);
    const imagenRef = useRef<HTMLImageElement | null>(null);
    const sourceVersion = useRef(0);
    const [showGrid, setShowGrid] = useState(true);
    const [descargado, setDescargado] = useState(false);

    // «Encajar al sujeto»: la máscara sale del worker de quitar-fondo y se guarda por imagen,
    // así cambiar margen, proporción o pincel no vuelve a correr el modelo.
    const [mode, setMode] = useState<"crop" | "subject">("crop");
    const [brushSize, setBrushSize] = useState(0.06);
    const [paddingRatio, setPaddingRatio] = useState(0.08);
    const [subjectBusy, setSubjectBusy] = useState(false);
    const [subjectLabel, setSubjectLabel] = useState<string | null>(null);
    const [progresoSujeto, setProgresoSujeto] = useState<number | null>(null);
    const [cajaSujeto, setCajaSujeto] = useState<Rect | null>(null);
    const [snapKey, setSnapKey] = useState(0);
    const [initialArea, setInitialArea] = useState<Area | null>(null);
    const brushRef = useRef<SubjectBrushHandle | null>(null);
    const procesadorRef = useRef<BackgroundProcessor | null>(null);
    const mascaraRef = useRef<{ version: number; mascara: MascaraSujeto } | null>(null);
    const ocupadoRef = useRef<number | null>(null);
    // La URL blob: de la imagen es de esta página (el recuadro de carga se desmonta): se libera al cambiarla o al salir.
    const urlFuenteRef = useRef<string | null>(null);
    const soltarUrlFuente = useCallback((siguiente: string | null) => {
        if (urlFuenteRef.current && urlFuenteRef.current !== siguiente) URL.revokeObjectURL(urlFuenteRef.current);
        urlFuenteRef.current = siguiente;
    }, []);

    const aspectoDe = (indice: number) => PRESETS[indice].aspect || (imageDimensions ? imageDimensions.width / imageDimensions.height : 4 / 3);
    const aspect = aspectoDe(selectedPreset);
    const formatoActual = formatoSalida(formato);

    useEffect(() => {
        return () => {
            sourceVersion.current += 1;
            procesadorRef.current?.cancel();
            soltarUrlFuente(null);
        };
    }, [soltarUrlFuente]);

    /** Corta la detección en curso (termina el worker); si no hay ninguna, deja el modelo cargado. */
    const cancelarDeteccion = useCallback(() => {
        if (ocupadoRef.current !== null) procesadorRef.current?.cancel();
        ocupadoRef.current = null;
    }, []);

    const handleImageLoad = useCallback((file: File, url: string) => {
        const version = ++sourceVersion.current;
        cancelarDeteccion();
        soltarUrlFuente(url);
        imagenRef.current = null;
        mascaraRef.current = null;
        setImageDimensions(null);
        setSubjectBusy(false);
        setProgresoSujeto(null);
        setSourceImage(url);
        setSourceFile(file);
        setFormato(formatoSalida(file.type).tipo);
        setExportando(false);
        setAviso(null);
        setCroppedAreaPixels(null);
        setCrop({ x: 0, y: 0 });
        setZoom(1);
        setRotation(0);
        setError(null);
        setMode("crop");
        setInitialArea(null);
        setCajaSujeto(null);
        setSubjectLabel(null);
        setDescargado(false);

        void loadImageSource(url).then((image) => {
            if (version !== sourceVersion.current) return;
            imagenRef.current = image;
            setImageDimensions({ width: image.naturalWidth, height: image.naturalHeight });
        }).catch(() => { if (version === sourceVersion.current) setError("No se pudo leer la imagen"); });
    }, [cancelarDeteccion, soltarUrlFuente]);

    const handleClear = useCallback(() => {
        sourceVersion.current += 1;
        cancelarDeteccion();
        soltarUrlFuente(null);
        imagenRef.current = null;
        mascaraRef.current = null;
        setSubjectBusy(false);
        setProgresoSujeto(null);
        setSourceImage(null);
        setSourceFile(null);
        setCroppedAreaPixels(null);
        setImageDimensions(null);
        setExportando(false);
        setAviso(null);
        setCajaSujeto(null);
        setSubjectLabel(null);
        setError(null);
    }, [cancelarDeteccion, soltarUrlFuente]);

    const onCropComplete = useCallback((_: Area, croppedAreaPixels: Area) => {
        setCroppedAreaPixels(croppedAreaPixels);
        setDescargado(false);
    }, []);

    const handleDownload = useCallback(async () => {
        const imagen = imagenRef.current;
        if (!imagen || !croppedAreaPixels || !sourceFile || exportando) return;
        const version = sourceVersion.current;
        const pedido = formatoSalida(formato);
        setExportando(true);
        setError(null);
        try {
            const blob = await exportarRecorte(imagen, croppedAreaPixels, rotation, pedido.tipo, calidad);
            if (version !== sourceVersion.current) return;
            const recibido = formatoSalida(blob.type);
            descargarBlob(blob, `${nombreArchivo(sourceFile.name, "imagen")}_recorte.${recibido.extension}`); trackImmediate("download");
            setAviso(avisoFormato(pedido, recibido));
            setDescargado(true);
        } catch {
            if (version === sourceVersion.current) setError("No se pudo generar el archivo. Si la imagen es muy grande, prueba con un recorte más pequeño.");
        } finally {
            if (version === sourceVersion.current) setExportando(false);
        }
    }, [croppedAreaPixels, sourceFile, exportando, formato, rotation, calidad, trackImmediate]);

    const handleResetCrop = useCallback(() => {
        setInitialArea(null);
        setCajaSujeto(null);
        setSubjectLabel(null);
        setDescargado(false);
        setCrop({ x: 0, y: 0 });
        setZoom(1);
        setRotation(0);
        setSelectedPreset(0);
        setError(null);
    }, []);

    /** Encuadra la caja del sujeto (px de la imagen) con margen y proporción; remonta el cropper para aplicarlo. */
    const aplicarEncaje = useCallback((caja: Rect, aspecto: number, margen: number) => {
        if (!imageDimensions) return;
        setInitialArea(fitCropToSubject(caja, imageDimensions, { aspect: aspecto, paddingRatio: margen }));
        setSnapKey((k) => k + 1);
        setRotation(0);
        setMode("crop");
        setDescargado(false);
    }, [imageDimensions]);

    const elegirProporcion = (indice: number) => {
        setSelectedPreset(indice);
        if (cajaSujeto && mode === "crop") aplicarEncaje(cajaSujeto, aspectoDe(indice), paddingRatio);
    };

    const cambiarMargen = (margen: number) => {
        setPaddingRatio(margen);
        if (cajaSujeto && mode === "crop") aplicarEncaje(cajaSujeto, aspect, margen);
    };

    const cambiarRotacion = (grados: number) => {
        setRotation(grados);
        // La caja del sujeto está en la imagen sin rotar: deja de valer para reencuadrar.
        setCajaSujeto(null);
    };

    const handleSnapToSubject = useCallback(async () => {
        const imagen = imagenRef.current;
        if (!imagen || !imageDimensions) return;
        const version = sourceVersion.current;
        const brush = mode === "subject" ? brushRef.current : null;
        const conTrazos = brush?.hasStrokes() ?? false;
        setSubjectBusy(true);
        setError(null);
        setSubjectLabel("Iniciando el detector");
        setProgresoSujeto(null);
        const guardada = mascaraRef.current;
        let mascara = guardada && guardada.version === version ? guardada.mascara : null;
        let fallo: unknown = null;

        try {
            if (!mascara) {
                ocupadoRef.current = version;
                try {
                    const procesador = procesadorRef.current ?? new BackgroundProcessor();
                    procesadorRef.current = procesador;
                    mascara = await calcularMascaraSujeto(imagen, procesador, (etiqueta, fraccion) => {
                        if (version !== sourceVersion.current) return;
                        setSubjectLabel(etiqueta);
                        setProgresoSujeto(fraccion);
                    });
                    if (version !== sourceVersion.current) return;
                    mascaraRef.current = { version, mascara };
                } catch (causa) {
                    if (version !== sourceVersion.current || esCancelacion(causa)) return;
                    console.warn("Detector de sujetos no disponible", causa);
                    fallo = causa;
                } finally {
                    if (ocupadoRef.current === version) ocupadoRef.current = null;
                }
            }

            let caja: Rect | null = null;
            if (mascara) {
                // Pincel ∩ segmentación; si la segmentación no ve nada dentro del trazo, vale la pincelada sola.
                const trazo = brush && conTrazos ? brush.getMask(mascara.ancho, mascara.alto) : null;
                const encontrada =
                    bboxFromAlpha(mascara.alfa, mascara.ancho, mascara.alto, 64, trazo) ??
                    (trazo ? bboxFromMask(trazo, mascara.ancho, mascara.alto) : null);
                if (encontrada) caja = scaleRect(encontrada, 1 / mascara.escala);
            } else if (brush && conTrazos) {
                const gw = Math.min(512, imageDimensions.width);
                const gh = Math.max(1, Math.round((gw * imageDimensions.height) / imageDimensions.width));
                const trazo = brush.getMask(gw, gh);
                const encontrada = trazo ? bboxFromMask(trazo, gw, gh) : null;
                if (encontrada) caja = scaleRect(encontrada, imageDimensions.width / gw);
            }

            if (!caja) {
                setSubjectLabel(null);
                setError(fallo ? mensajeErrorDetector(fallo) : "No se detectó ningún sujeto. Usa «Marcar sujeto», pinta encima de lo que quieres conservar e inténtalo de nuevo.");
                return;
            }

            setCajaSujeto(caja);
            aplicarEncaje(caja, PRESETS[selectedPreset].aspect || imageDimensions.width / imageDimensions.height, paddingRatio);
            setSubjectLabel(mascara ? "Recorte ajustado al sujeto" : "Encaje por pincelada: el detector no respondió");
        } finally {
            if (version === sourceVersion.current) {
                setSubjectBusy(false);
                setProgresoSujeto(null);
            }
        }
    }, [imageDimensions, mode, selectedPreset, paddingRatio, aplicarEncaje]);

    if (isLoading) {
        return (
            <div className="min-h-screen bg-[#0F1724] flex items-center justify-center">
                <div className="w-8 h-8 border-2 border-accent-1 border-t-transparent rounded-full animate-spin" />
            </div>
        );
    }

    if (!isAuthorized) {
        return <ToolAccessBlocked accessType={accessType} toolName={toolName || "Recortador de imágenes"} />;
    }

    const pista = subjectBusy ? `${subjectLabel ?? "Buscando el sujeto"}${progresoSujeto !== null ? `, ${Math.round(progresoSujeto * 100)} %` : "…"}`
        : exportando ? "Generando el archivo…"
        : mode === "subject" ? "Pinta sobre lo que quieres conservar y luego «Encajar al sujeto»" : aviso ?? subjectLabel ?? "Arrastra la imagen para encuadrar";
    const rotacionVisible = rotation > 180 ? rotation - 360 : rotation;
    const medida = croppedAreaPixels ? { ancho: Math.round(croppedAreaPixels.width), alto: Math.round(croppedAreaPixels.height) } : imageDimensions ? { ancho: imageDimensions.width, alto: imageDimensions.height } : null;
    const controlMargen = <Rango id="subject-padding" etiqueta="Margen" valor={paddingRatio} min={0} max={0.3} paso={0.01} lectura={`${Math.round(paddingRatio * 100)} %`} alCambiar={cambiarMargen} />;

    return (
        <div className="tool-page">
            <main className="tool-main pb-12 pt-20 sm:pt-24">
                <ToolPageHeader slug="recortar-imagen" />
                {!sourceImage ? (
                    <ImageDropzone onImageLoad={handleImageLoad} label="Elegir la imagen que vas a recortar" />
                ) : (
                    <MesaImagen etiqueta="Editor de recorte" nombre={sourceFile?.name ?? "Imagen"} titulo="Recorte" etiquetaAjustes="Ajustes del recorte"
                        acciones={<MesaBoton pista="Cambiar imagen" onClick={handleClear} />}
                        descarga={<Accion principal aria-label={`Descargar recorte ${formatoActual.nombre}`} onClick={() => { void handleDownload(); }} disabled={!croppedAreaPixels || !imageDimensions || exportando || mode !== "crop"} icono={exportando ? <LoaderCircle className="mi-gira" /> : <IconoDescargar listo={descargado} />}>Descargar {formatoActual.nombre}</Accion>}
                        obra={<>
                            <MesaEscenario pista={pista} className="mi-recorte">
                                {mode === "subject" ? (
                                    <SubjectBrush ref={brushRef} imageSrc={sourceImage} brushSize={brushSize} accentColor={TRAZO} />
                                ) : imageDimensions ? (
                                    <Cropper key={snapKey} image={sourceImage} crop={crop} zoom={zoom} rotation={rotation} aspect={aspect} initialCroppedAreaPixels={initialArea ?? undefined} maxZoom={5} showGrid={showGrid}
                                        onCropChange={setCrop}
                                        onZoomChange={setZoom}
                                        onRotationChange={cambiarRotacion}
                                        onCropComplete={onCropComplete} />
                                ) : null}
                            </MesaEscenario>
                            <MesaBarra etiqueta="Herramientas de recorte">
                                <MesaGrupo etiqueta="Modo de edición">
                                    <MesaBoton pista="Recortar" icono={<IconoEncuadre />} pulsado={mode === "crop"} onClick={() => setMode("crop")} />
                                    <MesaBoton pista="Marcar sujeto" icono={<IconoPincel />} pulsado={mode === "subject"} onClick={() => setMode("subject")} />
                                </MesaGrupo>
                                <MesaBoton pista="Encajar al sujeto" icono={<IconoVarita />} disabled={subjectBusy || !imageDimensions} onClick={() => { void handleSnapToSubject(); }} />
                                {mode === "crop" ? <>
                                    <MesaBoton pista="Girar 90°" icono={<IconoGirar />} onClick={() => cambiarRotacion((rotation + 90) % 360)} />
                                    <MesaBoton pista="Mostrar cuadrícula" texto="Cuadrícula" icono={<IconoCuadricula />} pulsado={showGrid} onClick={() => setShowGrid(!showGrid)} />
                                    <MesaBoton pista="Restablecer encuadre" texto="Restablecer" icono={<IconoRestablecer />} onClick={handleResetCrop} />
                                </> : <MesaBoton pista="Limpiar trazos" icono={<IconoGoma />} disabled={subjectBusy} onClick={() => brushRef.current?.clear()} />}
                            </MesaBarra>
                        </>}
                        ajustes={<>
                            <div className="md-cifra"><p className="md-rotulo">Sale de</p><p className="md-grande mi-medida">{medida ? `${medida.ancho.toLocaleString("es-CL")} × ${medida.alto.toLocaleString("es-CL")}` : "…"}</p><p className="md-ayuda">píxeles</p></div>
                            <div className="md-campo"><p className="md-etiqueta" id="recorte-proporcion">Proporción</p><div className="md-selector mi-proporcion" role="group" aria-labelledby="recorte-proporcion">{PRESETS.map((preset, index) => <button key={preset.name} type="button" title={preset.label} aria-label={`${preset.name}: ${preset.label}`} aria-pressed={selectedPreset === index} onClick={() => elegirProporcion(index)}>{preset.name}</button>)}</div></div>
                            {mode === "crop" ? <>
                                <Rango id="crop-zoom" etiqueta="Zoom" valor={zoom} min={1} max={5} paso={0.05} lectura={`${zoom.toLocaleString("es-CL", { maximumFractionDigits: 1 })}×`} alCambiar={setZoom} />
                                <Rango id="crop-rotation" etiqueta="Rotación" valor={rotacionVisible} min={-180} max={180} lectura={`${rotacionVisible}°`.replace("-", "−")} alCambiar={(n) => cambiarRotacion((n + 360) % 360)} />
                                {cajaSujeto && controlMargen}
                                <Selector etiqueta="Formato de descarga" valor={formato} alCambiar={(tipo) => { setFormato(tipo); setAviso(null); setDescargado(false); }} opciones={FORMATOS_SALIDA.map((item) => ({ valor: item.tipo, texto: item.nombre }))} />
                                {formatoActual.conPerdida && <Rango id="crop-quality" etiqueta="Calidad" valor={calidad} min={0.5} max={1} paso={0.01} lectura={`${Math.round(calidad * 100)} %`} alCambiar={(n) => { setCalidad(n); setDescargado(false); }} />}
                            </> : <>
                                <Rango id="subject-brush" etiqueta="Tamaño del pincel" valor={brushSize} min={0.02} max={0.15} paso={0.01} lectura={String(Math.round(brushSize * 100))} alCambiar={setBrushSize} />
                                {controlMargen}
                            </>}
                        </>} />
                )}
                {error && <p role="alert" className="mi-aviso mi-mal">{error}</p>}
            </main>
        </div>
    );
}
