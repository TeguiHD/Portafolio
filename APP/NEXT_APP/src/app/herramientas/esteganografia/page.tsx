"use client";

import { useState, useCallback, useDeferredValue, useMemo } from "react";
import { AlertCircle, Check, Copy, Eye, EyeOff, X } from "lucide-react";
import { ToolPageHeader, dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import { useToolAccess } from "@/hooks/useToolAccess";
import { ToolAccessBlocked } from "@/components/tools/ToolAccessBlocked";
import { useCopiarHerramienta } from "@/components/tools/chile/comunes";
import { analizarInvisibles, codigoU, nombreInvisible, NOMBRE_TIPO, TIPOS_INVISIBLES, type Hallazgo } from "@/lib/tools/invisibles";
import { Accion, Campo, Estado, LadoCabecera, MesaDos, Selector } from "@/components/tools/mesa/MesaDos";
import "@/components/tools/chile/chile.css";

type Modo = "encode" | "decode" | "detect";
const MODOS: { valor: Modo; texto: string }[] = [
    { valor: "encode", texto: "Codificar" },
    { valor: "decode", texto: "Decodificar" },
    { valor: "detect", texto: "Detectar" },
];
// Grupos que se listan; con mensajes largos puede haber miles.
const MAX_HALLAZGOS_VISIBLES = 100;
const EJEMPLO_INVISIBLES = "Nos vemos mañana \u{1F469}\u200D\u{1F4BB}\u200B\u200C\u200B en la oficina\u{E0073}\u{E0065}\u{E0063}\u{E0072}\u{E0065}\u{E0074}\u{E006F}";

/** «U+200B espacio de ancho cero (ZWSP) ×3, U+200C … ×2»: los códigos de un grupo, agrupados. */
function resumenCodigos(h: Hallazgo): string {
    const cuenta = new Map<number, number>();
    for (const cp of h.codigos) cuenta.set(cp, (cuenta.get(cp) ?? 0) + 1);
    return Array.from(cuenta, ([cp, n]) => `${codigoU(cp)} ${nombreInvisible(cp)}${n > 1 ? ` ×${n}` : ""}`).join(", ");
}

/**
 * EMOJI STEGANOGRAPHY
 * ===================
 * Hides text inside emoji sequences using zero-width characters (ZWC).
 * Formato actual (v2): una marca U+2060 y luego cada byte UTF-8 del mensaje en 8 caracteres invisibles, sin separadores:
 *   - Zero-Width Space        (U+200B) → bit 0
 *   - Zero-Width Non-Joiner   (U+200C) → bit 1
 * El formato anterior separaba los caracteres con U+200D (Zero-Width Joiner); se sigue leyendo.
 *
 * SECURITY (OWASP/MITRE):
 * - Input length limits prevent DoS
 * - No eval() or dynamic code execution
 * - Output is pure text, not executable
 * - Decode sanitizes by only extracting known ZWC characters
 * - XSS-safe: decoded text is rendered as textContent, not innerHTML
 */

const ZWS = "\u200B";  // Zero-Width Space → 0
const ZWNJ = "\u200C"; // Zero-Width Non-Joiner → 1
const ZWJ = "\u200D";  // Zero-Width Joiner → separator

const MAX_SECRET_LEN = 2000;
const MAX_CARRIER_LEN = 10000;
const MAX_DECODE_LEN = 100000;

/** Decode zero-width characters back to text */
function decodeFromZWC(encoded: string): string {
    // SECURITY: Extract only known ZWC characters, ignore everything else
    const zwcOnly = encoded.split("").filter(c => c === ZWS || c === ZWNJ || c === ZWJ).join("");

    if (!zwcOnly) return "";

    const chars = zwcOnly.split(ZWJ);
    return chars
        .map(charBits => {
            const binary = charBits
                .split("")
                .map(c => (c === ZWS ? "0" : "1"))
                .join("");
            if (binary.length === 0) return "";
            const code = parseInt(binary, 2);
            // SECURITY: Validate code point range
            if (code < 0 || code > 0x10FFFF) return "?";
            return String.fromCodePoint(code);
        })
        .join("");
}

/**
 * Formato v2: marca U+2060 y luego 8 invisibles por byte UTF-8 (ZWS = 0, ZWNJ = 1), sin separadores.
 * El formato anterior usaba ZWJ como separador, y los ZWJ propios de emojis compuestos (👩‍💻, banderas) lo corrompían.
 * Además es ~2,7 veces más corto (antes 16 bits + separador por carácter).
 */
const MARCA_V2 = "\u2060";
function encodeV2(text: string): string {
    return MARCA_V2 + Array.from(new TextEncoder().encode(text), (b) => b.toString(2).padStart(8, "0").replace(/0/g, ZWS).replace(/1/g, ZWNJ)).join("");
}
function decodeV2(encoded: string): string {
    const bits = encoded.slice(encoded.indexOf(MARCA_V2) + 1).split("").filter((c) => c === ZWS || c === ZWNJ).map((c) => (c === ZWS ? "0" : "1")).join("");
    const bytes = (bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2));
    return new TextDecoder("utf-8", { fatal: false }).decode(new Uint8Array(bytes));
}

/** Corta el portador por grafemas: nunca se mete un invisible dentro de un emoji compuesto (🛡️, 👩‍💻, banderas). */
function grafemas(texto: string): string[] {
    if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
        return Array.from(new Intl.Segmenter("es", { granularity: "grapheme" }).segment(texto), (x) => x.segment);
    }
    return Array.from(texto);
}

/** Hide ZWC-encoded text inside carrier emojis */
function hideInEmojis(secret: string, carrier: string): string {
    const encoded = encodeV2(secret);
    const segments = grafemas(carrier);

    if (segments.length < 2) return carrier + encoded;

    const gapCount = segments.length - 1;
    const baseChunkSize = Math.floor(encoded.length / gapCount);
    const remainder = encoded.length % gapCount;
    let cursor = 0;
    let output = segments[0];

    for (let gapIndex = 0; gapIndex < gapCount; gapIndex++) {
        const chunkSize = baseChunkSize + (gapIndex < remainder ? 1 : 0);
        output += encoded.slice(cursor, cursor + chunkSize);
        cursor += chunkSize;
        output += segments[gapIndex + 1];
    }

    return output;
}

/** Extract hidden ZWC text from emoji string */
function extractFromEmojis(text: string): string {
    // Los mensajes nuevos llevan la marca v2; los hechos antes se siguen leyendo con el formato anterior.
    const mensaje = text.includes(MARCA_V2) ? decodeV2(text) : decodeFromZWC(text);
    // Un ZWSP suelto (de una página web, de un emoji) se leía como «mensaje» invisible: si no hay nada legible, no hay mensaje.
    return /[^\p{C}\p{Z}\uFFFD]/u.test(mensaje) ? mensaje : "";
}

/** Con lo que abre la herramienta y a lo que vuelve «Volver al ejemplo»: el mensaje ya oculto en el portador. */
const EJEMPLO_ESTEGO = { secreto: "Nos vemos a las 8", portador: "🔒🛡️🔑✨" };
const PORTADORES = ["🔒🛡️🔑✨", "👋😊🎉", "🌍🏔️🌊🌅", "💻🔥🚀", "❤️💛💚💙"];

export default function SteganographyPage() {
    const { isLoading, isAuthorized, accessType, toolName } = useToolAccess("esteganografia");
    const [mode, setMode] = useState<Modo>("encode");

    // Encode state
    const [secret, setSecret] = useState(EJEMPLO_ESTEGO.secreto);
    const [carrier, setCarrier] = useState(EJEMPLO_ESTEGO.portador);
    const [encodedResult, setEncodedResult] = useState(() => hideInEmojis(EJEMPLO_ESTEGO.secreto, EJEMPLO_ESTEGO.portador));

    // Decode state
    const [decodeInput, setDecodeInput] = useState("");
    const [decodedResult, setDecodedResult] = useState("");

    // Detector de invisibles: se analiza mientras escribes, con el valor diferido para no trabar la escritura.
    const [textoRevisar, setTextoRevisar] = useState("");
    const textoDiferido = useDeferredValue(textoRevisar);
    const analisis = useMemo(() => (textoDiferido ? analizarInvisibles(textoDiferido) : null), [textoDiferido]);
    const pareceMensajeV2 = /\u2060[\u200B\u200C]/.test(textoDiferido);
    const totalEmojis = analisis ? analisis.emojis.reduce((suma, e) => suma + e.veces, 0) : 0;
    const ocultos = useMemo(() => Array.from(encodedResult).filter((c) => c === ZWS || c === ZWNJ || c === MARCA_V2).length, [encodedResult]);

    const { copiado, fallo, copiar } = useCopiarHerramienta("esteganografia");
    const [error, setError] = useState<string | null>(null);

    const handleEncode = useCallback(() => {
        setError(null);
        if (!secret.trim()) {
            setError("Introduce un mensaje secreto para ocultar.");
            return;
        }
        if (secret.length > MAX_SECRET_LEN) {
            setError(`El mensaje secreto no puede exceder ${MAX_SECRET_LEN} caracteres.`);
            return;
        }
        if (carrier.length > MAX_CARRIER_LEN) {
            setError(`El texto portador no puede exceder ${MAX_CARRIER_LEN} caracteres.`);
            return;
        }
        if (!carrier.trim()) {
            setError("Introduce emojis o texto portador.");
            return;
        }

        const result = hideInEmojis(secret, carrier);
        setEncodedResult(result);
    }, [secret, carrier]);

    const handleDecode = useCallback(() => {
        setError(null);
        // Si esta lectura falla, no debe quedar a la vista el mensaje de la anterior.
        setDecodedResult("");
        if (!decodeInput.trim()) {
            setError("Pega el texto con el mensaje oculto.");
            return;
        }
        if (decodeInput.length > MAX_DECODE_LEN) {
            setError(`El texto no puede exceder ${MAX_DECODE_LEN} caracteres.`);
            return;
        }

        const result = extractFromEmojis(decodeInput);
        if (!result) {
            setError("No se encontró ningún mensaje oculto en el texto.");
            return;
        }
        setDecodedResult(result);
    }, [decodeInput]);

    if (isLoading) return <div role="status" className="p-8 text-sm text-slate-400">Cargando herramienta…</div>;
    if (!isAuthorized) return <ToolAccessBlocked accessType={accessType} toolName={toolName || "Esteganografía con emojis"} />;

    // «Borrar» vacía solo lo del modo que está a la vista; «Volver al ejemplo» deja todo como al abrir.
    function borrar() {
        setError(null);
        if (mode === "encode") { setSecret(""); setEncodedResult(""); }
        else if (mode === "decode") { setDecodeInput(""); setDecodedResult(""); }
        else setTextoRevisar("");
    }
    function volverAlEjemplo() {
        setMode("encode"); setError(null);
        setSecret(EJEMPLO_ESTEGO.secreto); setCarrier(EJEMPLO_ESTEGO.portador);
        setEncodedResult(hideInEmojis(EJEMPLO_ESTEGO.secreto, EJEMPLO_ESTEGO.portador));
        setDecodeInput(""); setDecodedResult(""); setTextoRevisar("");
    }
    const iconoCopia = (clave: string) => (copiado === clave ? <Check /> : <Copy />);

    const entrada = (
        <>
            <LadoCabecera titulo="Tu texto">
                <Accion icono={<X />} onClick={borrar}>Borrar</Accion>
                <Accion onClick={volverAlEjemplo}>Volver al ejemplo</Accion>
            </LadoCabecera>
            <Selector etiqueta="Modo" valor={mode} alCambiar={(v) => { setMode(v); setError(null); }} opciones={MODOS} />
            {mode === "encode" ? (
                <>
                    <Campo etiqueta="Mensaje Secreto" htmlFor="stego-secreto">
                        <textarea id="stego-secreto" className="md-texto md-corto" value={secret} onChange={(e) => { setSecret(e.target.value); setEncodedResult(""); setError(null); }}
                            placeholder="Escribe el mensaje que quieres ocultar…" maxLength={MAX_SECRET_LEN} spellCheck={false} />
                    </Campo>
                    <Campo etiqueta="Texto portador" htmlFor="stego-portador">
                        <input id="stego-portador" type="text" className="cl-entrada" value={carrier} onChange={(e) => { setCarrier(e.target.value); setEncodedResult(""); setError(null); }}
                            placeholder="Emojis o una frase corta" aria-describedby="stego-portador-ayuda" maxLength={MAX_CARRIER_LEN} spellCheck={false} autoComplete="off" />
                    </Campo>
                    <div className="md-selector md-fichas" role="group" aria-label="Portadores de ejemplo">
                        {PORTADORES.map((preset) => (
                            <button key={preset} type="button" aria-pressed={carrier === preset} aria-label={`Usar ${preset} como portador`}
                                onClick={() => { setCarrier(preset); setEncodedResult(""); setError(null); }}>{preset}</button>
                        ))}
                    </div>
                    <p id="stego-portador-ayuda" className="cl-nota">El portador es lo que se ve: el mensaje se reparte entre sus emojis o letras.</p>
                    <div className="md-fila-acciones">
                        <Accion principal icono={<EyeOff />} disabled={!secret.trim()} onClick={handleEncode}>Ocultar Mensaje</Accion>
                    </div>
                </>
            ) : mode === "decode" ? (
                <>
                    <Campo etiqueta="Texto con Mensaje Oculto" htmlFor="stego-recibido">
                        <textarea id="stego-recibido" className="md-texto md-corto" value={decodeInput} onChange={(e) => { setDecodeInput(e.target.value); setDecodedResult(""); setError(null); }}
                            placeholder="Pega aquí el texto que trae un mensaje oculto…" maxLength={MAX_DECODE_LEN} spellCheck={false} />
                    </Campo>
                    <div className="md-fila-acciones">
                        <Accion principal icono={<Eye />} disabled={!decodeInput.trim()} onClick={handleDecode}>Revelar Mensaje</Accion>
                    </div>
                </>
            ) : (
                <>
                    <Campo etiqueta="Texto a revisar" htmlFor="stego-revisar">
                        <textarea id="stego-revisar" className="md-texto md-corto" value={textoRevisar} onChange={(e) => setTextoRevisar(e.target.value)}
                            placeholder="Pega un mensaje, un correo, código o una instrucción para una IA…" aria-describedby="stego-revisar-ayuda" maxLength={MAX_DECODE_LEN} spellCheck={false} />
                    </Campo>
                    <p id="stego-revisar-ayuda" className="cl-nota">
                        Busca espacios de ancho cero, controles de dirección (bidi), selectores de variación sueltos y etiquetas Unicode. Se revisa mientras escribes.
                    </p>
                    <div className="md-fila-acciones">
                        <Accion onClick={() => setTextoRevisar(EJEMPLO_INVISIBLES)}>Probar con un ejemplo</Accion>
                    </div>
                </>
            )}
            <p className="cl-nota">Esto oculta el texto, pero no lo cifra: si el contenido es sensible, cífralo antes.</p>
        </>
    );

    const informe = !analisis ? <p className="cl-nota">Pega un texto para revisarlo.</p> : (
        <>
            {analisis.total > 0 ? (
                <ul className="cl-lista" aria-label="Invisibles por tipo">
                    {TIPOS_INVISIBLES.filter((t) => analisis.porTipo[t] > 0).map((t) => (
                        <li key={t}><span>{NOMBRE_TIPO[t]}</span><span>{analisis.porTipo[t].toLocaleString("es-CL")}</span></li>
                    ))}
                </ul>
            ) : null}
            {analisis.emojis.length > 0 ? (
                <p className="cl-nota">
                    {totalEmojis === 1 ? "Se conserva 1 emoji compuesto que lleva" : `Se conservan ${totalEmojis.toLocaleString("es-CL")} emojis compuestos que llevan`} invisibles propios:{" "}
                    <samp>{analisis.emojis.slice(0, 12).map((e) => `${e.emoji}${e.veces > 1 ? ` ×${e.veces}` : ""}`).join(" ")}{analisis.emojis.length > 12 ? " …" : ""}</samp>. Son parte del emoji, no un mensaje oculto.
                </p>
            ) : null}
            {analisis.deEscritura > 0 ? (
                <p className="cl-nota">
                    Se conservan {analisis.deEscritura.toLocaleString("es-CL")} {analisis.deEscritura === 1 ? "invisible de uso normal" : "invisibles de uso normal"} en una escritura (como el ZWNJ del persa o la variante de un ideograma).
                </p>
            ) : null}
            {pareceMensajeV2 ? (
                <div className="md-fila-acciones">
                    <p className="cl-nota">Parece un mensaje hecho con esta herramienta.</p>
                    <Accion icono={<Eye />} onClick={() => { setDecodeInput(textoRevisar); setDecodedResult(""); setError(null); setMode("decode"); }}>Abrirlo en Decodificar</Accion>
                </div>
            ) : null}
            {analisis.hallazgos.length > 0 ? (
                <div className="md-seccion">
                    <h3>Dónde están</h3>
                    <ol className="md-hallazgos">
                        {analisis.hallazgos.slice(0, MAX_HALLAZGOS_VISIBLES).map((h) => (
                            <li key={h.posicion}>
                                <p>Línea {h.linea}, columna {h.columna}: {NOMBRE_TIPO[h.tipo].toLowerCase()}, {h.codigos.length === 1 ? "1 carácter" : `${h.codigos.length.toLocaleString("es-CL")} caracteres`}</p>
                                <pre dir="ltr">
                                    {h.antes ? <bdi>{h.antes}</bdi> : null}
                                    <mark><span aria-hidden="true">⟦{h.codigos.length}⟧</span><span className="sr-solo">aquí hay {h.codigos.length} invisibles</span></mark>
                                    {h.despues ? <bdi>{h.despues}</bdi> : null}
                                </pre>
                                <p className="md-tenue">{resumenCodigos(h)}</p>
                                {h.textoOculto ? <p><strong>Texto escondido: «{h.textoOculto}»</strong></p> : null}
                            </li>
                        ))}
                    </ol>
                    {analisis.hallazgos.length > MAX_HALLAZGOS_VISIBLES ? (
                        <p className="cl-nota">Y {(analisis.hallazgos.length - MAX_HALLAZGOS_VISIBLES).toLocaleString("es-CL")} lugares más. El texto limpio los quita todos.</p>
                    ) : null}
                </div>
            ) : null}
            {analisis.total > 0 ? (
                <Campo etiqueta="Texto limpio" htmlFor="stego-limpio">
                    <textarea id="stego-limpio" readOnly className="md-texto md-corto" value={analisis.limpio} />
                </Campo>
            ) : null}
        </>
    );

    const resumen = mode === "encode" ? (encodedResult ? `Mensaje oculto: el texto lleva ${ocultos.toLocaleString("es-CL")} caracteres invisibles.` : "")
        : mode === "decode" ? (decodedResult ? "Mensaje descubierto." : "") : "";

    const resultado = (
        <>
            <LadoCabecera titulo="Resultado">
                {mode === "encode" ? <Accion principal icono={iconoCopia("codificado")} disabled={!encodedResult} onClick={() => { void copiar(encodedResult, "codificado"); }}>Copiar resultado</Accion>
                    : mode === "decode" ? <Accion principal icono={iconoCopia("decodificado")} disabled={!decodedResult} onClick={() => { void copiar(decodedResult, "decodificado"); }}>Copiar mensaje</Accion>
                        : <Accion principal icono={iconoCopia("limpio")} disabled={!analisis || analisis.total === 0} onClick={() => { if (analisis) void copiar(analisis.limpio, "limpio"); }}>Copiar texto limpio</Accion>}
            </LadoCabecera>
            {error ? <p role="alert" className="cl-estado cl-mal"><AlertCircle size={16} aria-hidden="true" /> {error}</p> : null}
            {mode === "encode" ? (
                encodedResult ? (
                    <>
                        <Campo etiqueta="Resultado (copia y comparte)" htmlFor="stego-resultado">
                            <textarea id="stego-resultado" readOnly className="md-texto md-corto md-emoji" value={encodedResult} />
                        </Campo>
                        <p className="cl-nota">
                            Se ve igual que el portador, pero lleva {ocultos.toLocaleString("es-CL")} caracteres invisibles repartidos en {Math.max(grafemas(carrier).length - 1, 1)} puntos.
                        </p>
                    </>
                ) : error ? null : <p className="cl-nota">Escribe tu mensaje y aprieta «Ocultar Mensaje».</p>
            ) : mode === "decode" ? (
                decodedResult ? (
                    <div className="md-campo">
                        <p className="md-etiqueta" id="stego-descubierto">Mensaje Descubierto</p>
                        <pre className="md-codigo" role="region" aria-labelledby="stego-descubierto" tabIndex={0}>{decodedResult}</pre>
                    </div>
                ) : error ? null : <p className="cl-nota">Pega el texto que recibiste y aprieta «Revelar Mensaje».</p>
            ) : (
                <>
                    <p role="status" className="cl-estado">
                        {!analisis ? "" : analisis.total === 0
                            ? "No hay caracteres invisibles sospechosos."
                            : `Hay ${analisis.total.toLocaleString("es-CL")} ${analisis.total === 1 ? "carácter invisible" : "caracteres invisibles"} en ${analisis.hallazgos.length.toLocaleString("es-CL")} ${analisis.hallazgos.length === 1 ? "lugar" : "lugares"}.`}
                    </p>
                    {informe}
                </>
            )}
            <p className="sr-solo" aria-live="polite">{resumen}</p>
            <p role="status" className="cl-estado">{copiado ? "Copiado al portapapeles." : fallo ? "No se pudo copiar. Selecciona el texto y cópialo a mano." : ""}</p>
            <Estado partes={[
                dondeSeProcesa("esteganografia"),
                `modo ${(MODOS.find((m) => m.valor === mode)?.texto ?? "").toLowerCase()}`,
                mode === "encode" ? `${secret.length.toLocaleString("es-CL")} de ${MAX_SECRET_LEN.toLocaleString("es-CL")} caracteres` : null,
                mode === "encode" && encodedResult ? `${ocultos.toLocaleString("es-CL")} caracteres ocultos` : null,
                mode === "detect" && analisis ? `${analisis.total.toLocaleString("es-CL")} invisibles` : null,
            ]} />
        </>
    );

    return (
        <div className="tool-page">
            <main className="tool-main">
                <ToolPageHeader slug="esteganografia" conDonde={false} />
                <MesaDos etiqueta="Esteganografía con emojis" entrada={entrada} resultado={resultado} />
                <div className="md-debajo">
                    <h2>Cómo se oculta el texto</h2>
                    <ol>
                        <li>Cada byte del mensaje (en UTF-8) se escribe como 8 bits.</li>
                        <li>Los bits van en caracteres invisibles de ancho cero (U+200B es 0, U+200C es 1), tras una marca U+2060.</li>
                        <li>Se reparten entre los emojis del portador sin partir los compuestos (<kbd>👩‍💻</kbd>, banderas).</li>
                    </ol>
                </div>
            </main>
        </div>
    );
}
