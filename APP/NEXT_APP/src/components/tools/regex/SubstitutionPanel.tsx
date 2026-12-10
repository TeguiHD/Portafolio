"use client";

import { Check, Copy, Download } from "lucide-react";
import type { RegexReplaceResult } from "@/lib/regex-run";
import { useCopiar } from "@/lib/tools/copiar";
import { descargarTexto } from "@/lib/tools/descargar";
import { Accion, Campo } from "@/components/tools/mesa/MesaDos";

export const MAX_REPLACEMENT_LENGTH = 500;

interface SubstitutionPanelProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    replacement: string;
    onReplacementChange: (value: string) => void;
    global: boolean;
}

/** Lado de entrada: abrir «Buscar y reemplazar» y escribir con qué. El resultado lo muestra `ReemplazoResultado`. */
export function SubstitutionPanel({ open, onOpenChange, replacement, onReplacementChange, global }: SubstitutionPanelProps) {
    return (
        <details open={open} onToggle={(e) => onOpenChange(e.currentTarget.open)} className="md-desplegable">
            <summary>Buscar y reemplazar</summary>
            <Campo etiqueta="Reemplazar con" htmlFor="regex-reemplazo">
                <input id="regex-reemplazo" type="text" className="cl-entrada cl-chica md-mono" value={replacement} onChange={(e) => onReplacementChange(e.target.value)}
                    placeholder="Ej: $<anio>/$2 o [$&]" maxLength={MAX_REPLACEMENT_LENGTH} spellCheck={false} autoComplete="off" aria-describedby="regex-reemplazo-ayuda" />
            </Campo>
            <p id="regex-reemplazo-ayuda" className="cl-nota">
                <code>$1</code>, <code>$2</code>… es el grupo por número; <code>$&lt;nombre&gt;</code>, el grupo con nombre; <code>$&amp;</code>, la coincidencia completa;{" "}
                <code>$$</code>, un signo $. Vacío borra las coincidencias.{!global ? " Sin la bandera g solo se cambia la primera coincidencia." : ""}
            </p>
        </details>
    );
}

interface ReemplazoResultadoProps {
    /** Resultado que calculó el worker con el `replace` nativo; null si aún no hay. */
    result: RegexReplaceResult | null;
    /** Coincidencias reemplazadas. */
    count: number;
    countTruncated: boolean;
    ready: boolean;
}

/** Lado del resultado: el texto ya reemplazado, con copiar y descargar. */
export function ReemplazoResultado({ result, count, countTruncated, ready }: ReemplazoResultadoProps) {
    const { copiado, fallo, copiar } = useCopiar();
    const countText = countTruncated ? `Más de ${count.toLocaleString("es-CL")} reemplazos` : `${count.toLocaleString("es-CL")} reemplazo${count !== 1 ? "s" : ""}`;

    return (
        <section aria-labelledby="regex-reemplazado" className="md-seccion">
            <h3 id="regex-reemplazado">Reemplazo</h3>
            {!ready ? (
                <p className="cl-nota">Escribe una regex y un texto de prueba para ver el resultado.</p>
            ) : result ? (
                <>
                    <p className="cl-nota" aria-live="polite">{countText}{result.cut ? ", recortado a 2 millones de caracteres" : ""}.</p>
                    <pre role="region" aria-label="Texto con los reemplazos" tabIndex={0} className="md-codigo">{result.text}</pre>
                    <div className="md-fila-acciones">
                        <Accion icono={copiado === "reemplazo" ? <Check /> : <Copy />} onClick={() => { void copiar(result.text, "reemplazo"); }}>Copiar reemplazo</Accion>
                        <Accion icono={<Download />} onClick={() => descargarTexto(result.text, "reemplazo.txt")}>Descargar .txt</Accion>
                        <span role="status" className="cl-nota">{copiado === "reemplazo" ? "Copiado." : fallo === "reemplazo" ? "No se pudo copiar." : ""}</span>
                    </div>
                </>
            ) : null}
        </section>
    );
}
