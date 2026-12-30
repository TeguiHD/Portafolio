"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { Accion, Campo } from "@/components/tools/mesa/MesaDos";
import { MesaEscenario, MesaImagen } from "@/components/tools/mesa/MesaImagen";
import { MesaBoton } from "@/components/tools/mesa/MesaRail";
import { CampoColor, Rango } from "@/components/tools/mesa/Controles";
import { Interruptor } from "@/components/tools/mesa/Interruptor";
import { IconoDescargar } from "@/components/tools/mesa/MesaIcons";
import { ToolPageHeader } from "@/components/tools/ToolPageHeader";
import { useToolTracking } from "@/hooks/useDebounce";
import { useToolAccess } from "@/hooks/useToolAccess";
import { ToolAccessBlocked } from "@/components/tools/ToolAccessBlocked";
import { ImageDropzone, useSinAbrirArchivoSoltado } from "@/components/tools/ImageDropzone";
import { canvasToBlob, drawImageToCanvas, loadImageSource, revokeObjectUrl } from "@/lib/tools/image-processing";
import { descargarBlob } from "@/lib/tools/descargar";
import { useCopiarHerramienta } from "@/components/tools/chile/comunes";
import { empaquetarIco } from "@/lib/tools/ico";

const FAVICON_SIZES = [
    { size: 16, name: "favicon-16x16.png", desc: "Pestaña" },
    { size: 32, name: "favicon-32x32.png", desc: "Pestaña HD" },
    { size: 48, name: "favicon-48x48.png", desc: "Windows" },
    { size: 64, name: "favicon-64x64.png", desc: "Safari" },
    { size: 128, name: "icon-128x128.png", desc: "Chrome" },
    { size: 180, name: "apple-touch-icon.png", desc: "iPhone" },
    { size: 192, name: "android-chrome-192x192.png", desc: "Android" },
    { size: 512, name: "android-chrome-512x512.png", desc: "App web" },
];
const ICO_SIZES = [16, 32, 48];
const APPLE_SIZE = 180;
const NOMBRE_POR_DEFECTO = "Mi sitio";

function etiquetasHtml(colorTema: string) {
    return `<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">
<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<meta name="theme-color" content="${colorTema}">`;
}

/** Va como texto: un .html con solo etiquetas <link> se abre en blanco en el navegador. */
function instrucciones(colorTema: string) {
    return `Cómo instalar estos favicons

1. Copia todos los archivos de este ZIP a la raíz de tu sitio (la carpeta donde está tu index.html).
2. Pega estas etiquetas dentro de <head> en tus páginas:

${etiquetasHtml(colorTema)}
`;
}

function crearManifest(nombre: string, nombreCorto: string, colorTema: string, colorFondo: string) {
    const nombreFinal = nombre.trim() || NOMBRE_POR_DEFECTO;
    return JSON.stringify({
        name: nombreFinal,
        short_name: nombreCorto.trim() || nombreFinal,
        icons: FAVICON_SIZES.filter((entry) => [192, 512].includes(entry.size)).map((entry) => ({ src: `/${entry.name}`, sizes: `${entry.size}x${entry.size}`, type: "image/png" })),
        theme_color: colorTema,
        background_color: colorFondo,
        display: "standalone",
    }, null, 2);
}

type FaviconPreview = { size: number; url: string; blob: Blob };

export default function FaviconGeneratorPage() {
    const { isLoading, isAuthorized, accessType, toolName } = useToolAccess("favicon");
    const { trackImmediate } = useToolTracking("favicon");
    useSinAbrirArchivoSoltado();
    const [source, setSource] = useState<{ id: number; file: File; url: string; image: HTMLImageElement } | null>(null);
    const [padding, setPadding] = useState(8);
    const [background, setBackground] = useState("#ffffff");
    const [transparent, setTransparent] = useState(true);
    // iOS no respeta la transparencia del apple-touch-icon: la pinta de negro. Ese icono siempre sale opaco.
    const [fondoApple, setFondoApple] = useState("#ffffff");
    const [nombreApp, setNombreApp] = useState("");
    const [nombreCorto, setNombreCorto] = useState("");
    const [colorTema, setColorTema] = useState("#ffffff");
    const [generated, setGenerated] = useState<{ key: string; items: FaviconPreview[] } | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [decoding, setDecoding] = useState(false);
    const [packing, setPacking] = useState(false);
    const [zipDescargado, setZipDescargado] = useState<string | null>(null);
    const { copiado, fallo, copiar } = useCopiarHerramienta("favicon");
    const sourceVersion = useRef(0);
    const previewsRef = useRef<FaviconPreview[]>([]);
    // La URL blob: del logo es de esta página (el recuadro de carga se desmonta): se libera al cambiarlo o al salir.
    const urlFuenteRef = useRef<string | null>(null);
    const fondoIconoApple = transparent ? fondoApple : background;
    const key = JSON.stringify([source?.id, padding, background, transparent, fondoIconoApple]);
    const zipKey = JSON.stringify([key, nombreApp, nombreCorto, colorTema]);
    const previews = generated?.key === key ? generated.items : [];
    const snippet = etiquetasHtml(colorTema);

    const clearUrls = useCallback(() => {
        previewsRef.current.forEach((item) => revokeObjectUrl(item.url));
        previewsRef.current = [];
    }, []);

    const cambiarUrlFuente = useCallback((siguiente: string | null) => {
        if (urlFuenteRef.current !== siguiente) revokeObjectUrl(urlFuenteRef.current);
        urlFuenteRef.current = siguiente;
    }, []);

    const handleImageLoad = useCallback((file: File, url: string) => {
        const version = ++sourceVersion.current;
        clearUrls();
        cambiarUrlFuente(url);
        setSource(null);
        setGenerated(null);
        setError(null);
        setDecoding(true);
        setPacking(false);
        void loadImageSource(url).then((image) => {
            if (version === sourceVersion.current) setSource({ id: version, file, url, image });
        }).catch(() => {
            if (version === sourceVersion.current) setError("No se pudo leer la imagen. Prueba con otro archivo.");
        }).finally(() => { if (version === sourceVersion.current) setDecoding(false); });
    }, [clearUrls, cambiarUrlFuente]);

    const handleClear = useCallback(() => {
        sourceVersion.current += 1;
        clearUrls();
        cambiarUrlFuente(null);
        setSource(null);
        setGenerated(null);
        setError(null);
        setPacking(false);
    }, [clearUrls, cambiarUrlFuente]);

    useEffect(() => () => {
        sourceVersion.current += 1;
        clearUrls();
        cambiarUrlFuente(null);
    }, [clearUrls, cambiarUrlFuente]);

    useEffect(() => {
        if (!source) return;
        let cancelled = false;
        const timer = setTimeout(async () => {
            const next: FaviconPreview[] = [];
            try {
                for (const { size } of FAVICON_SIZES) {
                    const canvas = document.createElement("canvas");
                    canvas.width = canvas.height = size;
                    const context = canvas.getContext("2d");
                    if (!context) throw new Error("No se pudo generar el icono.");
                    const relleno = size === APPLE_SIZE ? fondoIconoApple : transparent ? null : background;
                    if (relleno) { context.fillStyle = relleno; context.fillRect(0, 0, size, size); }
                    const inset = size * padding / 100;
                    context.translate(inset, inset);
                    context.imageSmoothingEnabled = true;
                    context.imageSmoothingQuality = "high";
                    drawImageToCanvas(context, source.image, { width: size - inset * 2, height: size - inset * 2, fitMode: "contain" });
                    const blob = await canvasToBlob(canvas, "image/png");
                    if (cancelled) return;
                    next.push({ size, blob, url: URL.createObjectURL(blob) });
                }
                previewsRef.current.forEach((item) => revokeObjectUrl(item.url));
                previewsRef.current = next;
                setGenerated({ key, items: next });
                setError(null);
            } catch (cause) {
                if (!cancelled) setError(cause instanceof Error ? cause.message : "No se pudieron generar los favicons.");
            } finally {
                if (cancelled || next.length !== FAVICON_SIZES.length) next.forEach((item) => revokeObjectUrl(item.url));
            }
        }, 180);
        return () => { cancelled = true; clearTimeout(timer); };
    }, [source, padding, background, transparent, fondoIconoApple, key]);

    const handleDownloadZip = async () => {
        if (!previews.length || packing) return;
        const version = sourceVersion.current;
        setPacking(true);
        try {
            const JSZip = (await import("jszip")).default;
            const zip = new JSZip();
            for (const item of previews) zip.file(FAVICON_SIZES.find((entry) => entry.size === item.size)!.name, item.blob);
            const icoPngs = await Promise.all(ICO_SIZES.map(async (lado) => {
                const preview = previews.find((item) => item.size === lado);
                if (!preview) throw new Error(`Falta el tamaño ${lado}`);
                return { lado, png: await preview.blob.arrayBuffer() };
            }));
            zip.file("favicon.ico", empaquetarIco(icoPngs));
            zip.file("site.webmanifest", crearManifest(nombreApp, nombreCorto, colorTema, fondoIconoApple));
            zip.file("INSTRUCCIONES.txt", instrucciones(colorTema));
            const blob = await zip.generateAsync({ type: "blob" });
            if (version !== sourceVersion.current) return;
            descargarBlob(blob, "favicons.zip"); trackImmediate("download");
            setZipDescargado(zipKey);
        } catch {
            if (version === sourceVersion.current) setError("No se pudo crear el ZIP. Puedes descargar cada tamaño por separado.");
        } finally { if (version === sourceVersion.current) setPacking(false); }
    };

    if (isLoading) return <div className="flex min-h-[60vh] items-center justify-center" role="status" aria-label="Cargando herramienta"><LoaderCircle className="h-6 w-6 text-slate-400 motion-safe:animate-spin" /></div>;
    if (!isAuthorized) return <ToolAccessBlocked accessType={accessType} toolName={toolName || "Generador de favicons"} />;

    const pista = copiado === "html" ? "Etiquetas copiadas"
        : fallo === "html" ? "No se pudo copiar. Selecciónalas en «Cómo instalarlo»."
        : previews.length ? `El original mide ${source?.image.naturalWidth.toLocaleString("es-CL")} × ${source?.image.naturalHeight.toLocaleString("es-CL")} px` : error ? undefined : "Generando los tamaños…";
    const de = (size: number) => previews.find((item) => item.size === size);

    return <div className="tool-page"><main className="tool-main pb-12 pt-20 sm:pt-24">
        <ToolPageHeader slug="favicon" />
        {!source ? <><ImageDropzone onImageLoad={handleImageLoad} ejemplo="logo" label="Elegir tu logo" />{decoding && <p role="status" className="cl-estado">Abriendo la imagen…</p>}</> : <MesaImagen etiqueta="Estudio de favicons" nombre={source.file.name} etiquetaAjustes="Ajustes de favicon"
            acciones={<MesaBoton pista="Cambiar imagen" onClick={handleClear} />}
            descarga={<Accion principal onClick={() => { void handleDownloadZip(); }} disabled={!previews.length || packing} icono={packing ? <LoaderCircle className="mi-gira" /> : <IconoDescargar listo={zipDescargado === zipKey && previews.length > 0} />}>Descargar ZIP</Accion>}
            obra={<>
                <MesaEscenario pista={pista} className="mi-favicon">
                    <div className="mi-pestana">
                        <p><span><img src={de(32)?.url ?? source.url} width={16} height={16} alt="Favicon en una pestaña" />{nombreApp.trim() || "Tu página"}</span></p>
                        <div><img src={de(APPLE_SIZE)?.url ?? source.url} alt="Icono en pantalla de inicio" />{nombreCorto.trim() || nombreApp.trim() || "Tu página"}</div>
                    </div>
                    <div className="mi-tamanos" role="group" aria-label="Descargar tamaños individuales">{FAVICON_SIZES.map((item) => { const preview = de(item.size); return <button key={item.size} type="button" disabled={!preview} aria-label={`Descargar ${item.size} × ${item.size}, ${item.desc}`} onClick={() => preview && descargarBlob(preview.blob, item.name)}>{preview ? <img src={preview.url} alt="" /> : <LoaderCircle className="mi-gira" aria-hidden="true" />}<span>{item.size}&nbsp;px</span><small>{item.desc}</small></button>; })}</div>
                </MesaEscenario>
                <details className="md-desplegable"><summary>Cómo instalarlo</summary><div className="mi-ajustes"><p className="mi-aviso">Copia los archivos del ZIP a la raíz de tu sitio y pega esto dentro de {"<head>"}.</p><pre className="md-codigo" tabIndex={0} role="region" aria-label="Etiquetas HTML"><code>{snippet}</code></pre><div className="mi-barra"><MesaBoton pista="Copiar etiquetas HTML" texto={copiado === "html" ? "Copiadas" : "Copiar"} onClick={() => { void copiar(snippet, "html"); }} /></div></div></details>
            </>}
            ajustes={<>
                <Rango etiqueta="Margen interior" valor={padding} min={0} max={30} lectura={`${padding} %`} alCambiar={setPadding} />
                <div>
                    <Interruptor activo={transparent} alCambiar={setTransparent}>Fondo transparente</Interruptor>
                    {!transparent && <CampoColor etiqueta="Color de fondo" valor={background} alCambiar={setBackground} />}
                    {transparent && <><CampoColor etiqueta="Fondo del icono de Apple" valor={fondoApple} describe="favicon-apple-nota" alCambiar={setFondoApple} /><p id="favicon-apple-nota" className="cl-nota">iPhone y iPad pintan de negro lo transparente, por eso ese icono va con fondo.</p></>}
                </div>
                <div role="group" aria-labelledby="favicon-manifest" className="md-seccion mi-ajustes">
                    <h3 id="favicon-manifest">Si la guardan en el celular</h3>
                    <Campo etiqueta="Nombre de la app" htmlFor="favicon-nombre"><input id="favicon-nombre" className="cl-entrada cl-chica" type="text" value={nombreApp} maxLength={60} autoComplete="off" placeholder={NOMBRE_POR_DEFECTO} onChange={(event) => setNombreApp(event.target.value)} /></Campo>
                    <Campo etiqueta="Nombre corto" htmlFor="favicon-corto"><input id="favicon-corto" className="cl-entrada cl-chica" type="text" value={nombreCorto} maxLength={30} autoComplete="off" aria-describedby="favicon-corto-nota" placeholder={nombreApp.trim() || NOMBRE_POR_DEFECTO} onChange={(event) => setNombreCorto(event.target.value)} /><p id="favicon-corto-nota" className="cl-nota">Va bajo el icono. Si lo dejas vacío, se usa el nombre.</p></Campo>
                    <CampoColor etiqueta="Color del tema" valor={colorTema} alCambiar={setColorTema} />
                </div>
            </>} />}
        {error && <p role="alert" className="mi-aviso mi-mal">{error}</p>}
    </main></div>;
}
