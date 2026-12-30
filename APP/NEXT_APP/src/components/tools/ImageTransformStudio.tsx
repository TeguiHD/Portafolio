"use client";

import { CampoNumero } from "@/components/ui/CampoNumero";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { ToolPageHeader } from "@/components/tools/ToolPageHeader";
import { ToolAccessBlocked } from "@/components/tools/ToolAccessBlocked";
import { getDefaultToolBySlug } from "@/lib/tool-registry";
import { ImageDropzone, useSinAbrirArchivoSoltado } from "@/components/tools/ImageDropzone";
import { LoteImagenes } from "@/components/tools/LoteImagenes";
import { useToolTracking } from "@/hooks/useDebounce";
import { useToolAccess } from "@/hooks/useToolAccess";
import { Accion, Campo, Selector } from "@/components/tools/mesa/MesaDos";
import { MesaEscenario, MesaImagen } from "@/components/tools/mesa/MesaImagen";
import { MesaBoton } from "@/components/tools/mesa/MesaRail";
import { CampoColor, Rango } from "@/components/tools/mesa/Controles";
import { Interruptor } from "@/components/tools/mesa/Interruptor";
import { IconoDescargar, IconoOjo } from "@/components/tools/mesa/MesaIcons";
import { loadImageSource, revokeObjectUrl, type DrawFitMode, type ExportMimeType } from "@/lib/tools/image-processing";
import { exportarImagen, extensionDe, formatearPeso, usaPesoObjetivo, type AjustesImagen, type ImagenExportada, type ModoEstudio } from "@/lib/tools/exportar-imagen";
import { etiquetaFormato } from "@/lib/tools/firmas-imagen";
import { descargarBlob, nombreArchivo } from "@/lib/tools/descargar";
import { numeroCL } from "@/lib/tools/numeros";

const CONFIG = {
    "convertir-imagen": { title: "Convertir imagen", suffix: "convertida" },
    "comprimir-imagen": { title: "Comprimir imagen", suffix: "comprimida" },
    redimensionar: { title: "Redimensionar imagen", suffix: "redimensionada" },
};
const FORMATOS_ENTRADA = ["image/png", "image/jpeg", "image/webp", "image/avif", "image/gif", "image/bmp"];
const FORMATS: { valor: ExportMimeType; texto: string }[] = [
    { valor: "image/webp", texto: "WebP" },
    { valor: "image/png", texto: "PNG" },
    { valor: "image/jpeg", texto: "JPEG" },
];
const PRESETS = [
    { label: "Instagram, publicación", width: 1080, height: 1080 },
    { label: "Instagram, historia", width: 1080, height: 1920 },
    { label: "YouTube, miniatura", width: 1280, height: 720 },
    { label: "YouTube, banner", width: 2560, height: 1440 },
    { label: "Facebook, portada", width: 820, height: 312 },
    { label: "LinkedIn, banner", width: 1584, height: 396 },
    { label: "Full HD", width: 1920, height: 1080 },
    { label: "4K", width: 3840, height: 2160 },
];
/** 50 MB: más que el máximo de entrada, así que nunca limita de verdad. */
const OBJETIVO_MAXIMO_KB = 50 * 1024;
const medidas = (ancho: number, alto: number) => `${ancho.toLocaleString("es-CL")} × ${alto.toLocaleString("es-CL")} px`;

/**
 * Formato de partida al abrir una imagen. Comprimir y redimensionar conservan el de la foto (un JPEG sigue siendo JPEG:
 * antes salía en WebP o en PNG, que además pesa más); un PNG se comprime en WebP porque PNG no tiene calidad.
 * Convertir no cambia lo elegido.
 */
function formatoInicial(mode: ModoEstudio, tipo: string): ExportMimeType | null {
    if (mode === "convertir-imagen") return null;
    if (tipo === "image/jpeg") return "image/jpeg";
    if (tipo === "image/webp") return "image/webp";
    return mode === "comprimir-imagen" ? "image/webp" : "image/png";
}

/** Entero de un campo numérico leído a la chilena: «1.080» son mil ochenta, no 1,08 (que redondeado daba 1 px). */
function enteroDeCampo(valor: string): number {
    return Math.max(0, Math.round(numeroCL(valor) ?? 0));
}

type Resultado = { key: string; url: string; blob: Blob; width: number; height: number; mime: string; calidad: number | null; objetivo: ImagenExportada["objetivo"] };

export function ImageTransformStudio({ mode }: { mode: ModoEstudio }) {
    const config = CONFIG[mode];
    const id = useId(), idAyudaObjetivo = `${id}-peso-nota`;
    const { isLoading, isAuthorized, accessType, toolName } = useToolAccess(mode);
    const { trackImmediate } = useToolTracking(mode);
    useSinAbrirArchivoSoltado();
    const [source, setSource] = useState<{ id: number; file: File; url: string; image: HTMLImageElement } | null>(null);
    const [lote, setLote] = useState<{ id: number; archivos: File[] } | null>(null);
    const [decoding, setDecoding] = useState(false);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [format, setFormat] = useState<ExportMimeType>(mode === "redimensionar" ? "image/png" : "image/webp");
    const [quality, setQuality] = useState(mode === "comprimir-imagen" ? 75 : 90);
    const [maxEdge, setMaxEdge] = useState(0);
    const [objetivoKb, setObjetivoKb] = useState(0);
    const [width, setWidth] = useState(800);
    const [height, setHeight] = useState(600);
    const [locked, setLocked] = useState(true);
    const [fit, setFit] = useState<DrawFitMode>("contain");
    const [fill, setFill] = useState(false);
    const [background, setBackground] = useState("#ffffff");
    const [comparando, setComparando] = useState(false);
    const [descargado, setDescargado] = useState(false);
    const [result, setResult] = useState<Resultado | null>(null);
    const [exportError, setExportError] = useState<{ key: string; message: string } | null>(null);
    const sourceVersion = useRef(0);
    const resultUrl = useRef<string | null>(null);
    const sourceUrl = useRef<string | null>(null);
    const ajustes = useMemo<AjustesImagen>(() => ({
        modo: mode,
        formato: format,
        calidad: quality,
        ladoMaximo: mode === "comprimir-imagen" ? maxEdge : 0,
        ancho: width,
        alto: height,
        proporcionFija: locked,
        encaje: fit,
        rellenar: mode === "redimensionar" && fill,
        fondo: background,
        objetivoKb: mode === "comprimir-imagen" ? objetivoKb : 0,
    }), [mode, format, quality, maxEdge, width, height, locked, fit, fill, background, objetivoKb]);
    const objetivoActivo = usaPesoObjetivo(ajustes);
    const key = useMemo(() => JSON.stringify([source?.id, ajustes]), [source?.id, ajustes]);
    const currentResult = result?.key === key ? result : null;
    const error = exportError?.key === key ? exportError.message : loadError;
    const processing = !!source && !currentResult && !error;

    // La URL de la imagen original es de este estudio (el recuadro de carga se desmonta): la libera al cambiarla.
    const soltarOriginal = useCallback(() => {
        revokeObjectUrl(sourceUrl.current);
        sourceUrl.current = null;
        revokeObjectUrl(resultUrl.current);
        resultUrl.current = null;
    }, []);

    const handleLoad = useCallback((file: File, url: string) => {
        const version = ++sourceVersion.current;
        setDecoding(true);
        setLoadError(null);
        setSource(null);
        setLote(null);
        setResult(null);
        setExportError(null);
        setComparando(false);
        setDescargado(false);
        revokeObjectUrl(sourceUrl.current);
        sourceUrl.current = url;
        revokeObjectUrl(resultUrl.current);
        resultUrl.current = null;
        const inicial = formatoInicial(mode, file.type);
        if (inicial) setFormat(inicial);
        void loadImageSource(url).then((image) => {
            if (version !== sourceVersion.current) return;
            setSource({ id: version, file, url, image });
            setWidth(image.naturalWidth);
            setHeight(image.naturalHeight);
        }).catch(() => {
            if (version === sourceVersion.current) setLoadError("No se pudo abrir esta imagen. Prueba con PNG, JPEG o WebP.");
        }).finally(() => { if (version === sourceVersion.current) setDecoding(false); });
    }, [mode]);

    const handleLote = useCallback((archivos: File[]) => {
        const version = ++sourceVersion.current;
        setSource(null);
        setResult(null);
        setDecoding(false);
        setLoadError(null);
        setExportError(null);
        setComparando(false);
        setDescargado(false);
        soltarOriginal();
        // Con tipos mezclados se deja el formato elegido.
        const inicial = new Set(archivos.map((archivo) => archivo.type)).size === 1 ? formatoInicial(mode, archivos[0].type) : null;
        if (inicial) setFormat(inicial);
        setLote({ id: version, archivos });
        // Medidas de partida: las de la primera imagen.
        if (mode === "redimensionar") {
            void createImageBitmap(archivos[0]).then((bitmap) => {
                if (version === sourceVersion.current) {
                    setWidth(bitmap.width);
                    setHeight(bitmap.height);
                }
                bitmap.close();
            }).catch(() => undefined);
        }
    }, [mode, soltarOriginal]);

    const handleClear = useCallback(() => {
        sourceVersion.current += 1;
        setSource(null);
        setLote(null);
        setResult(null);
        setDecoding(false);
        setLoadError(null);
        setExportError(null);
        soltarOriginal();
    }, [soltarOriginal]);

    useEffect(() => () => {
        sourceVersion.current += 1;
        revokeObjectUrl(resultUrl.current);
        revokeObjectUrl(sourceUrl.current);
    }, []);

    useEffect(() => {
        if (!source) return;
        const controller = new AbortController();
        const timer = window.setTimeout(async () => {
            try {
                const exportada = await exportarImagen(source.image, ajustes, { signal: controller.signal });
                if (controller.signal.aborted) return;
                const url = URL.createObjectURL(exportada.blob);
                revokeObjectUrl(resultUrl.current);
                resultUrl.current = url;
                setResult({ key, url, blob: exportada.blob, width: exportada.ancho, height: exportada.alto, mime: exportada.blob.type, calidad: exportada.calidad, objetivo: exportada.objetivo });
                setDescargado(false);
                setExportError(null);
            } catch (cause) {
                if (!controller.signal.aborted) setExportError({ key, message: cause instanceof Error ? cause.message : "No se pudo exportar la imagen." });
            }
        }, objetivoActivo ? 500 : 220);
        return () => { controller.abort(); window.clearTimeout(timer); };
    }, [source, ajustes, key, objetivoActivo]);

    const updateDimension = (dimension: "width" | "height", value: number, enLote: boolean) => {
        const next = Math.max(0, Math.round(value));
        // Con el campo vacío (0) no se toca el otro: así no salta a 1 mientras se escribe.
        const proporcional = locked && !!source && !enLote && next > 0;
        if (dimension === "width") {
            setWidth(next);
            if (proporcional && source) setHeight(Math.max(1, Math.round(next * source.image.naturalHeight / source.image.naturalWidth)));
        } else {
            setHeight(next);
            if (proporcional && source) setWidth(Math.max(1, Math.round(next * source.image.naturalWidth / source.image.naturalHeight)));
        }
    };
    const download = () => {
        if (!currentResult || !source) return;
        descargarBlob(currentResult.blob, `${nombreArchivo(source.file.name, "imagen")}_${config.suffix}.${extensionDe(currentResult.mime)}`); trackImmediate("download");
        setDescargado(true);
    };
    const savings = source && currentResult ? Math.round((1 - currentResult.blob.size / source.file.size) * 100) : null;

    if (isLoading) return <div className="flex min-h-[60vh] items-center justify-center" role="status" aria-label="Cargando herramienta"><LoaderCircle className="h-6 w-6 text-slate-400 motion-safe:animate-spin" /></div>;
    if (!isAuthorized) return <ToolAccessBlocked accessType={accessType} toolName={toolName || getDefaultToolBySlug(mode)?.name || config.title} />;

    const pista = comparando ? "Este es el original" : processing ? (objetivoActivo ? "Buscando el peso que pediste…" : "Procesando en tu equipo…") : currentResult ? `${medidas(currentResult.width, currentResult.height)}, ${formatearPeso(currentResult.blob.size)}` : undefined;
    const objetivoTexto = !objetivoActivo || !source || error
        ? null
        : !currentResult?.objetivo
            ? `Buscando la mejor calidad para ${objetivoKb} KB…`
            : currentResult.objetivo.logrado
                ? `Pesa ${formatearPeso(currentResult.blob.size)}; el objetivo era ${objetivoKb} KB. Calidad ${currentResult.calidad} %${currentResult.objetivo.reducida ? `, reducida a ${medidas(currentResult.width, currentResult.height)}` : ""}.`
                : `No se pudo llegar a ${objetivoKb} KB: lo más liviano fue ${formatearPeso(currentResult.blob.size)}, con calidad ${currentResult.calidad} % y ${medidas(currentResult.width, currentResult.height)}.`;
    const conFondo = mode === "redimensionar" || format === "image/jpeg";

    const ajustesDe = (enLote: boolean) => <>
        {mode === "redimensionar" && <>
            <Campo etiqueta="Tamaños listos" htmlFor={`${id}-listos`}><select id={`${id}-listos`} className="cl-entrada" value="" onChange={(event) => { const preset = PRESETS[Number(event.target.value)]; setWidth(preset.width); setHeight(preset.height); setLocked(false); }}><option value="" disabled>Elegir uno</option>{PRESETS.map((preset, index) => <option key={preset.label} value={index}>{preset.label}, {preset.width} × {preset.height}</option>)}</select></Campo>
            <div className="md-par">
                <Campo etiqueta="Ancho (px)" htmlFor={`${id}-ancho`}><input id={`${id}-ancho`} className="cl-entrada cl-chica" type="number" min={1} max={16000} value={width || ""} onChange={(event) => updateDimension("width", enteroDeCampo(event.target.value), enLote)} /></Campo>
                <Campo etiqueta="Alto (px)" htmlFor={`${id}-alto`}><input id={`${id}-alto`} className="cl-entrada cl-chica" type="number" min={1} max={16000} value={height || ""} onChange={(event) => updateDimension("height", enteroDeCampo(event.target.value), enLote)} /></Campo>
            </div>
            <Interruptor activo={locked} alCambiar={(next) => { setLocked(next); if (next && source && !enLote && width > 0) setHeight(Math.max(1, Math.round(width * source.image.naturalHeight / source.image.naturalWidth))); }}>Mantener proporción</Interruptor>
            {enLote && <p className="cl-nota">{locked ? `Cada imagen cabe en ${medidas(width, height)} sin deformarse.` : `Todas salen de ${medidas(width, height)}.`}</p>}
            {!(enLote && locked) && <Selector etiqueta="Si la forma no calza" valor={fit} alCambiar={setFit} opciones={[{ valor: "contain", texto: "Ajustar" }, { valor: "cover", texto: "Cubrir" }, { valor: "stretch", texto: "Estirar" }]} />}
        </>}
        <Selector etiqueta="Formato de salida" valor={format} alCambiar={setFormat} opciones={FORMATS} />
        {format === "image/png"
            ? mode === "comprimir-imagen"
                ? <div className="mi-aviso"><p className="mi-aviso">PNG se guarda sin pérdida: solo baja de peso si reduces sus medidas. Para comprimirla o pedir un peso, pásala a WebP, que también conserva la transparencia.</p><Accion style={{ marginTop: 12 }} onClick={() => setFormat("image/webp")}>Pasar a WebP</Accion></div>
                : <p className="cl-nota">PNG conserva la transparencia y todo el detalle, pero suele pesar más.</p>
            : objetivoActivo
                ? <p className="mi-pista"><span className="md-etiqueta">Calidad</span><span>{!enLote && currentResult?.calidad != null ? `${currentResult.calidad} %` : "Automática"}</span></p>
                : <Rango id={`${id}-calidad`} etiqueta="Calidad" valor={quality} min={10} max={100} lectura={`${quality} %`} extremos={["Menos peso", "Más detalle"]} alCambiar={setQuality} />}
        {mode === "comprimir-imagen" && <>
            <Campo etiqueta="Peso objetivo (KB)" htmlFor={`${id}-peso`}>
                <CampoNumero id={`${id}-peso`} className="cl-entrada cl-chica" placeholder="Sin objetivo" valor={objetivoKb || null} disabled={format === "image/png"} aria-describedby={idAyudaObjetivo} alCambiar={(n) => setObjetivoKb(Math.min(OBJETIVO_MAXIMO_KB, Math.floor(n ?? 0)))} />
                <p id={idAyudaObjetivo} className="cl-nota">{format === "image/png" ? "Solo con WebP o JPEG." : enLote ? "Para cada imagen, la mayor calidad que quepa. Si ni con 40 % alcanza, se achica." : "Busca la mayor calidad que quepa. Si ni con 40 % alcanza, achica la imagen."}</p>
                {!enLote && <p aria-live="polite" className={`mi-aviso${currentResult?.objetivo && !currentResult.objetivo.logrado ? " mi-mal" : ""}`} hidden={!objetivoTexto}>{objetivoTexto}</p>}
            </Campo>
            <Campo etiqueta="Lado máximo (px)" htmlFor={`${id}-lado`}>
                <input id={`${id}-lado`} className="cl-entrada cl-chica" type="number" min={0} max={16000} placeholder="Tamaño original" value={maxEdge || ""} aria-describedby={`${id}-lado-nota`} onChange={(event) => setMaxEdge(enteroDeCampo(event.target.value))} />
                <p id={`${id}-lado-nota`} className="cl-nota">Conserva la proporción y no agranda.</p>
            </Campo>
        </>}
        {conFondo && <div>
            {format !== "image/jpeg" && <Interruptor activo={fill} alCambiar={setFill}>Rellenar el fondo</Interruptor>}
            {(format === "image/jpeg" || fill) && <CampoColor etiqueta="Color de fondo" valor={background} alCambiar={setBackground} />}
            {format === "image/jpeg" && <p className="cl-nota">JPEG no guarda transparencia: lo transparente sale de este color.</p>}
        </div>}
        {!enLote && currentResult && currentResult.mime !== format && <p className="mi-aviso">Tu navegador no sabe crear {etiquetaFormato(format)}: el archivo salió en {etiquetaFormato(currentResult.mime)}.</p>}
        {(enLote ? lote?.archivos.some((archivo) => archivo.type === "image/gif") : source?.file.type === "image/gif") && <p className="mi-aviso">Si el GIF es animado, solo se usa el primer cuadro: la animación no se conserva.</p>}
    </>;

    return <div className="tool-page">
        <main className="tool-main pb-12 pt-20 sm:pt-24">
            <ToolPageHeader slug={mode} />
            {lote ? <LoteImagenes key={lote.id} archivos={lote.archivos} ajustes={ajustes} sufijo={config.suffix} onCambiar={handleClear}>{ajustesDe(true)}</LoteImagenes>
            : !source ? <>
                <ImageDropzone onImageLoad={handleLoad} multiple onMultipleLoad={handleLote} accept={FORMATOS_ENTRADA} label="Elegir imágenes" />
                {decoding && <p role="status" className="cl-estado">Abriendo la imagen…</p>}
            </> : <MesaImagen etiqueta="Editor de imagen" nombre={source.file.name} acompana etiquetaAjustes="Ajustes de imagen"
                acciones={<><MesaBoton pista="Comparar con el original" texto="Comparar" atajo="mantén Espacio" icono={<IconoOjo />} pulsado={comparando} onMantener={setComparando} /><MesaBoton pista="Cambiar imagen" onClick={handleClear} /></>}
                descarga={<Accion principal icono={<IconoDescargar listo={descargado} />} onClick={download} disabled={!currentResult}>Descargar</Accion>}
                obra={<MesaEscenario vista pista={pista}><img src={comparando || !currentResult ? source.url : currentResult.url} alt={comparando ? "Imagen original" : "Vista previa del resultado"} /></MesaEscenario>}
                ajustes={<>
                    <div className="md-cifra" aria-live="polite">
                        <p className="md-rotulo">{currentResult ? `De ${formatearPeso(source.file.size)} a ${formatearPeso(currentResult.blob.size)}` : `Pesa ${formatearPeso(source.file.size)}`}</p>
                        <p className="md-grande">{savings === null ? "…" : savings > 0 ? `${savings} % menos` : savings === 0 ? "Pesa lo mismo" : `${Math.abs(savings)} % más`}</p>
                        <p className="md-ayuda">{currentResult && (currentResult.width !== source.image.naturalWidth || currentResult.height !== source.image.naturalHeight) ? `De ${medidas(source.image.naturalWidth, source.image.naturalHeight)} a ${medidas(currentResult.width, currentResult.height)}` : medidas(source.image.naturalWidth, source.image.naturalHeight)}{savings !== null && savings < 0 && mode === "comprimir-imagen" ? ". Te conviene quedarte con el original." : ""}</p>
                    </div>
                    {ajustesDe(false)}
                </>} />}
            {!lote && error && <p role="alert" className="mi-aviso mi-mal">{error}</p>}
        </main>
    </div>;
}
