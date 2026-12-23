"use client";

import { useMemo, useState } from "react";
import { Copy, Download, ArrowLeftRight, Check, X, AlertCircle } from "lucide-react";
import { ToolPageHeader } from "@/components/tools/ToolPageHeader";
import { ImageDropzone } from "@/components/tools/ImageDropzone";
import { useToolAccess } from "@/hooks/useToolAccess";
import { ToolAccessBlocked } from "@/components/tools/ToolAccessBlocked";
import { useToolTracking } from "@/hooks/useDebounce";
import { base64ToBytes, encodeUtf8Base64 } from "@/lib/base64-utf8";
import { copiarTexto } from "@/lib/tools/copiar";
import { descargarTexto } from "@/lib/tools/descargar";
import { Accion, Estado, LadoCabecera, MesaDos, Selector } from "@/components/tools/mesa/MesaDos";
import { dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import "@/components/tools/chile/chile.css";

/** Con lo que abre el conversor y a lo que vuelve «Volver al ejemplo»: texto con tildes, ñ y un emoji (UTF-8). */
const EJEMPLO = "Hola desde Iquique: ñandú y café ☕";

const ERROR_BASE64 = "El contenido no es Base64 de texto UTF-8 válido. Revisa lo que pegaste o cambia a Codificar.";

/**
 * Base64 → texto. Acepta también una URL de datos («data:…;base64,»), una cabecera «Basic …» y Base64 URL (- y _, sin
 * relleno), como el de un JWT. Si los bytes no son UTF-8 lo dice, en vez de mostrar «�» y caracteres sueltos.
 */
function decodificarTexto(entrada: string): { output: string; error: string } {
    const base = entrada.trim().replace(/^data:[^,]*;base64,/i, "").replace(/^(?:authorization:\s*)?basic\s+/i, "").replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
    let bytes: Uint8Array;
    try { bytes = base64ToBytes(base); } catch { return { output: "", error: ERROR_BASE64 }; }
    try { return { output: new TextDecoder("utf-8", { fatal: true }).decode(bytes), error: "" }; }
    catch { return { output: "", error: "Es Base64 válido, pero lo que trae no es texto UTF-8: puede ser una imagen u otro archivo." }; }
}

export default function ImageBase64Page() {
    const { isLoading, isAuthorized, accessType, toolName } = useToolAccess("base64");
    // La visita ya la cuenta la carcasa (una por sesión, como en las demás); aquí solo las acciones.
    const { trackImmediate } = useToolTracking("base64", { trackViewOnMount: false });
    const [tab, setTab] = useState<"text" | "image">("text");
    const [mode, setMode] = useState<"encode" | "decode">("encode");
    const [input, setInput] = useState(EJEMPLO);
    const [image, setImage] = useState<string | null>(null);
    const [imageName, setImageName] = useState("");
    const [feedback, setFeedback] = useState("");
    const result = useMemo(() => {
        if (tab === "image") return { output: image ?? "", error: "" };
        if (!input) return { output: "", error: "" };
        if (mode === "decode") return decodificarTexto(input);
        try { return { output: encodeUtf8Base64(input), error: "" }; }
        catch { return { output: "", error: ERROR_BASE64 }; }
    }, [input, mode, tab, image]);
    // Con hasta 1 M de caracteres, contar bytes en cada render (también al copiar) se nota: solo cuando cambia la entrada.
    const bytesEntrada = useMemo(() => new TextEncoder().encode(input).byteLength, [input]);
    if (isLoading) return <div role="status" className="p-8 text-sm text-slate-400">Cargando conversor…</div>;
    if (!isAuthorized) return <ToolAccessBlocked accessType={accessType} toolName={toolName || "Conversor Base64"} />;

    async function copy() {
        if (await copiarTexto(result.output)) { setFeedback("Copiado al portapapeles."); trackImmediate("copy"); }
        else setFeedback("No se pudo copiar. Selecciona el resultado y cópialo a mano.");
    }
    function download() {
        descargarTexto(result.output, tab === "image" ? "imagen-base64.txt" : mode === "encode" ? "texto-base64.txt" : "texto-decodificado.txt");
        trackImmediate("download");
    }
    function volverAlEjemplo() { setTab("text"); setMode("encode"); setInput(EJEMPLO); setImage(null); setImageName(""); setFeedback(""); }

    const entrada = (
        <>
            <LadoCabecera titulo={tab === "image" ? "Tu imagen" : mode === "encode" ? "Tu texto" : "Tu Base64"}>
                {tab === "text" ? <Accion icono={<X />} onClick={() => { setInput(""); setFeedback(""); }}>Borrar</Accion> : null}
                <Accion onClick={volverAlEjemplo}>Volver al ejemplo</Accion>
            </LadoCabecera>
            <div className="md-pareja">
                <Selector etiqueta="Tipo de conversión" valor={tab} alCambiar={(v) => { setTab(v); setFeedback(""); }} opciones={[{ valor: "text", texto: "Texto" }, { valor: "image", texto: "Imagen a Base64" }]} />
                {tab === "text" ? <Selector etiqueta="Operación" valor={mode} alCambiar={(v) => { setMode(v); setFeedback(""); }} opciones={[{ valor: "encode", texto: "Codificar" }, { valor: "decode", texto: "Decodificar" }]} /> : null}
            </div>
            {tab === "text" ? (
                <textarea aria-label="Entrada" value={input} maxLength={1_000_000} onChange={(event) => { setInput(event.target.value); setFeedback(""); }} placeholder={mode === "encode" ? "Escribe o pega tu texto. También admite ñ, tildes y emojis…" : "Pega aquí el texto Base64…"} className="md-texto" spellCheck={false} />
            ) : (
                <ImageDropzone entrega="dataUrl" ejemplo="logo" currentImage={image} onImageLoad={(file, data) => { setImage(data); setImageName(file.name); setFeedback(""); trackImmediate("convert", { mode: "image" }); }} onClear={() => { setImage(null); setImageName(""); setFeedback(""); }} maxSize={20 * 1024 * 1024} accentColor="#5eead4" />
            )}
            <p className="cl-nota">Base64 es una codificación, no un cifrado: cualquiera puede recuperar el contenido. Las imágenes codificadas ocupan más que el archivo original; úsalo cuando necesites un recurso incrustado.</p>
        </>
    );

    const resultado = (
        <>
            <LadoCabecera titulo={tab === "image" ? "URL de datos" : mode === "encode" ? "Resultado Base64" : "Texto decodificado"}>
                {tab === "text" ? <Accion icono={<ArrowLeftRight />} disabled={!result.output} onClick={() => { setInput(result.output); setMode(mode === "encode" ? "decode" : "encode"); setFeedback(""); }}>Invertir</Accion> : null}
                <Accion icono={feedback.startsWith("Copiado") ? <Check /> : <Copy />} disabled={!result.output} onClick={copy}>Copiar resultado</Accion>
                <Accion icono={<Download />} principal disabled={!result.output} onClick={download}>Descargar .txt</Accion>
            </LadoCabecera>
            {result.error
                ? <p role="alert" className="cl-estado cl-mal"><AlertCircle size={16} aria-hidden="true" /> {result.error}</p>
                : <textarea aria-label="Resultado" readOnly value={result.output} placeholder="Tu resultado aparecerá aquí." className="md-texto" spellCheck={false} />}
            {result.output ? <p className="sr-solo" aria-live="polite">{`Resultado: ${result.output.length.toLocaleString("es-CL")} caracteres.`}</p> : null}
            <p role="status" className="cl-estado">{feedback}</p>
            {tab === "image" && imageName ? <p className="cl-nota">Resultado de {imageName}. Incluye el prefijo data:image para usarlo en HTML o CSS.</p> : null}
            <Estado partes={[
                dondeSeProcesa("base64"),
                tab === "text" ? `${bytesEntrada.toLocaleString("es-CL")} bytes UTF-8 de entrada` : null,
                result.output ? `${result.output.length.toLocaleString("es-CL")} caracteres de salida` : null,
                tab === "text" ? "hasta 1 millón de caracteres" : null,
            ]} />
        </>
    );

    return (
        <div className="tool-page"><main className="tool-main">
            <ToolPageHeader slug="base64" conDonde={false} />
            <MesaDos etiqueta="Conversor Base64" entrada={entrada} resultado={resultado} />
        </main></div>
    );
}
