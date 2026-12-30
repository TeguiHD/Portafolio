"use client";

import { useState, useRef, useCallback, useEffect, type ChangeEvent } from "react";
import { traerEjemplo, type Ejemplo } from "@/lib/tools/ejemplos";
import { convierteSolo, heicAJpg } from "@/lib/tools/heic";
import { BYTES_CABECERA, etiquetaFormato, extensionesAceptadas, formatoPorBytes, listaFormatos, pareceSvg } from "@/lib/tools/firmas-imagen";
import "./zona-imagen.css";

// SECURITY(NIST): Size limits to prevent DoS
const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB max
/** Máximo de imágenes por lote. */
export const MAX_LOTE = 20;

const HEIC = "image/heic";
type Validacion = { ok: true; archivo: File; heic?: boolean } | { ok: false; motivo: string };

// SECURITY(OWASP): el tipo se decide por los bytes (firma), no por la extensión ni por file.type.
async function validarArchivo(file: File, accept: readonly string[], maxSize: number): Promise<Validacion> {
    if (file.size > maxSize) return { ok: false, motivo: `El archivo es muy grande. Máximo: ${Math.round(maxSize / 1024 / 1024)} MB.` };
    if (file.size === 0) return { ok: false, motivo: "El archivo está vacío." };
    const cabecera = new Uint8Array(await file.slice(0, BYTES_CABECERA).arrayBuffer());
    let tipo = formatoPorBytes(cabecera);
    if (!tipo && accept.includes("image/svg+xml") && (file.type === "image/svg+xml" || /\.svg$/i.test(file.name)) && pareceSvg(await file.slice(0, 4096).text())) {
        tipo = "image/svg+xml";
    }
    if (!tipo) {
        return { ok: false, motivo: !file.type || accept.includes(file.type) ? "No pudimos reconocer esta imagen. Prueba con otro archivo o vuelve a exportarlo." : `Formato no soportado: ${etiquetaFormato(file.type)}. Usa ${listaFormatos(accept)}.` };
    }
    // Una foto HEIC se pasa a JPG para las herramientas que trabajan con JPG; la de metadatos la pide tal cual.
    if (tipo === HEIC && !accept.includes(HEIC) && accept.includes("image/jpeg")) return { ok: true, archivo: file, heic: true };
    if (!accept.includes(tipo)) return { ok: false, motivo: `Formato no soportado: ${etiquetaFormato(tipo)}. Usa ${listaFormatos(accept)}.` };
    // Con el tipo real (file.type puede venir vacío o mal puesto); new File no copia los bytes.
    return { ok: true, archivo: tipo === file.type ? file : new File([file], file.name, { type: tipo, lastModified: file.lastModified }) };
}

function leerComoDataUrl(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => (typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("No pudimos leer el archivo.")));
        reader.onerror = () => reject(new Error("No pudimos leer el archivo."));
        reader.onabort = () => reject(new Error("Lectura cancelada."));
        reader.readAsDataURL(file);
    });
}

/* ---- Pegar y soltar en toda la página ----
   Una sola escucha en window para todos los recuadros montados: cada evento lo recibe uno solo
   (el que contiene el objetivo o, si no, el primero visible), así no se duplican las cargas. */

interface Receptor {
    raiz: { readonly current: HTMLElement | null };
    enPagina: () => boolean;
    recibir: (archivos: File[]) => void;
    resaltar: (activo: boolean) => void;
}

const receptores: Receptor[] = [];
let resaltado: Receptor | null = null;
let profundidadArrastre = 0;
/** Páginas que, sin recuadro a la vista (ya en el editor), igual deben impedir que el navegador abra el archivo soltado. */
let guardias = 0;

function esVisible(elemento: HTMLElement): boolean {
    if (!elemento.isConnected) return false;
    return typeof elemento.checkVisibility === "function" ? elemento.checkVisibility() : elemento.getClientRects().length > 0;
}

function elegirReceptor(objetivo: EventTarget | null): Receptor | null {
    const visibles = receptores.filter((receptor) => receptor.raiz.current && esVisible(receptor.raiz.current));
    if (objetivo instanceof Node) {
        const propio = visibles.find((receptor) => receptor.raiz.current?.contains(objetivo));
        if (propio) return propio;
    }
    return visibles.find((receptor) => receptor.enPagina()) ?? null;
}

function marcar(receptor: Receptor | null) {
    if (resaltado === receptor) return;
    resaltado?.resaltar(false);
    resaltado = receptor;
    receptor?.resaltar(true);
}

function llevaArchivos(evento: DragEvent): boolean {
    return Array.from(evento.dataTransfer?.types ?? []).includes("Files");
}

function esCampoDeTexto(elemento: Element | null): boolean {
    if (elemento instanceof HTMLTextAreaElement) return true;
    if (elemento instanceof HTMLInputElement) return !["button", "checkbox", "color", "file", "hidden", "image", "radio", "range", "reset", "submit"].includes(elemento.type);
    return elemento instanceof HTMLElement && elemento.isContentEditable;
}

function archivosDelPortapapeles(datos: DataTransfer): File[] {
    const archivos = Array.from(datos.files);
    if (archivos.length) return archivos;
    for (const item of Array.from(datos.items)) {
        const archivo = item.kind === "file" ? item.getAsFile() : null;
        if (archivo) archivos.push(archivo);
    }
    return archivos;
}

function alEntrarArrastre(evento: DragEvent) {
    if (llevaArchivos(evento)) profundidadArrastre += 1;
}

function alSalirArrastre(evento: DragEvent) {
    if (!llevaArchivos(evento)) return;
    profundidadArrastre = Math.max(0, profundidadArrastre - 1);
    if (profundidadArrastre === 0) marcar(null);
}

function alArrastrarEncima(evento: DragEvent) {
    if (!llevaArchivos(evento)) return;
    const receptor = elegirReceptor(evento.target);
    marcar(receptor);
    if (!evento.dataTransfer) return;
    if (receptor) {
        evento.preventDefault();
        evento.dataTransfer.dropEffect = "copy";
    } else if (guardias > 0 && !evento.defaultPrevented) {
        // Sin esto, soltar una imagen sobre el editor hace que el navegador la abra y se pierde el trabajo.
        evento.preventDefault();
        evento.dataTransfer.dropEffect = "none";
    }
}

function alSoltar(evento: DragEvent) {
    profundidadArrastre = 0;
    marcar(null);
    if (evento.defaultPrevented || !evento.dataTransfer || !llevaArchivos(evento)) return;
    const receptor = elegirReceptor(evento.target);
    if (!receptor) {
        if (guardias > 0) evento.preventDefault();
        return;
    }
    evento.preventDefault();
    receptor.recibir(Array.from(evento.dataTransfer.files));
}

function alPegar(evento: ClipboardEvent) {
    if (evento.defaultPrevented || !evento.clipboardData) return;
    // En un campo de texto manda el pegado normal, salvo que el portapapeles traiga solo una imagen (no hay texto que pegar).
    if (esCampoDeTexto(document.activeElement) && evento.clipboardData.types.includes("text/plain")) return;
    const archivos = archivosDelPortapapeles(evento.clipboardData);
    if (!archivos.length) return;
    const receptor = elegirReceptor(evento.target);
    if (!receptor) return;
    evento.preventDefault();
    receptor.recibir(archivos);
}

let escuchando = false;

/** Pone o quita las escuchas de window según haya recuadros o páginas que las necesiten. */
function sincronizarEscuchas() {
    const hacenFalta = receptores.length > 0 || guardias > 0;
    if (hacenFalta === escuchando) return;
    escuchando = hacenFalta;
    if (hacenFalta) {
        window.addEventListener("dragenter", alEntrarArrastre);
        window.addEventListener("dragleave", alSalirArrastre);
        window.addEventListener("dragover", alArrastrarEncima);
        window.addEventListener("drop", alSoltar);
        window.addEventListener("paste", alPegar);
        return;
    }
    profundidadArrastre = 0;
    window.removeEventListener("dragenter", alEntrarArrastre);
    window.removeEventListener("dragleave", alSalirArrastre);
    window.removeEventListener("dragover", alArrastrarEncima);
    window.removeEventListener("drop", alSoltar);
    window.removeEventListener("paste", alPegar);
}

/** La usan también las herramientas de documentos (documentos/ZonaArchivos.tsx). */
export function registrarReceptor(receptor: Receptor): () => void {
    receptores.push(receptor);
    sincronizarEscuchas();
    return () => {
        const indice = receptores.indexOf(receptor);
        if (indice >= 0) receptores.splice(indice, 1);
        if (resaltado === receptor) resaltado = null;
        sincronizarEscuchas();
    };
}

/**
 * Para las páginas que esconden el recuadro al abrir el editor: mientras estén montadas, soltar un archivo fuera de un
 * recuadro no hace nada, en vez de que el navegador abra la imagen y se pierda lo hecho.
 */
export function useSinAbrirArchivoSoltado() {
    useEffect(() => {
        guardias += 1;
        sincronizarEscuchas();
        return () => {
            guardias -= 1;
            sincronizarEscuchas();
        };
    }, []);
}

interface ImageDropzoneProps {
    /**
     * Recibe el archivo ya validado (con el tipo real en `file.type`) y una URL para mostrarlo.
     * Por defecto es una URL `blob:`. Este recuadro la libera cuando entrega otra o al pulsar «Quitar imagen»;
     * si se desmonta, la URL sigue viva y conviene que la libere quien la recibió (URL.revokeObjectURL).
     */
    onImageLoad: (file: File, url: string) => void;
    accept?: string[];
    maxSize?: number;
    /** Lo que dice el botón principal. */
    label?: string;
    /** Una línea con lo que conviene saber antes de elegir. */
    sublabel?: string;
    currentImage?: string | null;
    onClear?: () => void;
    /** Permite elegir o soltar varias imágenes (hasta 20). */
    multiple?: boolean;
    /** Con `multiple`: recibe los archivos válidos cuando son dos o más. Con uno solo se llama a `onImageLoad`. */
    onMultipleLoad?: (files: File[]) => void;
    /** "dataUrl" entrega el archivo entero en base64: úsalo solo si la herramienta necesita ese texto. */
    entrega?: "blob" | "dataUrl";
    /** La imagen de «Probar con un ejemplo»; false si la herramienta trae el suyo. */
    ejemplo?: Ejemplo | false;
    /** Ofrece «Sacar una foto» en el celular. Con un logo no: se elige de la galería o de una carpeta. */
    camara?: boolean;
    /** Escucha pegar (Ctrl/⌘ V) y soltar en toda la página mientras el recuadro esté visible. */
    enPagina?: boolean;
}

export function ImageDropzone({
    onImageLoad,
    accept = ["image/png", "image/jpeg", "image/webp", "image/gif", "image/bmp"],
    maxSize = MAX_FILE_SIZE,
    label = "Elegir una imagen",
    sublabel,
    currentImage,
    onClear,
    multiple = false,
    onMultipleLoad,
    entrega = "blob",
    ejemplo = "foto",
    camara = ejemplo !== "logo",
    enPagina = true,
}: ImageDropzoneProps) {
    const [isDragging, setIsDragging] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [aviso, setAviso] = useState<string | null>(null);
    const [isValidating, setIsValidating] = useState(false);
    const [pasando, setPasando] = useState(false);
    // El selector del iPhone entrega JPG por su cuenta; a los demás hay que decirles que un HEIC también sirve.
    const [conHeic, setConHeic] = useState(false);
    useEffect(() => { setConHeic(!convierteSolo()); }, []);
    const [selectedName, setSelectedName] = useState("");
    const [selectedBytes, setSelectedBytes] = useState(0);
    const inputRef = useRef<HTMLInputElement>(null);
    const camaraRef = useRef<HTMLInputElement>(null);
    const raiz = useRef<HTMLDivElement>(null);
    const leyendo = useRef(false);
    const ultimaUrl = useRef<string | null>(null);
    const maxMb = Math.round(maxSize / 1024 / 1024);

    const handleFiles = useCallback(async (entrada: FileList | File[] | null) => {
        if (!entrada || entrada.length === 0 || leyendo.current) return;
        leyendo.current = true;
        // Instantánea: el FileList del input es "vivo" y el onChange limpia
        // input.value justo después de llamar aquí, así que tras el primer
        // await files[0] sería undefined y los consumidores recibirían un File nulo.
        const archivos = Array.from(entrada);
        const enLote = multiple && !!onMultipleLoad;
        const candidatos = archivos.slice(0, enLote ? MAX_LOTE : 1);
        setError(null);
        setAviso(null);
        setIsValidating(true);
        try {
            const validos: File[] = [];
            const rechazos: string[] = [];
            let pasadas = 0;
            for (const archivo of candidatos) {
                let validacion = await validarArchivo(archivo, accept, maxSize);
                if (validacion.ok && validacion.heic) {
                    setPasando(true);
                    try { validacion = { ok: true, archivo: await heicAJpg(archivo) }; pasadas++; }
                    catch { validacion = { ok: false, motivo: "No se pudo abrir esta foto HEIC. Expórtala como JPG desde tu teléfono y prueba de nuevo." }; }
                }
                if (validacion.ok) validos.push(validacion.archivo);
                else rechazos.push(candidatos.length > 1 ? `${archivo.name}: ${validacion.motivo}` : validacion.motivo);
            }
            if (rechazos.length) setError(rechazos.length > 3 ? `${rechazos.slice(0, 3).join(" ")} Y ${rechazos.length - 3} más.` : rechazos.join(" "));
            const fuera = archivos.length - candidatos.length;
            setAviso([
                fuera > 0 ? (enLote ? `Se cargan hasta ${MAX_LOTE} imágenes a la vez: quedaron fuera ${fuera}.` : "Se usó solo la primera imagen.") : "",
                pasadas === 1 ? "La foto venía en HEIC: se pasó a JPG aquí mismo." : pasadas ? `${pasadas} fotos venían en HEIC: se pasaron a JPG aquí mismo.` : "",
            ].filter(Boolean).join(" ") || null);
            if (enLote && validos.length > 1) {
                onMultipleLoad?.(validos);
                return;
            }
            const archivo = validos[0];
            if (!archivo) return;
            const url = entrega === "dataUrl" ? await leerComoDataUrl(archivo) : URL.createObjectURL(archivo);
            if (entrega === "blob") {
                if (ultimaUrl.current) URL.revokeObjectURL(ultimaUrl.current);
                ultimaUrl.current = url;
            }
            setSelectedName(archivo.name);
            setSelectedBytes(archivo.size);
            onImageLoad(archivo, url);
        } catch {
            setError("No pudimos leer la imagen. Inténtalo con otro archivo.");
        } finally {
            leyendo.current = false;
            setIsValidating(false);
            setPasando(false);
        }
    }, [accept, maxSize, multiple, onMultipleLoad, onImageLoad, entrega]);

    // Las escuchas de window viven mientras el recuadro esté montado; leen siempre la versión más reciente.
    const recibir = useRef(handleFiles);
    const enPaginaRef = useRef(enPagina);
    useEffect(() => {
        recibir.current = handleFiles;
        enPaginaRef.current = enPagina;
    }, [handleFiles, enPagina]);
    useEffect(() => registrarReceptor({
        raiz,
        enPagina: () => enPaginaRef.current,
        recibir: (archivos) => { void recibir.current(archivos); },
        resaltar: setIsDragging,
    }), []);

    const handleChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
        void handleFiles(e.target.files);
        // Así se puede volver a elegir el mismo archivo.
        e.target.value = "";
    }, [handleFiles]);

    const quitar = () => {
        onClear?.();
        if (ultimaUrl.current) URL.revokeObjectURL(ultimaUrl.current);
        ultimaUrl.current = null;
        setError(null);
        setAviso(null);
        setSelectedName("");
        setSelectedBytes(0);
    };

    const probar = async () => {
        if (!ejemplo || leyendo.current) return;
        setIsValidating(true);
        try { const archivo = await traerEjemplo(ejemplo); await handleFiles([archivo]); }
        catch { setError("No se pudo traer el ejemplo. Revisa tu conexión e inténtalo de nuevo."); }
        finally { setIsValidating(false); }
    };

    const conCamara = camara && accept.includes("image/jpeg");
    const formatos = listaFormatos(accept.includes("image/jpeg") ? [...accept, HEIC] : accept);

    return (
        <div ref={raiz} className="zi" data-encima={isDragging || undefined}>
            <input ref={inputRef} type="file" name="imagen" accept={extensionesAceptadas(conHeic && accept.includes("image/jpeg") && !accept.includes(HEIC) ? [...accept, HEIC] : accept)} onChange={handleChange} aria-label="Seleccionar imagen" className="sr-only" tabIndex={-1} multiple={multiple} />
            {currentImage ? (
                <div className="zi-puesta">
                    <img src={currentImage} alt="Imagen seleccionada" />
                    <p><b>{selectedName || "Imagen elegida"}</b>{selectedBytes > 0 ? `${Math.max(1, Math.round(selectedBytes / 1024)).toLocaleString("es-CL")} KB` : null}</p>
                    <div>
                        <button type="button" onClick={() => inputRef.current?.click()} disabled={isValidating}>Cambiar</button>
                        {onClear && <button type="button" onClick={quitar} disabled={isValidating} aria-label="Quitar imagen">Quitar</button>}
                    </div>
                </div>
            ) : (
                <div role="group" aria-label="Área para soltar o pegar una imagen" className="zi-vacia">
                    <button type="button" className="zi-elegir" onClick={() => inputRef.current?.click()} disabled={isValidating}>
                        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="9" cy="10" r="1.5" /><path d="m21 16-5-5-8 8" /></svg>
                        {isValidating ? "Preparando la imagen…" : label}
                    </button>
                    <p className="zi-soltar">{isDragging ? "Suéltala aquí" : enPagina ? `O ${multiple ? "suéltalas o pégalas" : "suéltala o pégala"} en cualquier parte de la página` : `O ${multiple ? "suéltalas" : "suéltala"} aquí`}</p>
                    {conCamara || ejemplo ? <div className="zi-otras">
                        {conCamara ? <>
                            <input ref={camaraRef} type="file" name="camara" accept="image/*" capture="environment" onChange={handleChange} aria-label="Foto de la cámara" className="sr-only" tabIndex={-1} />
                            <button type="button" className="zi-camara" onClick={() => camaraRef.current?.click()} disabled={isValidating}>Sacar una foto</button>
                        </> : null}
                        {ejemplo ? <button type="button" onClick={() => void probar()} disabled={isValidating}>Probar con un ejemplo</button> : null}
                    </div> : null}
                    <p className="zi-nota">{sublabel ? `${sublabel} ` : ""}{formatos}, de hasta {maxMb}&nbsp;MB{multiple ? ` cada una y ${MAX_LOTE} a la vez` : ""}.</p>
                </div>
            )}
            {isValidating && <p role="status" className="zi-dicho">{pasando ? "Pasando la foto HEIC a JPG…" : "Leyendo y comprobando la imagen…"}</p>}
            {aviso && <p role="status" className="zi-dicho">{aviso}</p>}
            {error && <p role="alert" className="zi-dicho zi-mal">{error}</p>}
        </div>
    );
}
