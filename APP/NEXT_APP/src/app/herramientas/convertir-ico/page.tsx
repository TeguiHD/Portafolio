"use client";

import { ToolPageHeader } from "@/components/tools/ToolPageHeader";

import { useState, useRef, useCallback, useEffect } from "react";
import { Check } from "lucide-react";
import { Accion } from "@/components/tools/mesa/MesaDos";
import { MesaEscenario, MesaImagen } from "@/components/tools/mesa/MesaImagen";
import { MesaBoton } from "@/components/tools/mesa/MesaRail";
import { IconoDescargar } from "@/components/tools/mesa/MesaIcons";
import { useToolTracking } from "@/hooks/useDebounce";
import { useToolAccess } from "@/hooks/useToolAccess";
import { ToolAccessBlocked } from "@/components/tools/ToolAccessBlocked";
import { ImageDropzone, useSinAbrirArchivoSoltado } from "@/components/tools/ImageDropzone";
import { imageBitmapFromSource, canvasToBlob, drawImageToCanvas } from "@/lib/tools/image-processing";
import { empaquetarIco } from "@/lib/tools/ico";
import { nombreArchivo } from "@/lib/tools/descargar";

// ICO sizes commonly needed
const ICO_SIZES = [16, 32, 48, 64, 128, 256];

/**
 * Generates an ICO file from a canvas.
 * ICO format: Header + Directory Entries + Image Data (PNG embedded)
 * SECURITY: No external dependencies, pure binary construction.
 */
async function generateIco(img: ImageBitmap, sizes: number[]): Promise<Blob> {
    const pngBlobs: { size: number; data: ArrayBuffer }[] = [];

    for (const size of sizes) {
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d")!;

        // Draw image scaled to the target size with high-quality interpolation
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        drawImageToCanvas(ctx, img, { width: size, height: size, fitMode: "contain" });

        const blob = await canvasToBlob(canvas, "image/png");
        const buffer = await blob.arrayBuffer();
        pngBlobs.push({ size, data: buffer });
    }

    // El armado del .ico (cabecera, entradas y PNG) es el mismo que usa el generador de favicon.
    return empaquetarIco(pngBlobs.map(({ size, data }) => ({ lado: size, png: data })));
}

export default function IcoConverterPage() {
    const { isLoading, isAuthorized, accessType, toolName } = useToolAccess("convertir-ico");
    const { trackImmediate } = useToolTracking("convertir-ico");
    useSinAbrirArchivoSoltado();
    const [sourceImage, setSourceImage] = useState<string | null>(null);
    const [sourceFile, setSourceFile] = useState<File | null>(null);
    const [selectedSizes, setSelectedSizes] = useState<number[]>([16, 32, 48]);
    const [resultUrl, setResultUrl] = useState<string | null>(null);
    const [urlDescargada, setUrlDescargada] = useState<string | null>(null);
    const [isConverting, setIsConverting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const resultUrlRef = useRef<string | null>(null);
    // La URL blob: de la imagen es de esta página (el recuadro de carga se desmonta): se libera al cambiarla o al salir.
    const urlFuenteRef = useRef<string | null>(null);
    const cambiarUrlFuente = useCallback((siguiente: string | null) => {
        if (urlFuenteRef.current && urlFuenteRef.current !== siguiente) URL.revokeObjectURL(urlFuenteRef.current);
        urlFuenteRef.current = siguiente;
    }, []);

    const handleImageLoad = useCallback((file: File, dataUrl: string) => {
        cambiarUrlFuente(dataUrl);
        setSourceImage(dataUrl);
        setSourceFile(file);
        setResultUrl(null);
    }, [cambiarUrlFuente]);

    const handleClear = useCallback(() => {
        cambiarUrlFuente(null);
        setSourceImage(null);
        setSourceFile(null);
        setResultUrl(null);
        if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
        resultUrlRef.current = null;
    }, [cambiarUrlFuente]);

    const toggleSize = (size: number) => {
        setSelectedSizes(prev =>
            prev.includes(size) ? prev.filter(s => s !== size) : [...prev, size].sort((a, b) => a - b)
        );
        setResultUrl(null);
    };

    useEffect(() => () => {
        if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
        cambiarUrlFuente(null);
    }, [cambiarUrlFuente]);
    useEffect(() => {
        setResultUrl(null);
        setError(null);
        if (!sourceImage || !selectedSizes.length) { setIsConverting(false); return; }
        let active = true;
        setIsConverting(true);
        const timer = setTimeout(async () => {
            let bitmap: ImageBitmap | null = null;
            try {
                bitmap = await imageBitmapFromSource(sourceFile, sourceImage);
                if (!active) return;
                const blob = await generateIco(bitmap, selectedSizes);
                if (!active) return;
                if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
                const url = URL.createObjectURL(blob);
                resultUrlRef.current = url;
                setResultUrl(url);
            } catch {
                if (active) setError("No se pudo generar el icono. Prueba con otra imagen.");
            } finally {
                bitmap?.close();
                if (active) setIsConverting(false);
            }
        }, 180);
        return () => { active = false; clearTimeout(timer); };
    }, [sourceImage, sourceFile, selectedSizes]);

    const handleDownload = useCallback(() => {
        if (!resultUrl || !sourceFile) return;
        // nombreArchivo conserva tildes, ñ y otros alfabetos; nunca deja el nombre vacío («.ico» sería un archivo oculto).
        const link = document.createElement("a");
        link.href = resultUrl;
        link.download = `${nombreArchivo(sourceFile.name, "icono")}.ico`;
        document.body.append(link);
        link.click(); trackImmediate("download");
        link.remove();
        setUrlDescargada(resultUrl);
    }, [resultUrl, sourceFile, trackImmediate]);

    if (isLoading) {
        return (
            <div className="min-h-screen bg-[#0F1724] flex items-center justify-center">
                <div className="w-8 h-8 border-2 border-accent-1 border-t-transparent rounded-full animate-spin" />
            </div>
        );
    }

    if (!isAuthorized) {
        return <ToolAccessBlocked accessType={accessType} toolName={toolName || "Conversor a ICO"} />;
    }

    const cuantos = `${selectedSizes.length} ${selectedSizes.length === 1 ? "tamaño" : "tamaños"} en un solo archivo`;
    const pista = isConverting ? "Generando el ícono…" : !selectedSizes.length ? "Elige al menos un tamaño" : resultUrl ? cuantos : undefined;

    return <div className="tool-page"><main className="tool-main pb-12">
        <ToolPageHeader slug="convertir-ico" />
        {!sourceImage ? <ImageDropzone onImageLoad={handleImageLoad} ejemplo="logo" label="Elegir tu logo o imagen" /> : <MesaImagen etiqueta="Editor de iconos ICO" nombre={sourceFile?.name ?? "Imagen"} titulo="Tamaños" etiquetaAjustes="Tamaños del icono"
            acciones={<MesaBoton pista="Cambiar imagen" onClick={handleClear} />}
            descarga={<Accion principal icono={<IconoDescargar listo={!!resultUrl && urlDescargada === resultUrl} />} onClick={handleDownload} disabled={!resultUrl || isConverting}>Descargar ICO</Accion>}
            obra={<MesaEscenario pista={pista} className="mi-ico">
                <img src={sourceImage} alt="Vista previa del icono" />
                <div>{selectedSizes.map((size) => <span key={size}><img src={sourceImage} alt="" style={{ width: Math.min(size, 64), height: Math.min(size, 64), objectFit: "contain" }} />{size}&nbsp;px</span>)}</div>
            </MesaEscenario>}
            ajustes={<>
                <div className="mi-tamanos-ico" role="group" aria-label="Elegir tamaños ICO">{ICO_SIZES.map((size) => <Accion key={size} onClick={() => toggleSize(size)} aria-pressed={selectedSizes.includes(size)} icono={selectedSizes.includes(size) ? <Check /> : undefined}>{size}×{size}</Accion>)}</div>
                <p className="cl-nota">16, 32 y 48 bastan para el ícono de un sitio. Para un programa de Windows agrega 256. Tu imagen conserva su proporción y su transparencia.</p>
            </>} />}
        {error && <p role="alert" className="mi-aviso mi-mal">{error}</p>}
    </main></div>;
}
