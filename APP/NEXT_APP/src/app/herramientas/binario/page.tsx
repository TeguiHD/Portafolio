"use client";

import { ToolPageHeader } from "@/components/tools/ToolPageHeader";

import { useState, useCallback, useMemo, useRef } from "react";
import { useToolTracking } from "@/hooks/useDebounce";
import { useToolAccess } from "@/hooks/useToolAccess";
import { ToolAccessBlocked } from "@/components/tools/ToolAccessBlocked";
import { useCopiar } from "@/lib/tools/copiar";
import { Accion, Estado, LadoCabecera, MesaDos, Selector } from "@/components/tools/mesa/MesaDos";
import { dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import "@/components/tools/chile/chile.css";

/** Con lo que abre el traductor y a lo que vuelve «Volver al ejemplo». */
const EJEMPLO = "Hola";

type ModeType = "text-to-binary" | "binary-to-text";

// Security: Input limits to prevent DoS
const MAX_TEXT_LENGTH = 10000;
// Cabe el binario de cualquier texto permitido (hasta 3 bytes por carácter, 9 caracteres por byte): «Intercambiar» no lo corta.
const MAX_BINARY_LENGTH = 270_000;

// Security: Validate binary string (only 0, 1, and spaces)
const isValidBinary = (input: string): boolean => {
    return /^[01\s]*$/.test(input);
};

// El texto se limita en largo; no se escapa como HTML (React ya escapa al mostrar, y escapar dentro del campo
// convertía «&» en «&amp;» y lo volvía a escapar con cada tecla).
const sanitizeText = (input: string): string => input.slice(0, MAX_TEXT_LENGTH);

const sanitizeBinary = (input: string): string => {
    // Only allow 0, 1, and whitespace
    return input.replace(/[^01\s]/g, "").slice(0, MAX_BINARY_LENGTH);
};

/** Bytes de la entrada: separados por espacios (de 1 a 8 bits cada uno) o una tira seguida, de a 8. */
const gruposBinarios = (binary: string): { bytes: number[]; largos: number; sobran: number } => {
    const limpio = binary.trim();
    if (!limpio) return { bytes: [], largos: 0, sobran: 0 };
    if (!/\s/.test(limpio)) {
        const sobran = limpio.length % 8;
        const enteros = limpio.slice(0, limpio.length - sobran);
        return { bytes: (enteros.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)), largos: 0, sobran };
    }
    const grupos = limpio.split(/\s+/).filter(Boolean);
    return { bytes: grupos.filter((g) => g.length <= 8).map((b) => parseInt(b, 2)), largos: grupos.filter((g) => g.length > 8).length, sobran: 0 };
};

/** Qué se dejó fuera o no se pudo leer, para no entregar un texto incompleto en silencio. */
const avisoBinario = (binary: string, texto: string): string | null => {
    const { largos, sobran } = gruposBinarios(binary);
    const partes: string[] = [];
    if (sobran) partes.push(`Sobran ${sobran} ${sobran === 1 ? "bit" : "bits"} al final: una tira seguida se lee de a 8.`);
    if (largos) partes.push(`${largos === 1 ? "Un grupo tiene" : `${largos} grupos tienen`} más de 8 bits y se ${largos === 1 ? "omitió" : "omitieron"}.`);
    if (texto.includes("\uFFFD")) partes.push("Algunos bytes no forman UTF-8 válido y salen como «�».");
    return partes.length ? partes.join(" ") : null;
};

// Texto → binario en UTF-8 real: «ñ» son dos bytes (11000011 10110001) y un emoji, cuatro. Antes se usaba el código
// UTF-16 de cada unidad, que daba «11110001» para la ñ y partía los emojis aunque la página dijera UTF-8.
const textToBinary = (text: string): string =>
    Array.from(new TextEncoder().encode(text), (b) => b.toString(2).padStart(8, "0")).join(" ");

// Binario → texto. Acepta bytes separados por espacios o una tira continua (se corta de a 8 bits).
// Bytes que no forman UTF-8 válido salen como «�» en vez de romper la conversión (y se avisa).
const binaryToText = (binary: string): string =>
    new TextDecoder("utf-8", { fatal: false }).decode(new Uint8Array(gruposBinarios(binary).bytes));

export default function BinaryTranslatorPage() {
    const { isLoading, isAuthorized, accessType, toolName } = useToolAccess("binario");
    // La visita ya la cuenta la carcasa (una por sesión, como en las demás); aquí solo las acciones.
    const { trackImmediate } = useToolTracking("binario", { trackViewOnMount: false, debounceMs: 2000 });

    const [mode, setMode] = useState<ModeType>("text-to-binary");
    const [inputText, setInputText] = useState(EJEMPLO);
    const [recortado, setRecortado] = useState(false);
    const { copiado, fallo, copiar } = useCopiar(2000);
    const lastTrackRef = useRef<number>(0);

    // Convert based on mode
    const output = useMemo(() => {
        if (!inputText.trim()) return "";

        if (mode === "text-to-binary") {
            return textToBinary(inputText);
        } else {
            if (!isValidBinary(inputText)) {
                return "Entrada inválida: solo se permiten 0, 1 y espacios";
            }
            return binaryToText(inputText);
        }
    }, [inputText, mode]);

    const aviso = useMemo(
        () => (mode === "binary-to-text" && output && !output.startsWith("Entrada inválida") ? avisoBinario(inputText, output) : null),
        [mode, inputText, output],
    );

    // Handle input change with sanitization
    const handleInputChange = useCallback((value: string) => {
        const limpio = mode === "text-to-binary" ? sanitizeText(value) : sanitizeBinary(value);
        // Pegar algo más largo que el límite lo corta: se avisa en vez de perder el final sin decir nada.
        setRecortado(value.length > (mode === "text-to-binary" ? MAX_TEXT_LENGTH : MAX_BINARY_LENGTH));
        setInputText(limpio);
    }, [mode]);

    // Copy to clipboard with throttled tracking
    const copyToClipboard = useCallback(async () => {
        if (!output || output.startsWith("Entrada inválida")) return;
        if (!(await copiar(output, "salida"))) return;
        const now = Date.now();
        if (now - lastTrackRef.current > 2000) {
            lastTrackRef.current = now;
            trackImmediate("use", { action: "copy", mode, inputLength: inputText.length });
        }
    }, [output, mode, inputText.length, copiar, trackImmediate]);

    // Swap mode and content
    const swapMode = useCallback(() => {
        if (output && !output.startsWith("Entrada inválida")) {
            setInputText(output);
        } else {
            setInputText("");
        }
        setMode(mode === "text-to-binary" ? "binary-to-text" : "text-to-binary");
    }, [mode, output]);

    // Clear all
    const clearAll = useCallback(() => {
        setInputText("");
        setRecortado(false);
    }, []);

    if (isLoading) {
        return (
            <div className="min-h-screen bg-[#0F1724] flex items-center justify-center">
                <div className="w-8 h-8 border-2 border-accent-1 border-t-transparent rounded-full animate-spin" />
            </div>
        );
    }

    if (!isAuthorized) {
        return <ToolAccessBlocked accessType={accessType} toolName={toolName || "Traductor binario"} />;
    }

    const inputLimit = mode === "text-to-binary" ? MAX_TEXT_LENGTH : MAX_BINARY_LENGTH;

    const valido = output && !output.startsWith("Entrada inválida");
    const cambiar = (m: ModeType) => { setMode(m); setInputText(""); setRecortado(false); };

    const entrada = (
        <>
            <LadoCabecera titulo={mode === "text-to-binary" ? "Tu texto" : "Tu binario"}>
                <Accion onClick={clearAll}>Borrar</Accion>
                <Accion onClick={() => { setMode("text-to-binary"); setInputText(EJEMPLO); setRecortado(false); }}>Volver al ejemplo</Accion>
            </LadoCabecera>
            <Selector etiqueta="Dirección" valor={mode} alCambiar={cambiar} opciones={[{ valor: "text-to-binary", texto: "Texto → Binario" }, { valor: "binary-to-text", texto: "Binario → Texto" }]} />
            <div className="md-campo">
                <label htmlFor="binario-entrada" className="md-etiqueta">{mode === "text-to-binary" ? "Texto de entrada" : "Binario de entrada"}</label>
                <textarea id="binario-entrada" value={inputText} onChange={(e) => handleInputChange(e.target.value)}
                    placeholder={mode === "text-to-binary" ? "Escribe tu texto aquí…" : "Ingresa código binario (ej: 01001000 01101111 01101100 01100001)"}
                    rows={8} className="md-texto" style={{ minHeight: "9lh" }} spellCheck={false} />
            </div>
            {recortado && <p role="alert" className="cl-estado cl-mal">Lo pegado pasaba el máximo de {inputLimit.toLocaleString("es-CL")} caracteres: se cortó el final.</p>}
            <p className="cl-nota">{mode === "text-to-binary"
                ? "Cada carácter se convierte a sus bytes en UTF-8, de 8 bits cada uno: «A» es un byte; «ñ», dos; un emoji, cuatro."
                : "Lee bytes separados por espacios (de hasta 8 bits) o una tira seguida, de a 8 bits, y los decodifica como UTF-8."}</p>
        </>
    );

    const resultado = (
        <>
            <LadoCabecera titulo="Resultado">
                <Accion onClick={swapMode} disabled={!valido}>Intercambiar</Accion>
                <Accion principal onClick={() => { void copyToClipboard(); }} disabled={!valido} aria-label="Copiar resultado">{copiado === "salida" ? "Copiado" : "Copiar resultado"}</Accion>
            </LadoCabecera>
            <p id="binario-salida-titulo" className="md-etiqueta">{mode === "text-to-binary" ? "Resultado en binario" : "Resultado en texto"}</p>
            <div role="region" aria-labelledby="binario-salida-titulo" className={`md-codigo${output.startsWith("Entrada inválida") ? " md-mal" : ""}`} style={{ minHeight: "6lh" }}>
                {output || <span className="cl-nota">{mode === "text-to-binary" ? "El resultado binario aparecerá aquí." : "El texto decodificado aparecerá aquí."}</span>}
            </div>
            {valido ? <p className="sr-solo" aria-live="polite">{mode === "text-to-binary" ? `${((output.length + 1) / 9).toLocaleString("es-CL")} bytes en binario.` : `${Array.from(output).length.toLocaleString("es-CL")} caracteres de texto.`}</p> : null}
            {aviso && <p role="status" className="cl-estado cl-mal">{aviso}</p>}
            <p role="status" className="cl-estado">{copiado === "salida" ? "Copiado." : fallo === "salida" ? "No se pudo copiar. Selecciona el resultado y cópialo a mano." : ""}</p>
            <Estado partes={[
                dondeSeProcesa("binario"),
                valido ? (mode === "text-to-binary" ? `${((output.length + 1) / 9).toLocaleString("es-CL")} bytes` : `${Array.from(output).length.toLocaleString("es-CL")} caracteres`) : null,
                `${inputText.length.toLocaleString("es-CL")} de ${inputLimit.toLocaleString("es-CL")} caracteres de entrada`,
            ]} />
        </>
    );

    return (
        <div className="tool-page">
            <main className="tool-main pt-24 pb-12 sm:pt-28 sm:pb-16">
                <ToolPageHeader slug="binario" conDonde={false} />
                <MesaDos etiqueta="Traductor binario" entrada={entrada} resultado={resultado} />
            </main>
        </div>
    );
}
