"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { ToolPageHeader } from "@/components/tools/ToolPageHeader";
import { useToolTracking } from "@/hooks/useDebounce";
import { useToolAccess } from "@/hooks/useToolAccess";
import { ToolAccessBlocked } from "@/components/tools/ToolAccessBlocked";
import { ImageDropzone, useSinAbrirArchivoSoltado } from "@/components/tools/ImageDropzone";
import { BackgroundProcessor } from "@/components/tools/BackgroundProcessor";
import { composeSubject, createSubjectMask, MaskHistory, paintMaskStroke, readMaskAlpha, writeMaskAlpha, type MaskBackground, type MaskBrushMode, type MaskPoint } from "@/components/tools/MaskEngine";
import { Accion } from "@/components/tools/mesa/MesaDos";
import { MesaEscenario, MesaImagen } from "@/components/tools/mesa/MesaImagen";
import { MesaBarra, MesaBoton, MesaGrupo, MesaMuestras } from "@/components/tools/mesa/MesaRail";
import { Rango } from "@/components/tools/mesa/Controles";
import { IconoCapas, IconoDescargar, IconoDeshacer, IconoGoma, IconoOjo, IconoPincel, IconoRehacer } from "@/components/tools/mesa/MesaIcons";
import { canvasToBlob, canvasToObjectUrl, loadImageSource, sanitizeFileBaseName, triggerDownload } from "@/lib/tools/image-processing";

const MAX_PIXELS = 16_000_000;
const FILLS = [
    { id: "transparent", etiqueta: "Transparente", css: "transparent" },
    { id: "white", etiqueta: "Blanco", css: "#ffffff" },
    { id: "cream", etiqueta: "Marfil", css: "#f5f1e8" },
    { id: "dark", etiqueta: "Oscuro", css: "#17212b" },
    { id: "gradient", etiqueta: "Degradado", css: "linear-gradient(135deg, #c4f1de, #ddd6fe)" },
] as const;

const enMb = (bytes: number) => (bytes / 1048576).toLocaleString("es-CL", { maximumFractionDigits: 1, minimumFractionDigits: 1 });

type Status = "idle" | "processing" | "done" | "error";
interface Progress { key: string; label: string; current: number; total: number }
const INITIAL_PROGRESS: Progress = { key: "prepare", label: "Preparando tu imagen", current: 0, total: 0 };

function backgroundFill(id: string, custom: string): MaskBackground {
    if (id === "transparent") return null;
    if (id === "gradient") return { from: "#c4f1de", to: "#ddd6fe" };
    return { color: id === "custom" ? custom : FILLS.find(fill => fill.id === id)?.css ?? "#ffffff" };
}

export default function BackgroundRemoverPage() {
    const { isLoading, isAuthorized, accessType, toolName } = useToolAccess("quitar-fondo");
    const { trackImmediate } = useToolTracking("quitar-fondo");
    useSinAbrirArchivoSoltado();
    const [source, setSource] = useState<{ file: File; url: string } | null>(null);
    const [status, setStatus] = useState<Status>("idle");
    const [progress, setProgress] = useState<Progress>(INITIAL_PROGRESS);
    const [startedAt, setStartedAt] = useState(0);
    const [elapsed, setElapsed] = useState(0);
    const [error, setError] = useState<string | null>(null);
    const [dimensions, setDimensions] = useState({ width: 1, height: 1 });
    const [fill, setFill] = useState("transparent");
    const [custom, setCustom] = useState("#bbf7d0");
    const [brushMode, setBrushMode] = useState<MaskBrushMode>("erase");
    const [brushSize, setBrushSize] = useState(36);
    const [hardness, setHardness] = useState(70);
    const [cursor, setCursor] = useState<MaskPoint | null>(null);
    const [historyState, setHistoryState] = useState({ undo: false, redo: false, cambios: 0 });
    const [revision, setRevision] = useState(0);
    const [exporting, setExporting] = useState(false);
    const [downloaded, setDownloaded] = useState(false);
    const [copiado, setCopiado] = useState(false);
    const [manual, setManual] = useState(false);
    const [comparando, setComparando] = useState(false);
    const [verMascara, setVerMascara] = useState(false);
    const [pulso, setPulso] = useState<MaskBrushMode | null>(null);
    const sourceRef = useRef<typeof source>(null);
    const originalRef = useRef<HTMLImageElement | null>(null);
    const maskRef = useRef<HTMLCanvasElement | null>(null);
    const initialRef = useRef<Uint8ClampedArray | null>(null);
    const historyRef = useRef<MaskHistory | null>(null);
    const processorRef = useRef<BackgroundProcessor | null>(null);
    const requestRef = useRef(0);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const strokeRef = useRef<{ point: MaskPoint; pointerId: number } | null>(null);
    const keyboardPointRef = useRef<MaskPoint | null>(null);
    const paintFrameRef = useRef(0);
    const pulsoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const copiaTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const comparandoTecladoRef = useRef(false);
    const downloadUrlsRef = useRef(new Map<string, ReturnType<typeof setTimeout>>());

    useEffect(() => {
        const downloadUrls = downloadUrlsRef.current;
        return () => {
            requestRef.current += 1;
            processorRef.current?.cancel();
            cancelAnimationFrame(paintFrameRef.current);
            if (pulsoTimer.current) clearTimeout(pulsoTimer.current);
            if (copiaTimer.current) clearTimeout(copiaTimer.current);
            for (const [url, timer] of downloadUrls) { clearTimeout(timer); URL.revokeObjectURL(url); }
            downloadUrls.clear();
            if (sourceRef.current) URL.revokeObjectURL(sourceRef.current.url);
        };
    }, []);

    useEffect(() => {
        if (status !== "processing") return;
        const interval = setInterval(() => setElapsed(Math.floor((Date.now() - startedAt) / 1000)), 1000);
        return () => clearInterval(interval);
    }, [startedAt, status]);

    const draw = useCallback(() => {
        const canvas = canvasRef.current;
        const mask = maskRef.current;
        const original = originalRef.current;
        if (!canvas || !mask || !original) return;
        const scale = Math.min(1, 1400 / Math.max(mask.width, mask.height));
        const width = Math.max(1, Math.round(mask.width * scale));
        const height = Math.max(1, Math.round(mask.height * scale));
        if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
        if (comparando) {
            const context = canvas.getContext("2d");
            if (!context) return;
            context.globalCompositeOperation = "source-over";
            context.clearRect(0, 0, width, height);
            context.drawImage(original, 0, 0, width, height);
            return;
        }
        // El original al 22 % en modo restaurar enseña lo que se puede recuperar. Nunca entra en la exportación.
        composeSubject(canvas, original, mask, backgroundFill(fill, custom), verMascara, brushMode === "restore" && !verMascara);
    }, [fill, custom, comparando, verMascara, brushMode]);

    useEffect(() => { draw(); }, [draw, status, revision]);

    const updateHistory = useCallback(() => {
        const history = historyRef.current;
        setHistoryState({ undo: history?.canUndo ?? false, redo: history?.canRedo ?? false, cambios: history?.cambios ?? 0 });
        setRevision(value => value + 1);
        setDownloaded(false);
        setCopiado(false);
    }, []);

    const reset = useCallback(() => {
        requestRef.current += 1;
        processorRef.current?.cancel();
        // La URL blob: de la imagen es de esta página: el recuadro de carga ya se desmontó.
        if (sourceRef.current) URL.revokeObjectURL(sourceRef.current.url);
        sourceRef.current = null;
        originalRef.current = null;
        maskRef.current = null;
        initialRef.current = null;
        historyRef.current = null;
        strokeRef.current = null;
        keyboardPointRef.current = null;
        setSource(null);
        setStatus("idle");
        setError(null);
        setCursor(null);
        setExporting(false);
        setDownloaded(false);
        setCopiado(false);
        setManual(false);
        setComparando(false);
        setVerMascara(false);
        setHistoryState({ undo: false, redo: false, cambios: 0 });
    }, []);

    const initializeMask = useCallback((canvas: HTMLCanvasElement, alpha: Uint8ClampedArray, isManual = false) => {
        maskRef.current = canvas;
        initialRef.current = alpha;
        historyRef.current = new MaskHistory(alpha);
        keyboardPointRef.current = { x: canvas.width / 2, y: canvas.height / 2 };
        setDimensions({ width: canvas.width, height: canvas.height });
        setStatus("done");
        setManual(isManual);
        setError(null);
        updateHistory();
    }, [updateHistory]);

    const processImage = useCallback(async (file: File, url: string) => {
        const request = ++requestRef.current;
        // Reuse a successfully initialized worker; replace a running job when the file changes.
        if (sourceRef.current && sourceRef.current.url !== url) URL.revokeObjectURL(sourceRef.current.url);
        sourceRef.current = { file, url };
        setSource({ file, url });
        setStatus("processing");
        setProgress(INITIAL_PROGRESS);
        setStartedAt(Date.now());
        setElapsed(0);
        setError(null);
        setFill("transparent");
        setCursor(null);
        setDownloaded(false);
        setCopiado(false);
        setManual(false);
        setComparando(false);
        setVerMascara(false);
        maskRef.current = null;
        initialRef.current = null;
        historyRef.current = null;
        originalRef.current = null;
        strokeRef.current = null;
        setHistoryState({ undo: false, redo: false, cambios: 0 });
        try {
            const original = await loadImageSource(url);
            if (request !== requestRef.current) return;
            if (original.naturalWidth * original.naturalHeight > MAX_PIXELS) {
                throw new Error("Esta imagen supera los 16 megapíxeles. Redimensiónala antes de quitar el fondo.");
            }
            originalRef.current = original;
            setDimensions({ width: original.naturalWidth, height: original.naturalHeight });
            if (!processorRef.current) processorRef.current = new BackgroundProcessor();
            setProgress({ key: "model", label: "Iniciando el motor de recorte", current: 0, total: 0 });
            const blob = await processorRef.current.process(file, (key, current, total) => {
                if (request !== requestRef.current) return;
                const labels: Record<string, string> = {
                    "compute:decode": "Leyendo la imagen",
                    "compute:inference": "Detectando el sujeto",
                    "compute:mask": "Separando el fondo",
                    "compute:encode": "Preparando el resultado",
                    compatible: "Preparando el modo compatible",
                };
                const label = key.startsWith("fetch:")
                    ? key.includes("/models/") ? "Descargando el modelo de recorte" : "Descargando el motor de imagen"
                    : labels[key] ?? "Preparando el recorte";
                setProgress({ key, label, current, total });
            });
            if (request !== requestRef.current) return;
            const resultUrl = URL.createObjectURL(blob);
            try {
                const resultImage = await loadImageSource(resultUrl);
                if (request !== requestRef.current) return;
                const { canvas, alpha } = createSubjectMask(resultImage);
                initializeMask(canvas, alpha);
            } finally { URL.revokeObjectURL(resultUrl); }
        } catch (failure) {
            if (request !== requestRef.current) return;
            setStatus("error");
            const message = failure instanceof Error ? failure.message : "No se pudo procesar esta imagen.";
            setError(/fetch|network|session|metadata|resource/i.test(message)
                ? "No se pudo descargar o iniciar el modelo. Revisa tu conexión y vuelve a intentarlo. También puedes editar la imagen manualmente."
                : message);
        }
    }, [initializeMask]);

    const openManualEditor = () => {
        const original = originalRef.current;
        if (!original) return;
        const canvas = document.createElement("canvas");
        canvas.width = original.naturalWidth;
        canvas.height = original.naturalHeight;
        const alpha = new Uint8ClampedArray(canvas.width * canvas.height).fill(255);
        writeMaskAlpha(canvas, alpha);
        initializeMask(canvas, alpha, true);
    };

    const historyAction = useCallback((action: "undo" | "redo" | "reset") => {
        const history = historyRef.current;
        const mask = maskRef.current;
        if (!history || !mask || strokeRef.current) return;
        if (action === "reset" && initialRef.current) history.push(initialRef.current);
        const alpha = action === "undo" ? history.undo() : action === "redo" ? history.redo() : history.current;
        writeMaskAlpha(mask, alpha);
        updateHistory();
        draw();
    }, [draw, updateHistory]);

    const finishStroke = useCallback(() => {
        if (!strokeRef.current) return;
        strokeRef.current = null;
        if (maskRef.current && historyRef.current) historyRef.current.push(readMaskAlpha(maskRef.current));
        updateHistory();
    }, [updateHistory]);

    const paint = useCallback((from: MaskPoint, to: MaskPoint) => {
        const mask = maskRef.current;
        const canvas = canvasRef.current;
        if (!mask || !canvas) return;
        const scale = mask.width / canvas.getBoundingClientRect().width;
        paintMaskStroke(mask, from, to, brushSize * scale, hardness, brushMode);
        cancelAnimationFrame(paintFrameRef.current);
        paintFrameRef.current = requestAnimationFrame(draw);
    }, [brushSize, hardness, brushMode, draw]);

    const cambiarModo = (modo: MaskBrushMode) => {
        setBrushMode(modo);
        setPulso(modo);
        if (pulsoTimer.current) clearTimeout(pulsoTimer.current);
        pulsoTimer.current = setTimeout(() => setPulso(null), 260);
    };

    const pointerPoint = (event: PointerEvent<HTMLCanvasElement>): MaskPoint | null => {
        const mask = maskRef.current;
        const rect = event.currentTarget.getBoundingClientRect();
        if (!mask || !rect.width || !rect.height) return null;
        return { x: (event.clientX - rect.left) / rect.width * mask.width, y: (event.clientY - rect.top) / rect.height * mask.height };
    };

    const puedePintar = status === "done" && !comparando && !exporting;

    const pointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
        if (!puedePintar) return;
        const point = pointerPoint(event);
        if (!point) return;
        setCursor(point);
        if (strokeRef.current?.pointerId !== event.pointerId) return;
        event.preventDefault();
        paint(strokeRef.current.point, point);
        strokeRef.current.point = point;
    };

    const pointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
        if (!puedePintar || event.button !== 0 || strokeRef.current) return;
        const point = pointerPoint(event);
        if (!point) return;
        event.preventDefault();
        event.currentTarget.focus({ preventScroll: true });
        event.currentTarget.setPointerCapture(event.pointerId);
        strokeRef.current = { point, pointerId: event.pointerId };
        keyboardPointRef.current = point;
        setCursor(point);
        paint(point, point);
        setDownloaded(false);
    };

    const editorKeys = (event: KeyboardEvent<HTMLCanvasElement>) => {
        if (status !== "done" || exporting) return;
        const point = keyboardPointRef.current;
        const mask = maskRef.current;
        if (!point || !mask) return;
        const key = event.key.toLowerCase();
        if ((event.ctrlKey || event.metaKey) && key === "z") {
            event.preventDefault();
            historyAction(event.shiftKey ? "redo" : "undo");
            return;
        }
        if (!event.ctrlKey && !event.metaKey && !event.altKey) {
            if (key === "e") { cambiarModo("erase"); return; }
            if (key === "r") { cambiarModo("restore"); return; }
            if (key === "m") { setVerMascara(value => !value); return; }
            if (key === "c") { if (!event.repeat) { comparandoTecladoRef.current = true; setComparando(true); } return; }
            if (event.key === "[") { setBrushSize(size => Math.max(4, size - 4)); return; }
            if (event.key === "]") { setBrushSize(size => Math.min(140, size + 4)); return; }
        }
        const step = Math.max(1, Math.round(mask.width / 100)) * (event.shiftKey ? 5 : 1);
        const delta: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
        if (delta[event.key]) {
            event.preventDefault();
            const [x, y] = delta[event.key];
            const next = { x: Math.max(0, Math.min(mask.width, point.x + x)), y: Math.max(0, Math.min(mask.height, point.y + y)) };
            keyboardPointRef.current = next;
            setCursor(next);
        } else if (event.key === " " || event.key === "Enter") {
            event.preventDefault();
            if (event.repeat || comparando) return;
            paint(point, point);
            historyRef.current?.push(readMaskAlpha(mask));
            updateHistory();
        }
    };

    const editorKeyUp = (event: KeyboardEvent<HTMLCanvasElement>) => {
        if (event.key.toLowerCase() === "c") { comparandoTecladoRef.current = false; setComparando(false); }
    };

    const composeFull = () => {
        const original = originalRef.current;
        const mask = maskRef.current;
        if (!original || !mask) return null;
        const canvas = document.createElement("canvas");
        canvas.width = mask.width;
        canvas.height = mask.height;
        composeSubject(canvas, original, mask, backgroundFill(fill, custom));
        return canvas;
    };

    const download = async () => {
        const input = sourceRef.current;
        if (!input || exporting) return;
        finishStroke();
        const canvas = composeFull();
        if (!canvas) return;
        const request = requestRef.current;
        setExporting(true);
        setError(null);
        try {
            const url = await canvasToObjectUrl(canvas, "image/png", 1);
            if (request !== requestRef.current) { URL.revokeObjectURL(url); return; }
            triggerDownload(url, `${sanitizeFileBaseName(input.file.name)}_${fill === "transparent" ? "sin_fondo" : "editada"}.png`); trackImmediate("download");
            const timer = setTimeout(() => { URL.revokeObjectURL(url); downloadUrlsRef.current.delete(url); }, 60_000);
            downloadUrlsRef.current.set(url, timer);
            setDownloaded(true);
        } catch {
            if (request === requestRef.current) setError("No se pudo descargar la imagen. Inténtalo de nuevo.");
        } finally { if (request === requestRef.current) setExporting(false); }
    };

    const copiar = async () => {
        if (exporting) return;
        finishStroke();
        const canvas = composeFull();
        if (!canvas) return;
        try {
            if (typeof ClipboardItem === "undefined" || !navigator.clipboard?.write) throw new Error("sin portapapeles");
            // La promesa va directo a ClipboardItem: Safari rechaza la escritura si antes se espera a que termine el PNG.
            await navigator.clipboard.write([new ClipboardItem({ "image/png": canvasToBlob(canvas, "image/png") })]);
            setError(null); trackImmediate("copy");
            setCopiado(true);
            if (copiaTimer.current) clearTimeout(copiaTimer.current);
            copiaTimer.current = setTimeout(() => setCopiado(false), 1600);
        } catch {
            setError("Tu navegador no permite copiar imágenes al portapapeles. Usa Descargar PNG.");
        }
    };

    const percent = progress.total > 0 ? Math.min(100, Math.round(progress.current / progress.total * 100)) : 0;
    const downloading = progress.key.startsWith("fetch:");
    const pista = status !== "done" ? undefined
        : copiado ? "Copiada: ya la puedes pegar"
        : comparando ? "Esta es la original"
        : verMascara ? "Lo blanco se queda y lo negro se va. Pinta para corregir."
        : brushMode === "erase" ? "Pinta sobre lo que sobra" : "Pinta sobre lo que falta: se ve tenue lo borrado";
    // Alto máximo del lienzo: 560 px o la mitad de la ventana, para que las herramientas de abajo sigan a la vista.
    const anchoLienzo = `min(100%, calc(min(560px, 50vh) * ${(dimensions.width / dimensions.height).toFixed(4)}))`;

    if (isLoading) return <main className="tool-main flex min-h-[50vh] items-center justify-center" aria-label="Cargando herramienta"><p role="status" className="cl-estado">Cargando…</p></main>;
    if (!isAuthorized) return <ToolAccessBlocked accessType={accessType} toolName={toolName || "Quitar fondo"} />;

    return (
        <div className="tool-page min-h-screen">
            <main className="tool-main pb-12">
                <ToolPageHeader slug="quitar-fondo" />

                {!source ? (
                    <ImageDropzone onImageLoad={(file, url) => { void processImage(file, url); }} accept={["image/png", "image/jpeg", "image/webp"]} maxSize={20 * 1024 * 1024} label="Elegir una imagen" ejemplo="objeto" sublabel="El fondo se quita apenas la eliges. Descargas un PNG transparente, sin marca de agua." />
                ) : status !== "done" ? (
                    <MesaImagen etiqueta="Estudio de quitar fondo" nombre={source.file.name} titulo={status === "error" ? "El recorte no se completó" : "Quitando el fondo"} etiquetaAjustes="Avance del recorte" ajustesPrimero
                        obra={<MesaEscenario vista className="mi-preparando"><img src={source.url} alt="Imagen que se está preparando" /></MesaEscenario>}
                        ajustes={status === "error" ? <>
                            <p role="alert" className="mi-aviso">{error}</p>
                            <div className="mi-barra">
                                <Accion principal onClick={() => { void processImage(source.file, source.url); }}>Volver a intentar</Accion>
                                {originalRef.current && <Accion icono={<IconoPincel />} onClick={openManualEditor}>Abrir editor manual</Accion>}
                                <Accion onClick={reset}>Elegir otra imagen</Accion>
                            </div>
                        </> : <>
                            <div className="mi-avance" aria-busy="true">
                                <div><span role="status" aria-live="polite">{progress.label}</span><span>{elapsed} s</span></div>
                                <progress max={progress.total || 1} value={progress.total > 0 ? progress.current : undefined} aria-label={progress.label} aria-valuetext={downloading ? `${percent} % de esta descarga` : progress.label} />
                                <p className="cl-nota">{downloading && progress.total > 0 ? `${enMb(progress.current)} de ${enMb(progress.total)} MB. Es el modelo que recorta: se baja una vez y queda guardado.` : progress.key.startsWith("compute:") ? "Se hace en tu equipo: la imagen no se sube." : "La primera vez se baja el modelo que recorta."}</p>
                            </div>
                            <div className="mi-barra"><Accion onClick={reset}>Cancelar</Accion></div>
                        </>} />
                ) : (
                    <MesaImagen etiqueta="Estudio de quitar fondo" nombre={source.file.name} titulo="Resultado" etiquetaAjustes="Ajustes del recorte"
                        acciones={<><MesaBoton pista="Comparar con el original" texto="Comparar" atajo="mantén C" icono={<IconoOjo />} pulsado={comparando} onMantener={setComparando} /><MesaBoton pista="Elegir otra imagen" texto="Otra imagen" onClick={reset} /></>}
                        descarga={<><MesaBoton pista="Copiar PNG" texto="Copiar" disabled={exporting} onClick={() => { void copiar(); }} /><Accion principal onClick={() => { void download(); }} disabled={exporting} icono={<IconoDescargar listo={downloaded} />}>Descargar PNG</Accion></>}
                        obra={<>
                            <MesaEscenario pista={pista} cambios={historyState.cambios} pulso={pulso} className="mi-pintar">
                                <div className="mesa-lienzo" style={{ width: anchoLienzo, aspectRatio: `${dimensions.width} / ${dimensions.height}` }}>
                                    <canvas ref={canvasRef} aria-label={verMascara ? "Máscara editable del recorte" : "Resultado editable"} aria-describedby="background-keyboard-help" tabIndex={0} onKeyDown={editorKeys} onKeyUp={editorKeyUp} onFocus={() => setCursor(keyboardPointRef.current)} onBlur={() => { finishStroke(); setCursor(null); if (comparandoTecladoRef.current) { comparandoTecladoRef.current = false; setComparando(false); } }} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={event => { if (event.pointerId !== strokeRef.current?.pointerId) return; finishStroke(); if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); }} onPointerCancel={finishStroke} onLostPointerCapture={finishStroke} onPointerLeave={() => { if (!strokeRef.current) setCursor(null); }} style={{ touchAction: "none", cursor: comparando ? "default" : "none" }} />
                                    {cursor && !comparando && <div className="mesa-cursor" data-modo={brushMode} style={{ left: `${cursor.x / dimensions.width * 100}%`, top: `${cursor.y / dimensions.height * 100}%`, width: brushSize, height: brushSize }} />}
                                </div>
                            </MesaEscenario>
                            <MesaBarra etiqueta="Herramientas de retoque">
                                <MesaGrupo etiqueta="Modo del pincel">
                                    <MesaBoton pista="Borrar" atajo="E" icono={<IconoGoma />} pulsado={brushMode === "erase"} onClick={() => cambiarModo("erase")} />
                                    <MesaBoton pista="Restaurar" atajo="R" icono={<IconoPincel />} pulsado={brushMode === "restore"} onClick={() => cambiarModo("restore")} />
                                </MesaGrupo>
                                <MesaBoton pista="Deshacer pincelada" texto="Deshacer" atajo="Ctrl+Z" icono={<IconoDeshacer />} disabled={!historyState.undo || exporting} onClick={() => historyAction("undo")} />
                                <MesaBoton pista="Rehacer pincelada" texto="Rehacer" atajo="Ctrl+Mayús+Z" icono={<IconoRehacer />} disabled={!historyState.redo || exporting} onClick={() => historyAction("redo")} />
                                <MesaBoton pista="Ver máscara" atajo="M" icono={<IconoCapas />} pulsado={verMascara} onClick={() => setVerMascara(value => !value)} />
                                <MesaBoton pista="Volver al recorte inicial" disabled={!historyState.undo || exporting} onClick={() => historyAction("reset")} />
                            </MesaBarra>
                        </>}
                        ajustes={<>
                            <div className="md-campo"><p className="md-etiqueta">Fondo</p>
                                <MesaMuestras etiqueta="Fondo de salida" opciones={[...FILLS]} valor={fill} onCambio={id => { setFill(id); setDownloaded(false); setCopiado(false); }}>
                                    <span className="mesa-muestra mesa-muestra-propio" title="Elegir un color" data-activo={fill === "custom" ? "true" : "false"}><input aria-label="Color de fondo personalizado" type="color" value={custom} onChange={event => { setCustom(event.target.value); setFill("custom"); setDownloaded(false); setCopiado(false); }} onClick={() => setFill("custom")} /></span>
                                </MesaMuestras>
                            </div>
                            <Rango id="background-brush-size" etiqueta="Tamaño del pincel" valor={brushSize} min={4} max={140} lectura={`${brushSize} px`} alCambiar={setBrushSize} />
                            <Rango id="background-brush-hardness" etiqueta="Dureza" valor={hardness} min={0} max={100} lectura={`${hardness} %`} extremos={["Borde suave", "Borde firme"]} alCambiar={setHardness} />
                            <p className="cl-nota">{dimensions.width.toLocaleString("es-CL")} × {dimensions.height.toLocaleString("es-CL")}&nbsp;px, con tus retoques incluidos.{manual ? " Edición a mano: el recorte automático no se usó." : ""}</p>
                            {error && <p role="alert" className="mi-aviso mi-mal">{error}</p>}
                            <details className="md-desplegable">
                                <summary>Cómo usarlo con el teclado</summary>
                                <p id="background-keyboard-help" className="cl-nota">Con la imagen enfocada, las flechas mueven el pincel, Espacio pinta y Mayús acelera. E borra, R restaura, [ y ] cambian el tamaño, C compara mientras la mantienes y M muestra la máscara. Ctrl o ⌘ Z deshace.</p>
                            </details>
                        </>} />
                )}
                {!source && <p className="cl-nota mi-consejo">Los retratos y productos nítidos, con un fondo distinto al sujeto, salen mejor. Después puedes borrar o restaurar partes con un pincel.</p>}
            </main>
        </div>
    );
}
