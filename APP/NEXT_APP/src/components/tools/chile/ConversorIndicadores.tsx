"use client";

import { useMemo, useState } from "react";
import { fechaCL, mesCL, pesos } from "@/lib/chile/indicadores";
import { useIndicadores } from "./IndicadoresContext";
import { CampoNumero } from "@/components/ui/CampoNumero";
import { IconoCopiar, useCopiarHerramienta } from "./comunes";
import { Accion, Campo, Estado, LadoCabecera, MesaDos, ResultadoJunto } from "@/components/tools/mesa/MesaDos";
import { dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import { textoDeNumero } from "@/lib/tools/numeros";
import "./chile.css";

type Unidad = "UF" | "UTM" | "USD" | "EUR" | "CLP";
const SLUG = "uf-utm";
/** Con lo que abre el conversor y a lo que vuelve «Volver al ejemplo»: 1 UF en pesos. */
const EJEMPLO = { monto: 1 as number | null, desde: "UF" as Unidad };
const NOMBRES: Record<Unidad, string> = { UF: "UF", UTM: "UTM", USD: "Dólares", EUR: "Euros", CLP: "Pesos chilenos" };

/**
 * UF, UTM, dólar y euro del día (los trae el servidor) y un conversor en los dos sentidos. Si la fuente no respondió,
 * se pueden escribir los valores a mano: nada se inventa.
 */
export function ConversorIndicadores() {
    const ind = useIndicadores();
    const [monto, setMonto] = useState<number | null>(EJEMPLO.monto);
    const [desde, setDesde] = useState<Unidad>(EJEMPLO.desde);
    const [manual, setManual] = useState<Record<"UF" | "UTM" | "USD", number | null>>({ UF: null, UTM: null, USD: null });
    const { copiado, fallo, copiar } = useCopiarHerramienta(SLUG);

    const valores = useMemo<Partial<Record<Unidad, number>>>(() => ({
        CLP: 1,
        UF: ind?.uf.valor ?? manual.UF ?? undefined,
        UTM: ind?.utm.valor ?? manual.UTM ?? undefined,
        USD: ind?.dolar.valor ?? manual.USD ?? undefined,
        EUR: ind?.euro?.valor,
    }), [ind, manual]);

    const n = monto;
    const enPesos = n !== null && valores[desde] ? n * valores[desde]! : null;
    const destinos = (["CLP", "UF", "UTM", "USD", "EUR"] as Unidad[]).filter((u) => u !== desde && valores[u]);
    const formatear = (u: Unidad, v: number) => (u === "CLP" ? pesos(Math.round(v)) : `${v.toLocaleString("es-CL", { maximumFractionDigits: u === "UF" || u === "UTM" ? 4 : 2 })} ${u === "USD" ? "US$" : u === "EUR" ? "€" : u}`);

    const volverAlEjemplo = () => { setMonto(EJEMPLO.monto); setDesde(EJEMPLO.desde); };
    const disponibles = (["UF", "UTM", "USD", "EUR", "CLP"] as Unidad[]).filter((u) => u === "CLP" || valores[u] || u === desde);

    const principal = destinos[0], cifra = principal && enPesos !== null ? formatear(principal, enPesos / valores[principal]!) : null;
    const nombre = principal ? `${textoDeNumero(monto, { decimales: 2 })} ${desde === "UF" || desde === "UTM" ? desde : NOMBRES[desde].toLowerCase()} en ${NOMBRES[principal].toLowerCase()}` : "";

    const entrada = (
        <>
            <LadoCabecera titulo="Convertir"><Accion onClick={volverAlEjemplo}>Volver al ejemplo</Accion></LadoCabecera>
            <Campo htmlFor="ind-monto" etiqueta="Monto">
                <CampoNumero id="ind-monto" className="cl-entrada" decimales={2} valor={monto} alCambiar={setMonto} onFocus={(e) => e.currentTarget.select()} />
            </Campo>
            <ResultadoJunto nombre={nombre} cifra={cifra} />
            <div className="md-campo">
                <p className="md-etiqueta" id="ind-desde">En</p>
                <div className="md-selector md-fichas" role="group" aria-labelledby="ind-desde">
                    {disponibles.map((u) => <button key={u} type="button" aria-pressed={desde === u} onClick={() => setDesde(u)}>{NOMBRES[u]}</button>)}
                </div>
            </div>
            {ind ? null : (
                <>
                    <p className="cl-nota" role="status">La fuente de los valores del día no respondió. Escríbelos a mano (los publica el SII y el Banco Central) y el conversor funciona igual.</p>
                    {(["UF", "UTM", "USD"] as const).map((u) => (
                        <Campo key={u} htmlFor={`ind-${u}`} etiqueta={`Valor de ${u === "USD" ? "1 dólar" : `1 ${u}`} en pesos`}>
                            <CampoNumero id={`ind-${u}`} className="cl-entrada cl-chica" decimales={2} valor={manual[u]} alCambiar={(v) => setManual((m) => ({ ...m, [u]: v }))} />
                        </Campo>
                    ))}
                </>
            )}
        </>
    );

    const resultado = (
        <>
            <LadoCabecera titulo="Resultado" />
            {enPesos === null ? (
                <p className="cl-estado cl-mal" role="status">{monto !== null ? "No es un monto. Escribe, por ejemplo, 1.250.000 o 3,5." : "Escribe un monto para convertir."}</p>
            ) : (
                <>
                    {cifra ? <p className="sr-solo" aria-live="polite">{`${cifra}.`}</p> : null}
                    {cifra ? (
                        <div className="md-cifra">
                            <p className="md-rotulo">{nombre}</p>
                            <p className="md-grande">{cifra}</p>
                        </div>
                    ) : null}
                    <dl className="cl-filas">
                        {destinos.map((u, i) => {
                            const v = enPesos / valores[u]!, texto = formatear(u, v);
                            return (
                                <div key={u} className={`cl-fila${i === 0 ? " cl-total" : ""}`}>
                                    <dt>{NOMBRES[u]}</dt>
                                    <dd>{texto}<button type="button" className="cl-copiar" aria-label={`Copiar el monto en ${NOMBRES[u].toLowerCase()}`} onClick={() => void copiar(u === "CLP" ? String(Math.round(v)) : v.toLocaleString("es-CL", { maximumFractionDigits: 4 }), u)}><IconoCopiar hecho={copiado === u} /></button></dd>
                                </div>
                            );
                        })}
                    </dl>
                </>
            )}
            <p className="cl-estado cl-mal" role="status">{fallo ? "No se pudo copiar: selecciona la cifra y cópiala a mano." : ""}</p>
            {ind ? (
                <dl className="cl-indicadores" aria-label="Valores de hoy">
                    <div><dt>UF del {fechaCL(ind.uf.fecha)}</dt><dd>{pesos(ind.uf.valor, 2)}</dd></div>
                    <div><dt>UTM de {mesCL(ind.utm.fecha)}</dt><dd>{pesos(ind.utm.valor)}</dd></div>
                    <div><dt>Dólar observado <small>{fechaCL(ind.dolar.fecha)}</small></dt><dd>{pesos(ind.dolar.valor, 2)}</dd></div>
                    {ind.euro ? <div><dt>Euro <small>{fechaCL(ind.euro.fecha)}</small></dt><dd>{pesos(ind.euro.valor, 2)}</dd></div> : null}
                </dl>
            ) : null}
            <Estado partes={[
                dondeSeProcesa(SLUG),
                ind ? `Fuente: ${ind.fuente}` : null,
                "La UF cambia cada día, la UTM cada mes y el dólar observado cada día hábil",
            ]} />
        </>
    );

    return <MesaDos etiqueta="Conversor de UF, UTM y dólar" entrada={entrada} resultado={resultado} />;
}
