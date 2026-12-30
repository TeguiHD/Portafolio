"use client";

import { CampoNumero } from "@/components/ui/CampoNumero";
import { useCopiar } from "@/lib/tools/copiar";

import { useState, useCallback, useMemo, useRef } from "react";
import { useToolTracking } from "@/hooks/useDebounce";
import { Accion, Campo, Estado, LadoCabecera, MesaDos, ResultadoJunto, Selector } from "@/components/tools/mesa/MesaDos";
import { BarraReparto } from "@/components/tools/mesa/BarraReparto";
import { dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import "./chile.css";

// Tax rate presets by country
const TAX_PRESETS = [
    { code: "CL", name: "Chile", rate: 19 },
    { code: "AR", name: "Argentina", rate: 21 },
    { code: "MX", name: "México", rate: 16 },
    { code: "ES", name: "España", rate: 21 },
    { code: "US", name: "EE. UU.", rate: 8 },
    { code: "CUSTOM", name: "Personalizado", rate: 0 },
] as const;

type CalculationMode = "add" | "remove";

/** Con lo que abre la calculadora y a lo que vuelve «Volver al ejemplo»: $10.000 más IVA en Chile. */
const EJEMPLO = { monto: 10000, modo: "add" as CalculationMode };

const MONTO_MAXIMO = 10_000_000_000;

// Security: Validate and sanitize numeric input
const validateAmount = (num: number | null): number | null => {
    // El campo ya entrega el número leído a la chilena («1.190.000» es un millón ciento noventa mil).
    if (num === null) return null;

    if (isNaN(num) || !isFinite(num) || num < 0 || num > MONTO_MAXIMO) {
        return null;
    }
    return num;
};

/** Por qué no se puede calcular lo escrito, o null si está bien (o vacío). Letras y signos ya no entran al campo. */
const errorMonto = (num: number | null): string | null => {
    if (num !== null && num > MONTO_MAXIMO) return "El monto máximo es 10.000.000.000.";
    return null;
};

/** Redondea al entero sin el ruido de coma flotante (1,005 × 100 = 100,49999… debe dar 101). */
const redondear = (n: number): number => Math.round(Number(n.toPrecision(15)));

const formatoTasa = (tasa: number): string => tasa.toLocaleString("es-CL", { maximumFractionDigits: 2 });

// Security: Validate tax rate
const validateRate = (rate: number): number => {
    return Math.min(Math.max(rate, 0), 100);
};

// Format currency for display
const formatCurrency = (amount: number, decimals = 2): string => {
    return amount.toLocaleString("es-CL", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
    });
};

/**
 * La calculadora de IVA sin la cabecera ni el control de acceso: la usan la página (/herramientas/impuestos) y la versión
 * para insertar en otros sitios (/insertar/impuestos). La visita la registra la carcasa del catálogo.
 */
export function CalculadoraIva() {
    const { trackImmediate } = useToolTracking("impuestos");

    // Abre con un monto de ejemplo y su cálculo a la vista (como las calculadoras grandes): se entiende sin tocar nada.
    const [amount, setAmount] = useState<number | null>(EJEMPLO.monto);
    const recienEnfocado = useRef(false);
    const [taxRate, setTaxRate] = useState(19);
    const [customRate, setCustomRate] = useState<number | null>(19);
    const [selectedPreset, setSelectedPreset] = useState("CL");
    const [mode, setMode] = useState<CalculationMode>(EJEMPLO.modo);
    const { copiado, fallo, copiar } = useCopiar(2000);
    const lastTrackRef = useRef<number>(0);

    // En pesos chilenos no se usan centavos: se muestra y se copia al peso. Otros países, con 2 decimales.
    const decimales = selectedPreset === "CL" ? 0 : 2;
    const fmt = (n: number) => formatCurrency(n, decimales);
    const nombreImpuesto = selectedPreset === "US" ? "Impuesto" : "IVA";
    const avisoMonto = errorMonto(amount);

    /**
     * Se calcula en la unidad que se muestra (pesos en Chile, centavos en el resto), como en una boleta:
     * agregar → impuesto = neto × tasa redondeado y total = neto + impuesto;
     * quitar → neto = total ÷ (1 + tasa) redondeado e impuesto = total − neto.
     * Así neto + impuesto da siempre el total que se ve (antes, con $47 salía neto $40 + IVA $8).
     */
    const results = useMemo(() => {
        const numAmount = validateAmount(amount);
        if (numAmount === null || numAmount === 0) {
            return null;
        }

        const safeRate = validateRate(taxRate);
        const unidad = 10 ** decimales;
        const monto = redondear(numAmount * unidad);

        if (mode === "add") {
            const tax = redondear((monto * safeRate) / 100);
            return {
                net: monto / unidad,
                tax: tax / unidad,
                gross: (monto + tax) / unidad,
                effectiveRate: safeRate,
            };
        } else {
            const net = redondear((monto * 100) / (100 + safeRate));
            return {
                net: net / unidad,
                tax: (monto - net) / unidad,
                gross: monto / unidad,
                effectiveRate: safeRate,
            };
        }
    }, [amount, taxRate, mode, decimales]);

    // Handle preset selection
    const handlePresetChange = useCallback((code: string) => {
        setSelectedPreset(code);
        const preset = TAX_PRESETS.find((p) => p.code === code);
        if (preset && code !== "CUSTOM") {
            setTaxRate(preset.rate);
            setCustomRate(preset.rate);
        }
    }, []);

    // Handle custom rate change
    const handleCustomRateChange = useCallback((num: number | null) => {
        setCustomRate(num);
        if (num !== null) setTaxRate(validateRate(num));
    }, []);

    // Copia y registra el uso (como mucho una vez cada 2 s).
    const copyToClipboard = useCallback(async (value: string, label: string) => {
        if (!(await copiar(value, label))) return;
        const now = Date.now();
        if (now - lastTrackRef.current > 2000) {
            lastTrackRef.current = now;
            trackImmediate("use", { action: "copy", label });
        }
    }, [copiar, trackImmediate]);

    const volverAlEjemplo = () => { setAmount(EJEMPLO.monto); setMode(EJEMPLO.modo); handlePresetChange("CL"); };
    const filas = results ? ([
        { clave: "net", rotulo: "Neto", valor: `$ ${fmt(results.net)}`, copia: fmt(results.net), total: mode === "remove" },
        { clave: "tax", rotulo: `${nombreImpuesto} (${formatoTasa(results.effectiveRate)}%)`, valor: `+ $ ${fmt(results.tax)}`, copia: fmt(results.tax), total: false },
        { clave: "gross", rotulo: "Total bruto", valor: `$ ${fmt(results.gross)}`, copia: fmt(results.gross), total: mode === "add" },
    ] as const) : [];

    const nombre = mode === "add" ? `Total con ${nombreImpuesto}` : `Neto, sin ${nombreImpuesto}`, cifra = results ? `$\u00a0${fmt(mode === "add" ? results.gross : results.net)}` : null;

    const entrada = (
        <>
            <LadoCabecera titulo="Tu monto"><Accion onClick={volverAlEjemplo}>Volver al ejemplo</Accion></LadoCabecera>
            <Selector etiqueta="Operación" valor={mode} alCambiar={setMode}
                opciones={[{ valor: "add", texto: "Agregar IVA" }, { valor: "remove", texto: "Quitar IVA" }]} />
            <p className="cl-nota">{mode === "add" ? "Tienes el precio sin impuestos y quieres saber cuánto pagará el cliente." : "Tienes el precio con impuestos y quieres saber cuánto es el neto."}</p>
            <Campo htmlFor="impuestos-monto" etiqueta={mode === "add" ? `Monto neto (sin ${nombreImpuesto})` : `Monto bruto (con ${nombreImpuesto})`}>
                <div className="cl-prefijo"><span aria-hidden="true">$</span>
                    <CampoNumero
                        id="impuestos-monto"
                        decimales={2}
                        valor={amount}
                        alCambiar={setAmount}
                        // Lo que se escribe reemplaza el ejemplo (10.000): al enfocar queda todo seleccionado.
                        // El mouseup del mismo clic deshacía la selección; se ignora solo ese.
                        onFocus={(e) => { e.currentTarget.select(); recienEnfocado.current = true; }}
                        onMouseUp={(e) => { if (recienEnfocado.current) { e.preventDefault(); recienEnfocado.current = false; } }}
                        placeholder="0"
                        aria-invalid={!!avisoMonto}
                        aria-describedby={avisoMonto ? "impuestos-monto-error" : undefined}
                        className="cl-entrada"
                    />
                </div>
            </Campo>
            {avisoMonto ? <p id="impuestos-monto-error" role="alert" className="cl-estado cl-mal">{avisoMonto}</p> : <ResultadoJunto nombre={nombre} cifra={cifra} />}
            <div className="md-campo">
                <p id="impuestos-tasa" className="md-etiqueta">Tasa de impuesto</p>
                <div className="md-selector md-fichas" role="group" aria-labelledby="impuestos-tasa">
                    {TAX_PRESETS.map((preset) => (
                        <button key={preset.code} type="button" aria-pressed={selectedPreset === preset.code}
                            aria-describedby={preset.code === "US" && selectedPreset === "US" ? "impuestos-nota-us" : undefined}
                            onClick={() => handlePresetChange(preset.code)}>
                            {preset.code !== "CUSTOM" ? `${preset.name} (${preset.rate}%)` : preset.name}
                        </button>
                    ))}
                </div>
                {/* La aclaración va a la vista al elegirla (en un botón de dos líneas desarmaba la fila). */}
                {selectedPreset === "US" && <p id="impuestos-nota-us" className="cl-nota">En EE. UU. es el impuesto a las ventas: varía por estado y ciudad; el 8&nbsp;% es un promedio aproximado.</p>}
                {selectedPreset === "CUSTOM" && (
                    <div className="md-tasa-propia">
                        <CampoNumero decimales={2} valor={customRate} aria-label="Tasa personalizada en porcentaje" alCambiar={handleCustomRateChange} className="cl-entrada cl-chica" />
                        <span aria-hidden="true">%</span>
                    </div>
                )}
            </div>
        </>
    );

    const resultado = (
        <>
            <LadoCabecera titulo="Resultado" />
            {results ? (
                <>
                    <div className="md-cifra">
                        <p className="md-rotulo">{nombre}</p>
                        <p className="md-grande">{cifra}</p>
                        <p className="md-ayuda md-formula">
                            {mode === "add"
                                ? `${fmt(results.net)} × ${formatoTasa(results.effectiveRate)}% = ${fmt(results.tax)} → ${fmt(results.gross)}`
                                : `${fmt(results.gross)} ÷ ${(1 + results.effectiveRate / 100).toLocaleString("es-CL", { maximumFractionDigits: 4 })} = ${fmt(results.net)}`}
                        </p>
                    </div>
                    <BarraReparto total={results.gross} principal="net" partes={[
                        { clave: "net", nombre: "neto", valor: results.net },
                        { clave: "tax", nombre: nombreImpuesto, valor: results.tax },
                    ]} />
                    <dl className="cl-filas">
                        {filas.map((fila) => (
                            <div key={fila.clave} className={`cl-fila${fila.total ? " cl-total" : ""}`}>
                                <dt>{fila.rotulo}</dt>
                                <dd>{fila.valor}
                                    <button type="button" className="cl-copiar" onClick={() => { void copyToClipboard(fila.copia, fila.clave); }}
                                        aria-label={`Copiar ${fila.clave === "tax" ? nombreImpuesto : fila.rotulo.toLowerCase()}`}>
                                        {copiado === fila.clave ? (
                                            <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                                        ) : (
                                            <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
                                        )}
                                    </button>
                                </dd>
                            </div>
                        ))}
                    </dl>
                    <p className="sr-solo" aria-live="polite">{`Neto $ ${fmt(results.net)}, ${nombreImpuesto} $ ${fmt(results.tax)}, total $ ${fmt(results.gross)}.`}</p>
                </>
            ) : <p className="cl-estado" role="status">{avisoMonto ? "" : "Escribe un monto para calcular."}</p>}
            <p className="cl-estado" role="status">{copiado ? "Copiado." : fallo ? "No se pudo copiar. Selecciona la cifra y cópiala a mano." : ""}</p>
            <Estado partes={[
                dondeSeProcesa("impuestos"),
                decimales === 0 ? "Al peso, como en la boleta: neto + IVA da siempre el total" : null,
            ]} />
        </>
    );

    return <MesaDos etiqueta="Calculadora de IVA" entrada={entrada} resultado={resultado} />;
}
