"use client";

import { ToolPageHeader } from "@/components/tools/ToolPageHeader";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { Check, Copy } from "lucide-react";
import { Accion, Selector } from "@/components/tools/mesa/MesaDos";
import { MesaEscenario, MesaImagen } from "@/components/tools/mesa/MesaImagen";
import { MesaBoton } from "@/components/tools/mesa/MesaRail";
import { IconoDescargar } from "@/components/tools/mesa/MesaIcons";
import { useToolTracking } from "@/hooks/useDebounce";
import { useToolAccess } from "@/hooks/useToolAccess";
import { ToolAccessBlocked } from "@/components/tools/ToolAccessBlocked";
import { ImageDropzone, useSinAbrirArchivoSoltado } from "@/components/tools/ImageDropzone";
import { sanitizeFileBaseName, triggerDownload } from "@/lib/tools/image-processing";
import { useCopiarHerramienta } from "@/components/tools/chile/comunes";


interface ColorInfo {
    hex: string;
    rgb: { r: number; g: number; b: number };
    hsl: { h: number; s: number; l: number };
    count: number;
    percentage: number;
}

function rgbToHex(r: number, g: number, b: number): string {
    return "#" + [r, g, b].map(value => Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, "0")).join("");
}

function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
    r /= 255;
    g /= 255;
    b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h = 0;
    const l = (max + min) / 2;
    let s = 0;

    if (max !== min) {
        const delta = max - min;
        s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min);
        if (max === r) h = ((g - b) / delta + (g < b ? 6 : 0)) / 6;
        else if (max === g) h = ((b - r) / delta + 2) / 6;
        else h = ((r - g) / delta + 4) / 6;
    }

    return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

function hslToCss(h: number, s: number, l: number) {
    return `hsl(${Math.round(((h % 360) + 360) % 360)} ${Math.max(0, Math.min(100, s))}% ${Math.max(0, Math.min(100, l))}%)`;
}

function getToneName({ h, s, l }: ColorInfo["hsl"]) {
    if (l < 14) return "Negro";
    if (s < 8) return l > 70 ? "Gris claro" : "Gris";
    if (h < 15) return "Rojo";
    if (h < 45) return "Naranja";
    if (h < 70) return "Amarillo";
    if (h < 110) return "Lima";
    if (h < 160) return "Verde";
    if (h < 200) return "Turquesa";
    if (h < 240) return "Azul";
    if (h < 285) return "Índigo";
    if (h < 330) return "Magenta";
    return "Rosa";
}

function getRole(index: number) {
    if (index === 0) return "Dominante";
    if (index === 1) return "Apoyo";
    if (index === 2) return "Acento";
    return "Secundario";
}

function buildHarmony(color: ColorInfo) {
    const { h, s, l } = color.hsl;

    return [
        { label: "Complementario", swatch: hslToCss(h + 180, s, l) },
        { label: "Análogo +", swatch: hslToCss(h + 24, Math.max(s - 6, 10), l) },
        { label: "Análogo −", swatch: hslToCss(h - 24, Math.max(s - 6, 10), l) },
        { label: "Acento fuerte", swatch: hslToCss(h + 150, Math.min(s + 8, 100), Math.max(l - 6, 10)) },
    ];
}

function extractPalette(imageData: ImageData, numColors = 6): ColorInfo[] {
    const pixels: [number, number, number][] = [];
    const data = imageData.data;
    const pixelStep = Math.max(1, Math.floor(data.length / 4 / 50000));

    for (let index = 0; index < data.length; index += pixelStep * 4) {
        const r = data[index];
        const g = data[index + 1];
        const b = data[index + 2];
        const a = data[index + 3];
        if (a < 128) continue;
        pixels.push([r, g, b]);
    }

    if (pixels.length === 0) return [];

    const binSize = 16;
    const colorMap = new Map<string, { r: number; g: number; b: number; count: number }>();

    for (const [r, g, b] of pixels) {
        const qr = Math.round(r / binSize) * binSize;
        const qg = Math.round(g / binSize) * binSize;
        const qb = Math.round(b / binSize) * binSize;
        const key = `${qr},${qg},${qb}`;
        const existing = colorMap.get(key);
        if (existing) {
            existing.r = Math.round((existing.r * existing.count + r) / (existing.count + 1));
            existing.g = Math.round((existing.g * existing.count + g) / (existing.count + 1));
            existing.b = Math.round((existing.b * existing.count + b) / (existing.count + 1));
            existing.count += 1;
        } else {
            colorMap.set(key, { r, g, b, count: 1 });
        }
    }

    const sorted = [...colorMap.values()].sort((left, right) => right.count - left.count);
    const filtered: (typeof sorted)[0][] = [];

    for (const color of sorted) {
        if (filtered.length >= numColors) break;
        const tooSimilar = filtered.some(existing => {
            const dr = Math.abs(existing.r - color.r);
            const dg = Math.abs(existing.g - color.g);
            const db = Math.abs(existing.b - color.b);
            return dr + dg + db < 60;
        });
        if (!tooSimilar) filtered.push(color);
    }

    // Count every sampled pixel against its nearest swatch, not just the winning bins.
    const counts = filtered.map(() => 0);
    for (const sample of sorted) {
        let nearest = 0;
        let distance = Infinity;
        filtered.forEach((color, index) => {
            const delta = (sample.r - color.r) ** 2 + (sample.g - color.g) ** 2 + (sample.b - color.b) ** 2;
            if (delta < distance) { nearest = index; distance = delta; }
        });
        counts[nearest] += sample.count;
    }
    // Se ordena por la presencia final (tras repartir los píxeles): así «Dominante» es el de mayor porcentaje.
    return filtered.map((color, index) => ({
        hex: rgbToHex(color.r, color.g, color.b),
        rgb: { r: color.r, g: color.g, b: color.b },
        hsl: rgbToHsl(color.r, color.g, color.b),
        count: counts[index],
        percentage: Math.round((counts[index] / pixels.length) * 100),
    })).sort((left, right) => right.count - left.count);
}

export default function ColorPalettePage() {
    const { isLoading, isAuthorized, accessType, toolName } = useToolAccess("paleta-colores");
    const { trackImmediate } = useToolTracking("paleta-colores");
    useSinAbrirArchivoSoltado();
    const [sourceImage, setSourceImage] = useState<string | null>(null);
    const [palette, setPalette] = useState<ColorInfo[]>([]);
    const [numColors, setNumColors] = useState(6);
    const [selectedColorIndex, setSelectedColorIndex] = useState(0);
    const { copiado: copiedToken, fallo: falloCopia, copiar } = useCopiarHerramienta("paleta-colores");
    const [error, setError] = useState<string | null>(null);
    const [extracting, setExtracting] = useState(false);
    const [fileName, setFileName] = useState("paleta");
    const [nombreImagen, setNombreImagen] = useState("Imagen");
    const [cssDescargado, setCssDescargado] = useState<string | null>(null);
    const extractionVersion = useRef(0);
    // Copia de 320 px ya leída: cambiar la cantidad de colores no vuelve a decodificar la foto completa.
    const muestraRef = useRef<ImageData | null>(null);
    // La URL blob: de la imagen es de esta página (el recuadro de carga se desmonta): se libera al cambiarla o al salir.
    const urlFuenteRef = useRef<string | null>(null);
    const cambiarUrlFuente = useCallback((siguiente: string | null) => {
        if (urlFuenteRef.current && urlFuenteRef.current !== siguiente) URL.revokeObjectURL(urlFuenteRef.current);
        urlFuenteRef.current = siguiente;
    }, []);
    useEffect(() => () => {
        extractionVersion.current += 1;
        cambiarUrlFuente(null);
    }, [cambiarUrlFuente]);

    const extractFromImage = useCallback((imageUrl: string, colors: number) => {
        const version = ++extractionVersion.current;
        setExtracting(true);
        setError(null);
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
            if (version !== extractionVersion.current) return;
            const canvas = document.createElement("canvas");
            const scale = Math.min(320 / img.naturalWidth, 320 / img.naturalHeight, 1);
            canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
            canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
            const context = canvas.getContext("2d");

            if (!context) { setError("No se pudo analizar la imagen."); setExtracting(false); return; }

            context.drawImage(img, 0, 0, canvas.width, canvas.height);
            const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
            muestraRef.current = imageData;
            const nextPalette = extractPalette(imageData, colors);
            setPalette(nextPalette);
            setSelectedColorIndex(0);
            setExtracting(false);
            if (!nextPalette.length) setError("La imagen no contiene píxeles visibles para extraer una paleta.");
        };
        img.onerror = () => { if (version === extractionVersion.current) { setError("No se pudo leer esta imagen."); setExtracting(false); } };
        img.src = imageUrl;
    }, []);

    const handleImageLoad = useCallback((file: File, dataUrl: string) => {
        cambiarUrlFuente(dataUrl);
        muestraRef.current = null;
        setFileName(sanitizeFileBaseName(file.name));
        setNombreImagen(file.name);
        setSourceImage(dataUrl);
        setPalette([]);
        extractFromImage(dataUrl, numColors);
    }, [extractFromImage, numColors, cambiarUrlFuente]);

    const handleClear = useCallback(() => {
        extractionVersion.current += 1;
        cambiarUrlFuente(null);
        muestraRef.current = null;
        setExtracting(false);
        setError(null);
        setSourceImage(null);
        setPalette([]);
        setSelectedColorIndex(0);
    }, [cambiarUrlFuente]);

    const handleColorCount = useCallback((count: number) => {
        setNumColors(count);
        if (muestraRef.current) {
            const nextPalette = extractPalette(muestraRef.current, count);
            setPalette(nextPalette);
            setSelectedColorIndex(0);
        } else if (sourceImage) {
            extractFromImage(sourceImage, count);
        }
    }, [extractFromImage, sourceImage]);

    const copyValue = useCallback(async (value: string, token: string) => { await copiar(value, token); }, [copiar]);

    const css = `:root {\n${palette.map((color, index) => `  --palette-${index + 1}: ${color.hex};`).join("\n")}\n}`;
    const downloadPalette = () => {
        const url = URL.createObjectURL(new Blob([css], { type: "text/css" }));
        triggerDownload(url, `${fileName}_paleta.css`); trackImmediate("download");
        setCssDescargado(css);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    };

    if (isLoading) {
        return (
            <div className="min-h-screen bg-[#0F1724] flex items-center justify-center">
                <div className="w-8 h-8 border-2 border-accent-1 border-t-transparent rounded-full animate-spin" />
            </div>
        );
    }

    if (!isAuthorized) {
        return <ToolAccessBlocked accessType={accessType} toolName={toolName || "Extractor de paleta"} />;
    }

    const activeColor = palette[selectedColorIndex] || null;
    const harmony = activeColor ? buildHarmony(activeColor) : [];

    const valores = activeColor ? [
        { label: "HEX", value: activeColor.hex.toUpperCase(), token: "hex" },
        { label: "RGB", value: `rgb(${activeColor.rgb.r}, ${activeColor.rgb.g}, ${activeColor.rgb.b})`, token: "rgb" },
        { label: "HSL", value: `hsl(${activeColor.hsl.h}, ${activeColor.hsl.s}%, ${activeColor.hsl.l}%)`, token: "hsl" },
    ] : [];

    return (
        <div className="tool-page">
            <main className="tool-main pb-12 pt-20 sm:pt-24">
                <ToolPageHeader slug="paleta-colores" />
                {!sourceImage ? <ImageDropzone onImageLoad={handleImageLoad} label="Elegir una imagen" /> : (
                    <MesaImagen etiqueta="Estudio de color" nombre={nombreImagen} titulo="Color elegido" etiquetaAjustes="Detalle del color"
                        acciones={<MesaBoton pista="Cambiar imagen" onClick={handleClear} />}
                        descarga={<><MesaBoton pista="Copiar paleta CSS" texto={copiedToken === "css" ? "Copiada" : "Copiar CSS"} disabled={!palette.length} onClick={() => { void copyValue(css, "css"); }} /><Accion principal onClick={downloadPalette} disabled={!palette.length || extracting} aria-label="Descargar CSS" icono={<IconoDescargar listo={palette.length > 0 && cssDescargado === css} />}>Descargar</Accion></>}
                        obra={<>
                            <MesaEscenario vista pista={extracting ? "Buscando los colores…" : palette.length ? "Toca un color para ver sus códigos" : undefined}><img src={sourceImage} alt="Imagen analizada" /></MesaEscenario>
                            {palette.length > 0 && <div className="mi-paleta" role="group" aria-label="Colores de la imagen" style={{ "--n": palette.length } as CSSProperties}>{palette.map((color, index) => <button key={color.hex} type="button" onClick={() => setSelectedColorIndex(index)} aria-label={`Seleccionar ${color.hex}, ${color.percentage} %`} aria-pressed={selectedColorIndex === index} title={`${color.hex.toUpperCase()}, ${color.percentage} %`} style={{ backgroundColor: color.hex }} />)}</div>}
                            <Selector etiqueta="Cuántos colores" valor={String(numColors)} alCambiar={(n) => handleColorCount(Number(n))} opciones={[4, 6, 8, 10].map((n) => ({ valor: String(n), texto: `${n} colores` }))} />
                        </>}
                        ajustes={activeColor ? <>
                            <div className="mi-tono"><i style={{ backgroundColor: activeColor.hex }} /><p aria-live="polite"><b>{getToneName(activeColor.hsl)}</b>{getRole(selectedColorIndex)}, {activeColor.percentage}&nbsp;% de la imagen</p></div>
                            <dl className="cl-filas" data-cortas="">{valores.map((item) => <div key={item.token} className="cl-fila"><dt>{item.label}</dt><dd>{item.value}<button type="button" className="cl-copiar" onClick={() => copyValue(item.value, item.token)} aria-label={`Copiar ${item.label}: ${item.value}`}>{copiedToken === item.token ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}</button></dd></div>)}</dl>
                            <div className="md-seccion"><h3>Colores que combinan</h3><div className="mi-armonias">{harmony.map((item, index) => <button key={item.label} type="button" aria-label={`Copiar ${item.label}: ${item.swatch}`} onClick={() => copyValue(item.swatch, `harmony-${index}`)}><i style={{ backgroundColor: item.swatch }} />{copiedToken === `harmony-${index}` ? "Copiado" : item.label}</button>)}</div><p className="cl-nota">Toca uno para copiar su código.</p></div>
                        </> : null} />
                )}
                <p role="status" className="sr-only">{copiedToken === "css" ? "Paleta CSS copiada" : copiedToken ? "Copiado" : ""}</p>
                {falloCopia && <p role="alert" className="mi-aviso mi-mal">No se pudo copiar. Puedes seleccionar los códigos y copiarlos a mano.</p>}
                {error && <p role="alert" className="mi-aviso mi-mal">{error}</p>}
            </main>
        </div>
    );
}
