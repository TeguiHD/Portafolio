"use client";

import { ToolPageHeader } from "@/components/tools/ToolPageHeader";

import { useState, useCallback, useMemo, useDeferredValue, useRef, useEffect } from "react";
import { AlignLeft, Minimize2, Copy, Check, Download, Upload, Braces, X, CircleCheck, CircleAlert } from "lucide-react";
import { useToolAccess } from "@/hooks/useToolAccess";
import { ToolAccessBlocked } from "@/components/tools/ToolAccessBlocked";
import { ArbolJson } from "@/components/tools/json/ArbolJson";
import { analizarJson, MAX_JSON_CHARS, type AnalisisJson, type AvisosJson } from "@/lib/json-analisis";
import { analizarJsonEnWorker, cancelarAnalisisJson, UMBRAL_WORKER_JSON } from "@/lib/json-client";
import { useCopiar } from "@/lib/tools/copiar";
import { descargarTexto } from "@/lib/tools/descargar";
import { TOOL_COUNT } from "@/lib/tool-count";
import { Accion, Estado, LadoCabecera, MesaDos, Selector } from "@/components/tools/mesa/MesaDos";
import { dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import "@/components/tools/chile/chile.css";


/** Con lo que abre el formateador y a lo que vuelve «Volver al ejemplo». */
const EJEMPLO_JSON = JSON.stringify({ sitio: "nicoholas.dev", herramientas: TOOL_COUNT, gratis: true, familias: ["imágenes", "generación", "conversión", "productividad", "seguridad", "redes", "chile"] });

function plural(n: number, uno: string, varios: string): string {
    return `${n.toLocaleString("es-CL")} ${n === 1 ? uno : varios}`;
}

/** Lo que JSON.parse cambia sin avisar, dicho en una línea por tipo. */
function textosAvisos(avisos: AvisosJson): string[] {
    const lineas: string[] = [];
    const { enterosGrandes: g, fueraDeRango: f, duplicadas: d } = avisos;
    if (g.total > 0) {
        const ej = g.ejemplos[0];
        const base = `Hay ${plural(g.total, "entero mayor", "enteros mayores")} que 9.007.199.254.740.991, el máximo que JavaScript guarda exacto`;
        lineas.push(g.alterados > 0
            ? `${base}: al formatear o minificar cambian ${g.alterados === g.total ? "todos" : g.alterados.toLocaleString("es-CL")}. Por ejemplo, ${ej.texto} queda como ${ej.quedaria} (línea ${ej.linea}). Si son identificadores, envíalos como texto.`
            : `${base}. Aquí se conservan, pero cualquier cálculo con ellos en JavaScript puede fallar.`);
    }
    if (f.total > 0) {
        const ej = f.ejemplos[0];
        lineas.push(`${plural(f.total, "número no cabe", "números no caben")} en JavaScript y queda${f.total === 1 ? "" : "n"} como null al formatear (por ejemplo ${ej.texto}, línea ${ej.linea}).`);
    }
    if (d.total > 0) {
        const ej = d.ejemplos[0];
        lineas.push(`${plural(d.total, "clave repetida", "claves repetidas")} en un mismo objeto: al formatear solo queda el último valor (por ejemplo «${ej.clave}», línea ${ej.linea}).`);
    }
    return lineas;
}

const TOKEN_COLORS: Record<string, string> = {
    key: "#EC4899",
    string: "#10B981",
    number: "#F59E0B",
    boolean: "#6366F1",
    null: "#EF4444",
    bracket: "#9CA3AF",
    other: "#6B7280",
};

export default function JsonFormatterPage() {
    const { isLoading, isAuthorized, accessType, toolName } = useToolAccess("json");
    // Abre con el ejemplo ya formateado: se ve qué hace sin tener un JSON a mano.
    const [input, setInput] = useState(EJEMPLO_JSON);
    const [indentation, setIndentation] = useState(2);
    const [vista, setVista] = useState<"texto" | "arbol">("texto");
    const [feedback, setFeedback] = useState<string | null>(null);
    const { copiado, fallo, copiar } = useCopiar();
    const fileRef = useRef<HTMLInputElement>(null);
    const deferredInput = useDeferredValue(input);
    const vacio = !deferredInput.trim();
    // Los textos grandes se analizan en un worker; los chicos, aquí mismo (más rápido que ir y volver).
    const enWorker = deferredInput.length > UMBRAL_WORKER_JSON;

    const resultadoLocal = useMemo<AnalisisJson | null>(
        () => (vacio || enWorker ? null : analizarJson(deferredInput, indentation)),
        [deferredInput, indentation, vacio, enWorker],
    );
    const [resultadoWorker, setResultadoWorker] = useState<{ texto: string; indentacion: number; r: AnalisisJson } | null>(null);
    useEffect(() => {
        if (vacio || !enWorker) { cancelarAnalisisJson(); return; }
        let vigente = true;
        void analizarJsonEnWorker(deferredInput, indentation).then((r) => {
            if (vigente && r) setResultadoWorker({ texto: deferredInput, indentacion: indentation, r });
        });
        return () => { vigente = false; };
    }, [deferredInput, indentation, vacio, enWorker]);
    useEffect(() => () => cancelarAnalisisJson(), []);

    const workerAlDia = resultadoWorker !== null && resultadoWorker.texto === deferredInput && resultadoWorker.indentacion === indentation;
    // Mientras el worker trabaja se sigue viendo el resultado anterior, con el estado «Analizando en segundo plano…».
    // Mientras algo se analiza sigue a la vista lo último que se mostró, venga del worker o de aquí (al pegar un JSON
    // grande sobre el ejemplo, el resultado no queda en blanco). Se guarda durante el render, como recomienda React.
    const actual = vacio ? null : enWorker ? (workerAlDia && resultadoWorker ? resultadoWorker.r : null) : resultadoLocal;
    const [mostrado, setMostrado] = useState<AnalisisJson | null>(null);
    if (actual && actual !== mostrado) setMostrado(actual);
    const analisis = vacio ? null : actual ?? mostrado;
    const pending = input !== deferredInput || (enWorker && !vacio && !workerAlDia);
    const result = analisis?.ok ? analisis : null;
    const errorJson = analisis && !analisis.ok ? analisis.error : null;
    const canExport = Boolean(result && !pending);

    // Un ejemplo real para ver qué hace sin tener un JSON a mano (los sitios grandes muestran un resultado antes de pedir nada).
    const cargarEjemplo = useCallback(() => {
        setInput(EJEMPLO_JSON);
        setFeedback(null);
    }, []);

    const handleFormat = useCallback(() => {
        if (result) setInput(result.formatted);
    }, [result]);

    const handleMinify = useCallback(() => {
        if (result) setInput(result.minified);
    }, [result]);

    const download = () => {
        if (!canExport || !result) return;
        descargarTexto(result.formatted, "documento.json", "application/json");
    };

    const stats = result?.stats ?? null;
    const avisos = useMemo(() => {
        if (!result) return [];
        const lineas = textosAvisos(result.avisos);
        if (result.bom) lineas.unshift("El texto empieza con una marca BOM invisible (la dejan algunos editores de Windows): se ignoró. Formatear o Minificar la quitan.");
        return lineas;
    }, [result]);
    // La entrada tiene tope: si se pega algo más largo, el navegador lo corta sin avisar y el error sería «termina antes de tiempo».
    const enElTope = input.length >= MAX_JSON_CHARS;

    if (isLoading) {
        return (
            <div className="min-h-screen bg-[#0F1724] flex items-center justify-center">
                <div className="w-8 h-8 border-2 border-accent-1 border-t-transparent rounded-full animate-spin" />
            </div>
        );
    }

    if (!isAuthorized) {
        return <ToolAccessBlocked accessType={accessType} toolName={toolName || "Formateador JSON"} />;
    }

    const entrada = (
        <>
            <LadoCabecera titulo="Tu JSON">
                <Accion icono={<Upload />} onClick={() => fileRef.current?.click()}>Abrir archivo</Accion>
                <Accion icono={<X />} onClick={() => { setInput(""); setFeedback(null); }}>Borrar</Accion>
                <Accion icono={<Braces />} onClick={cargarEjemplo}>Volver al ejemplo</Accion>
            </LadoCabecera>
            <input ref={fileRef} type="file" accept=".json,application/json,text/plain" aria-label="Archivo JSON" className="sr-only" tabIndex={-1} onChange={async event => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (!file) return;
                if (file.size > MAX_JSON_CHARS) { setFeedback("El archivo supera el límite de 5 MB."); return; }
                try { setInput(await file.text()); setFeedback(null); } catch { setFeedback("No se pudo leer el archivo JSON."); }
            }} />
            <textarea
                id="json-input"
                aria-label="Entrada JSON"
                maxLength={MAX_JSON_CHARS}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder='{"ejemplo": "Pega tu JSON aquí"}'
                className="md-texto"
                spellCheck={false}
            />
            {feedback && <p role="alert" className="cl-estado cl-mal">{feedback}</p>}
            {enElTope && <p role="alert" className="cl-estado cl-mal">La entrada llegó al límite de 5 MB: si pegaste algo más largo, quedó cortado. Para un JSON más grande no alcanza esta herramienta.</p>}
        </>
    );

    const resultado = (
        <>
            <LadoCabecera titulo="Resultado">
                <Accion icono={<AlignLeft />} onClick={handleFormat} disabled={!canExport}>Formatear</Accion>
                <Accion icono={<Minimize2 />} onClick={handleMinify} disabled={!canExport}>Minificar</Accion>
                <Accion icono={copiado === "resultado" ? <Check /> : <Copy />} onClick={() => { if (result) void copiar(result.formatted, "resultado"); }} disabled={!canExport}>{copiado === "resultado" ? "Copiado" : "Copiar"}</Accion>
                <Accion icono={<Download />} principal onClick={download} disabled={!canExport}>Descargar .json</Accion>
            </LadoCabecera>
            <p role="status" className={`cl-estado ${errorJson ? "md-mal" : result ? "md-ok" : ""}`}>
                {pending ? (enWorker ? "Analizando en segundo plano…" : "Actualizando…") : errorJson ? <><CircleAlert size={15} aria-hidden="true" /> Revisa el JSON</> : result ? <><CircleCheck size={15} aria-hidden="true" /> JSON válido</> : vacio ? "Pega un JSON o abre un archivo para empezar." : "Analizando…"}
            </p>
            <div className="md-pareja">
                <Selector etiqueta="Sangría" valor={String(indentation)} alCambiar={(v) => setIndentation(Number(v))} opciones={[{ valor: "2", texto: "2 espacios" }, { valor: "4", texto: "4 espacios" }]} />
                <Selector etiqueta="Vista" valor={vista} alCambiar={setVista} opciones={[{ valor: "texto", texto: "Texto" }, { valor: "arbol", texto: "Árbol" }]} />
            </div>
            {avisos.length > 0 && (
                <ul aria-label="Avisos sobre el JSON" className="md-avisos">
                    {avisos.map((linea) => <li key={linea}>{linea}</li>)}
                </ul>
            )}
            {errorJson ? (
                <div role="alert" className="cl-estado cl-mal">
                    <p style={{ margin: 0 }}>{errorJson.message}</p>
                    {errorJson.line !== undefined && <p style={{ margin: 0 }}>Línea {errorJson.line}, columna {errorJson.column}</p>}
                </div>
            ) : result && vista === "arbol" ? (
                <div className="md-codigo"><ArbolJson data={result.data} /></div>
            ) : result ? (
                <pre role="region" aria-label="Resultado JSON" tabIndex={0} className="md-codigo">
                    {result.tokens ? result.tokens.map((t, i) => (
                        <span key={i} style={{ color: TOKEN_COLORS[t.type] }}>{t.text}</span>
                    )) : result.formatted}
                </pre>
            ) : null}
            <p className="cl-estado" role="status">{copiado === "resultado" ? "Resultado copiado." : fallo === "resultado" ? "No se pudo copiar. Selecciona el resultado y cópialo con Ctrl / ⌘ C." : ""}</p>
            <Estado partes={[
                dondeSeProcesa("json"),
                stats ? plural(stats.keys, "clave", "claves") : null,
                stats ? plural(stats.objects, "objeto", "objetos") : null,
                stats ? plural(stats.arrays, "arreglo", "arreglos") : null,
                stats ? `formateado: ${plural(stats.formattedChars, "carácter", "caracteres")}` : null,
                stats ? `minificado: ${plural(stats.minifiedChars, "carácter", "caracteres")}` : null,
            ]} />
        </>
    );

    return (
        <div className="tool-page">
            <main className="tool-main pt-20 pb-12 sm:pt-24 sm:pb-16">
                <ToolPageHeader slug="json" conDonde={false} />
                <MesaDos etiqueta="Formateador JSON" entrada={entrada} resultado={resultado} />
            </main>
        </div>
    );
}
