"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { AlertCircle, Check, Copy, X } from "lucide-react";
import { ToolPageHeader, dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import { useToolAccess } from "@/hooks/useToolAccess";
import { useToast } from "@/components/ui/Toast";
import { ToolAccessBlocked } from "@/components/tools/ToolAccessBlocked";
import { cancelRegex, runRegex, warmRegexWorker, type RegexRunResult } from "@/lib/regex-client";
import { runRegexCore } from "@/lib/regex-run";
import { PatternExplainer } from "@/components/tools/regex/PatternExplainer";
import { MatchInfoPanel } from "@/components/tools/regex/MatchInfoPanel";
import { ReemplazoResultado, SubstitutionPanel } from "@/components/tools/regex/SubstitutionPanel";
import { useCopiar } from "@/lib/tools/copiar";
import { Accion, Campo, Estado, LadoCabecera, MesaDos } from "@/components/tools/mesa/MesaDos";
import "@/components/tools/chile/chile.css";

// Common patterns library
const COMMON_PATTERNS = [
    { name: "Email", regex: "[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}", desc: "Valida direcciones de correo" },
    { name: "URL", regex: "https?:\\/\\/[\\w\\-._~:/?#[\\]@!$&'()*+,;=]+", desc: "URLs HTTP/HTTPS" },
    { name: "Teléfono (CL)", regex: "\\+?56\\s?9\\s?\\d{4}\\s?\\d{4}", desc: "Móviles chilenos" },
    { name: "IPv4", regex: "\\b(?:(?:25[0-5]|2[0-4]\\d|[01]?\\d\\d?)\\.){3}(?:25[0-5]|2[0-4]\\d|[01]?\\d\\d?)\\b", desc: "Direcciones IP v4" },
    { name: "Fecha DD/MM/YYYY", regex: "(0[1-9]|[12]\\d|3[01])\\/(0[1-9]|1[0-2])\\/\\d{4}", desc: "Formato día/mes/año" },
    { name: "Hora HH:MM", regex: "([01]\\d|2[0-3]):[0-5]\\d", desc: "Formato 24 horas" },
    { name: "Hexadecimal", regex: "#?[0-9a-fA-F]{6}|#?[0-9a-fA-F]{3}", desc: "Colores hex" },
    { name: "Números", regex: "-?\\d+(\\.\\d+)?", desc: "Enteros y decimales" },
];

// Regex flags with descriptions
const FLAGS = [
    { char: "g", name: "global", desc: "Encuentra todas las coincidencias, no solo la primera" },
    { char: "i", name: "insensitive", desc: "Ignora mayúsculas/minúsculas" },
    { char: "m", name: "multiline", desc: "^ y $ coinciden con inicio/fin de cada línea" },
    { char: "s", name: "dotAll", desc: "El punto (.) también coincide con saltos de línea" },
    { char: "u", name: "unicode", desc: "Habilita soporte completo de Unicode" },
];

// Cheatsheet data
const CHEATSHEET = [
    { cat: "Básicos", items: [[".", "Cualquier carácter"], ["\\d", "Dígito (0-9)"], ["\\w", "Alfanumérico"], ["\\s", "Espacio en blanco"], ["\\n", "Salto de línea"]] },
    { cat: "Cuantificadores", items: [["*", "0 o más"], ["+", "1 o más"], ["?", "0 o 1"], ["{n}", "Exactamente n"], ["{n,m}", "Entre n y m"]] },
    { cat: "Anclas", items: [["^", "Inicio de línea"], ["$", "Fin de línea"], ["\\b", "Límite de palabra"]] },
    { cat: "Grupos", items: [["(abc)", "Grupo captura"], ["(?:abc)", "Grupo sin captura"], ["a|b", "Alternativa"]] },
    { cat: "Clases", items: [["[abc]", "a, b o c"], ["[^abc]", "Excepto a, b, c"], ["[a-z]", "Rango a-z"]] },
];

/** Para copiar como literal /…/: una «/» sin escapar cerraría el literal antes de tiempo («https?://» → /https?:\/\//). */
function comoLiteral(patron: string): string {
    let salida = "";
    for (let i = 0; i < patron.length; i++) {
        const c = patron[i];
        if (c === "\\") { salida += c + (patron[i + 1] ?? ""); i++; continue; }
        salida += c === "/" ? "\\/" : c;
    }
    return salida;
}

// Maximum test string length (50KB) for safety
const MAX_TEXT_LENGTH = 50000;
// La regex corre en un Web Worker; al superar este límite el worker se termina
// de verdad (un setTimeout en el hilo principal no puede interrumpir una regex).
const EXECUTION_TIMEOUT_MS = 500;

/** Con lo que abre el probador y a lo que vuelve «Volver al ejemplo»: dos correos en una línea. */
const EJEMPLO_REGEX = { patron: "[\\w.+-]+@[\\w-]+\\.[\\w.]+", texto: "usuario@ejemplo.com, test.email@dominio.cl" };
const BANDERAS_EJEMPLO = { g: true, i: false, m: true, s: false, u: false };
/**
 * El resultado del ejemplo, calculado al cargar el módulo (un patrón nuestro sobre una línea: no puede colgarse). Así la
 * página llega del servidor con sus dos coincidencias a la vista, sin esperar al worker. `execMs: 0` = «no se midió».
 */
const RESULTADO_EJEMPLO: RegexRunResult = { ...runRegexCore(EJEMPLO_REGEX.patron, "gm", EJEMPLO_REGEX.texto, null), execMs: 0 };

export default function RegexTesterPage() {
    const { isLoading, isAuthorized, accessType, toolName } = useToolAccess("regex");
    const toast = useToast();
    const [regex, setRegex] = useState(EJEMPLO_REGEX.patron);
    const [activeFlags, setActiveFlags] = useState(BANDERAS_EJEMPLO);
    const [testString, setTestString] = useState(EJEMPLO_REGEX.texto);
    // Resultado del worker: coincidencias, rangos, grupos y reemplazo de la última ejecución.
    const [run, setRun] = useState<RegexRunResult | null>(RESULTADO_EJEMPLO);
    const runIdRef = useRef(0);
    const [error, setError] = useState<string | null>(null);
    const [replaceOpen, setReplaceOpen] = useState(false);
    const [replacement, setReplacement] = useState("");
    const { copiado, fallo, copiar } = useCopiar();
    const [isExecuting, setIsExecuting] = useState(false);
    const [timeoutWarning, setTimeoutWarning] = useState(false);

    // AI generation states
    const [aiPrompt, setAiPrompt] = useState("");
    const [isGenerating, setIsGenerating] = useState(false);
    const [aiExplanation, setAiExplanation] = useState<string | null>(null);
    const [aiLatency, setAiLatency] = useState<number | null>(null);
    const [rateLimitInfo, setRateLimitInfo] = useState<{ remaining: number; resetIn: number } | null>(null);

    // Examples generation states
    const [generatedExamples, setGeneratedExamples] = useState<string[]>([]);
    const [isGeneratingExamples, setIsGeneratingExamples] = useState(false);

    // Generate regex with AI
    const generateWithAI = async () => {
        if (!aiPrompt.trim() || isGenerating) return;

        setIsGenerating(true);
        setAiExplanation(null);

        try {
            const response = await fetch("/api/tools/regex-ai", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ prompt: aiPrompt.trim() })
            });

            // Parse rate limit headers
            const remaining = parseInt(response.headers.get("X-RateLimit-Remaining") || "5");
            const resetIn = parseInt(response.headers.get("X-RateLimit-Reset") || "60");
            setRateLimitInfo({ remaining, resetIn });

            const data = await response.json();

            if (!response.ok) {
                toast.error("Error de IA", data.error || "Error al generar regex");
                if (data.suggestion) {
                    toast.info("Sugerencia", data.suggestion);
                }
                return;
            }

            // Success - update regex and flags
            setRegex(data.regex);
            if (data.flags) {
                const newFlags = { g: false, i: false, m: false, s: false, u: false };
                for (const f of data.flags) {
                    if (f in newFlags) newFlags[f as keyof typeof newFlags] = true;
                }
                setActiveFlags(newFlags);
            }
            setAiExplanation(data.explanation);
            setAiLatency(data.latencyMs);

            toast.success("Regex generada", data.explanation || "Expresión regular lista para probar");
            setGeneratedExamples([]);  // Clear previous examples on new regex

        } catch {
            toast.error("Error de conexión", "No se pudo conectar con el servicio de IA");
        } finally {
            setIsGenerating(false);
        }
    };

    // Generate examples with AI
    const generateExamples = async () => {
        if (!regex || isGeneratingExamples) return;

        setIsGeneratingExamples(true);

        try {
            const response = await fetch("/api/tools/regex-ai", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "examples", regex, flags: flagsString })
            });

            // Parse rate limit headers
            const remaining = parseInt(response.headers.get("X-RateLimit-Remaining") || "5");
            const resetIn = parseInt(response.headers.get("X-RateLimit-Reset") || "60");
            setRateLimitInfo({ remaining, resetIn });

            const data = await response.json();

            if (!response.ok) {
                toast.error("Error", data.error || "No se pudieron generar ejemplos");
                return;
            }

            setGeneratedExamples(data.examples || []);
            toast.success("Ejemplos generados", `${data.examples?.length || 0} ejemplos válidos`);

        } catch {
            toast.error("Error de conexión", "No se pudo conectar con el servicio de IA");
        } finally {
            setIsGeneratingExamples(false);
        }
    };

    // Copy examples to test area
    const copyExamplesToTestArea = () => {
        if (generatedExamples.length === 0) return;
        setTestString(generatedExamples.join("\n"));
        toast.success("Copiado", "Ejemplos añadidos al área de prueba");
    };

    // Build flags string
    const flagsString = useMemo(() =>
        Object.entries(activeFlags).filter(([_, v]) => v).map(([k]) => k).join(""),
        [activeFlags]
    );

    // Arranca el worker por adelantado: la primera ejecución no paga el arranque.
    useEffect(() => {
        warmRegexWorker();
    }, []);

    // Ejecución en Web Worker con timeout real (ver regex-client.ts).
    const executeRegex = useCallback(async () => {
        const runId = ++runIdRef.current;
        // Las salidas tempranas también cortan la ejecución pendiente; si no, «Ejecutando…» quedaba pegado.
        if (!regex) {
            cancelRegex();
            setIsExecuting(false);
            setRun(null);
            setError(null);
            setTimeoutWarning(false);
            return;
        }

        if (testString.length > MAX_TEXT_LENGTH) {
            cancelRegex();
            setIsExecuting(false);
            setRun(null);
            setTimeoutWarning(false);
            setError(`Texto demasiado largo. Máximo: ${MAX_TEXT_LENGTH.toLocaleString("es-CL")} caracteres`);
            return;
        }

        setIsExecuting(true);
        setTimeoutWarning(false);

        const outcome = await runRegex(regex, flagsString, testString, replaceOpen ? replacement : null, EXECUTION_TIMEOUT_MS);
        if (runId !== runIdRef.current) return; // ya hay una ejecución más nueva
        if (!outcome.ok && outcome.cancelled) return;

        setIsExecuting(false);
        if (!outcome.ok) {
            setTimeoutWarning(Boolean(outcome.timedOut));
            setError(outcome.error);
            setRun(null);
            return;
        }
        setRun(outcome.result);
        setError(null);
    }, [regex, flagsString, testString, replaceOpen, replacement]);

    // Debounced execution
    useEffect(() => {
        const debounce = setTimeout(executeRegex, 150);
        return () => clearTimeout(debounce);
    }, [executeRegex]);

    // Toggle flag
    const toggleFlag = (flag: string) => {
        setActiveFlags(prev => ({ ...prev, [flag]: !prev[flag as keyof typeof prev] }));
    };

    // Resaltado a partir de los rangos que calculó el worker: aquí no se
    // ejecuta ninguna regex, así que un patrón catastrófico no puede colgar el render.
    const highlightMatches = () => {
        if (!regex || error || !testString || !run || run.ranges.length === 0) return testString;
        const parts: React.ReactNode[] = [];
        let cursor = 0;
        run.ranges.forEach(([start, end], i) => {
            if (end <= start || start < cursor) return; // vacías o solapadas
            if (start > cursor) parts.push(testString.slice(cursor, start));
            parts.push(<mark key={i}>{testString.slice(start, end)}</mark>);
            cursor = end;
        });
        if (cursor < testString.length) parts.push(testString.slice(cursor));
        return parts;
    };

    if (isLoading) return <div role="status" className="p-8 text-sm text-slate-400">Cargando probador…</div>;
    if (!isAuthorized) return <ToolAccessBlocked accessType={accessType} toolName={toolName || "Probador de regex"} />;

    function borrar() { setRegex(""); setTestString(""); setReplacement(""); }
    // Deja todo como al abrir, en el mismo clic: el resultado del ejemplo ya está calculado, y una ejecución que venga en
    // camino (la del patrón anterior) se descarta para que no reponga su error.
    function volverAlEjemplo() {
        runIdRef.current++; cancelRegex();
        setRegex(EJEMPLO_REGEX.patron); setTestString(EJEMPLO_REGEX.texto); setActiveFlags(BANDERAS_EJEMPLO);
        setReplacement(""); setReplaceOpen(false);
        setRun(RESULTADO_EJEMPLO); setError(null); setTimeoutWarning(false); setIsExecuting(false);
        setAiPrompt(""); setAiExplanation(null); setAiLatency(null); setGeneratedExamples([]);
    }

    const resultado = !error && run ? run : null;
    const cuenta = resultado ? `${resultado.matches.length.toLocaleString("es-CL")}${resultado.truncated ? "+" : ""} coincidencia${resultado.matches.length !== 1 ? "s" : ""}` : "";
    const grupos = resultado && resultado.groupNames.length > 0 ? ` con ${resultado.groupNames.length} grupo${resultado.groupNames.length !== 1 ? "s" : ""} de captura` : "";
    // El tiempo va en la línea de estado, no en el resumen que se anuncia: cambia en cada ejecución y el lector lo repetiría.
    const tiempo = resultado && resultado.execMs > 0 ? `${resultado.execMs.toLocaleString("es-CL", { maximumFractionDigits: 2 })} ms` : null;

    const entrada = (
        <>
            <LadoCabecera titulo="Tu expresión">
                <Accion icono={<X />} onClick={borrar}>Borrar</Accion>
                <Accion onClick={volverAlEjemplo}>Volver al ejemplo</Accion>
            </LadoCabecera>
            <Campo etiqueta="Expresión regular" htmlFor="regex-patron">
                <div className="md-regex">
                    <span aria-hidden="true">/</span>
                    <input id="regex-patron" type="text" className="cl-entrada cl-chica md-mono" spellCheck={false} autoComplete="off" autoCapitalize="none"
                        aria-invalid={Boolean(error) && !timeoutWarning} aria-describedby={error ? "regex-limite regex-error" : "regex-limite"} value={regex} onChange={(e) => setRegex(e.target.value)}
                        placeholder="Escribe tu expresión regular…" />
                    <span aria-hidden="true">/{flagsString}</span>
                </div>
            </Campo>
            {/* Real: el worker se corta a los EXECUTION_TIMEOUT_MS (regex-client.ts). */}
            <p id="regex-limite" className="cl-nota">Si una expresión tarda más de medio segundo (ReDoS), se detiene sola.</p>
            <div className="md-fila-acciones">
                <Accion icono={copiado === "regex" ? <Check /> : <Copy />} disabled={!regex} onClick={() => { void copiar(`/${comoLiteral(regex)}/${flagsString}`, "regex"); }}>Copiar regex</Accion>
            </div>
            <div className="md-campo">
                <p className="md-etiqueta" id="regex-banderas">Banderas</p>
                <div className="md-selector md-fichas" role="group" aria-labelledby="regex-banderas">
                    {FLAGS.map((f) => (
                        <button type="button" key={f.char} onClick={() => toggleFlag(f.char)} title={f.desc} aria-pressed={activeFlags[f.char as keyof typeof activeFlags]}>
                            <code>{f.char}</code> {f.name}
                        </button>
                    ))}
                </div>
            </div>
            <div className="md-campo">
                <p className="md-etiqueta" id="regex-comunes">Patrones comunes</p>
                <div className="md-selector md-fichas" role="group" aria-labelledby="regex-comunes">
                    {COMMON_PATTERNS.map((p) => <button type="button" key={p.name} onClick={() => setRegex(p.regex)} title={p.desc}>{p.name}</button>)}
                </div>
            </div>
            <Campo etiqueta="Texto de prueba" htmlFor="regex-texto">
                <textarea id="regex-texto" className="md-texto md-medio" spellCheck={false} value={testString} onChange={(e) => setTestString(e.target.value)}
                    placeholder="Pega o escribe el texto donde quieres buscar…" />
            </Campo>
            <SubstitutionPanel open={replaceOpen} onOpenChange={setReplaceOpen} replacement={replacement} onReplacementChange={setReplacement} global={activeFlags.g} />
            <div className="md-seccion">
                <h3>Generar con IA</h3>
                <Campo etiqueta="Describe lo que quieres buscar" htmlFor="regex-ia">
                    <input id="regex-ia" type="text" className="cl-entrada cl-chica" value={aiPrompt} onChange={(e) => setAiPrompt(e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Enter") void generateWithAI(); }} placeholder="Ej: correos que terminen en .cl" maxLength={200}
                        disabled={isGenerating} aria-describedby="regex-ia-ayuda" autoComplete="off" />
                </Campo>
                <p id="regex-ia-ayuda" className="cl-nota">Solo esto consulta a nuestro servidor: envía la descripción o el patrón, nunca tu texto de prueba.</p>
                <div className="md-fila-acciones">
                    <Accion disabled={!aiPrompt.trim() || isGenerating} onClick={() => { void generateWithAI(); }}>{isGenerating ? "Generando…" : "Generar"}</Accion>
                    {rateLimitInfo ? <span className="cl-nota">{rateLimitInfo.remaining} de 5 restantes</span> : null}
                </div>
                {aiExplanation ? (
                    <>
                        <p role="status" className="cl-nota">{aiExplanation}{aiLatency ? ` (${aiLatency.toLocaleString("es-CL")} ms)` : ""}</p>
                        <div className="md-fila-acciones">
                            <Accion disabled={isGeneratingExamples || rateLimitInfo?.remaining === 0} onClick={() => { void generateExamples(); }}>{isGeneratingExamples ? "Generando…" : "Generar ejemplos"}</Accion>
                            {generatedExamples.length > 0 ? <Accion onClick={copyExamplesToTestArea}>Usar como texto de prueba</Accion> : null}
                        </div>
                        {generatedExamples.length > 0 ? (
                            <ul className="md-avisos" aria-label="Ejemplos generados">{generatedExamples.map((ex, i) => <li key={i}><samp>{ex}</samp></li>)}</ul>
                        ) : null}
                    </>
                ) : null}
            </div>
        </>
    );

    const lado = (
        <>
            <LadoCabecera titulo="Coincidencias">
                <Accion principal icono={copiado === "lista" ? <Check /> : <Copy />} disabled={!resultado || resultado.matches.length === 0}
                    onClick={() => { if (resultado) void copiar(resultado.matches.join("\n"), "lista"); }}>Copiar lista</Accion>
            </LadoCabecera>
            {error ? <p id="regex-error" role="alert" className={`cl-estado${timeoutWarning ? "" : " cl-mal"}`}><AlertCircle size={16} aria-hidden="true" /> {error}</p> : null}
            <p id="regex-resumen" aria-live="polite" className="cl-estado">{resultado ? `${cuenta}${grupos}.` : isExecuting && !error ? "Ejecutando…" : ""}</p>
            <div className="md-campo">
                <h3 className="md-etiqueta" id="regex-resaltado">Coincidencias resaltadas</h3>
                <div role="region" aria-labelledby="regex-resaltado" tabIndex={0} className="md-codigo">
                    {testString ? highlightMatches() : <span className="md-tenue">Las coincidencias aparecerán aquí.</span>}
                </div>
            </div>
            {replaceOpen ? (
                <ReemplazoResultado result={resultado?.replaced ?? null} count={run?.matches.length ?? 0} countTruncated={Boolean(run?.truncated)} ready={Boolean(regex && testString && !error)} />
            ) : null}
            {/* Explicación y grupos: el explicador solo lee el patrón; los grupos vienen del worker. */}
            <PatternExplainer regex={regex} flags={flagsString} />
            <MatchInfoPanel
                details={resultado ? resultado.details : []}
                groupNames={run?.groupNames ?? []}
                total={resultado ? resultado.matches.length : 0}
                truncated={Boolean(run?.truncated)}
                empty={!regex || !testString}
                blockedMessage={error ? "Corrige el error de arriba para ver las coincidencias." : null}
            />
            <p role="status" className="cl-estado">{copiado ? "Copiado al portapapeles." : fallo ? "No se pudo copiar." : ""}</p>
            <Estado partes={[
                dondeSeProcesa("regex"),
                resultado ? cuenta : null,
                tiempo,
                `banderas ${flagsString || "ninguna"}`,
                `${testString.length.toLocaleString("es-CL")} de ${MAX_TEXT_LENGTH.toLocaleString("es-CL")} caracteres`,
            ]} />
        </>
    );

    return (
        <div className="tool-page">
            <main className="tool-main">
                <ToolPageHeader slug="regex" conDonde={false} />
                <MesaDos etiqueta="Probador de expresiones regulares" entrada={entrada} resultado={lado} />
                <div className="md-debajo md-debajo-ancho">
                    <h2>Cómo usar el probador</h2>
                    <ol>
                        <li>Escribe el patrón en «Expresión regular». Por ejemplo, <code>\d+</code> busca números.</li>
                        <li>Elige las banderas: <code>g</code> encuentra todas las coincidencias y no solo la primera; <code>i</code> ignora mayúsculas y minúsculas; <code>m</code> hace que <code>^</code> y <code>$</code> valgan en cada línea; <code>s</code> deja que el punto coincida con saltos de línea; <code>u</code> activa Unicode completo.</li>
                        <li>Pega en «Texto de prueba» el texto donde quieres buscar.</li>
                        <li>Las coincidencias quedan resaltadas; más abajo ves cada una con sus grupos, qué hace cada parte del patrón y, si lo abres, el reemplazo.</li>
                    </ol>
                    <p>
                        La expresión, sus grupos y el reemplazo se calculan en un Web Worker, fuera del hilo de la página. Si tardan más de {EXECUTION_TIMEOUT_MS} ms
                        (posible retroceso catastrófico) el worker se termina y la pestaña no se congela. Límite de texto: {MAX_TEXT_LENGTH.toLocaleString("es-CL")} caracteres.
                        La explicación del patrón solo lo lee, no lo ejecuta.
                    </p>
                    <details className="md-desplegable">
                        <summary>Chuleta de regex</summary>
                        <div className="md-chuleta">
                            {CHEATSHEET.map((cat) => (
                                <div key={cat.cat}>
                                    <h3>{cat.cat}</h3>
                                    <dl>
                                        {cat.items.map(([syntax, desc]) => <div key={syntax}><dt><code>{syntax}</code></dt><dd>{desc}</dd></div>)}
                                    </dl>
                                </div>
                            ))}
                        </div>
                    </details>
                </div>
            </main>
        </div>
    );
}
