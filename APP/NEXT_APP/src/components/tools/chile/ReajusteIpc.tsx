"use client";

import { useMemo, useState } from "react";
import { mesMas, reajustar, ultimoMes, variacionIpc } from "@/lib/chile/ipc";
import { mesCL, pesos } from "@/lib/chile/indicadores";
import { CampoNumero } from "@/components/ui/CampoNumero";
import { Accion, Campo, Estado, LadoCabecera, MesaDos, ResultadoJunto, Selector } from "@/components/tools/mesa/MesaDos";
import { dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import { useIpc } from "./IndicadoresContext";
import { useCopiarHerramienta } from "./comunes";
import "./chile.css";

const SLUG = "reajuste-ipc";
type Que = "arriendo" | "pension" | "otro";
const NOMBRES: Record<Que, { campo: string; cifra: string }> = {
    arriendo: { campo: "Arriendo actual", cifra: "Nuevo arriendo" }, pension: { campo: "Pensión actual", cifra: "Nueva pensión" }, otro: { campo: "Monto actual", cifra: "Monto reajustado" },
};
const porciento = (n: number) => `${n.toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).replace("-", "−")} %`;

/** Reajuste de un monto por IPC entre dos meses, con la variación que publica el INE y el aviso listo para mandar. */
export function ReajusteIpc() {
    const serie = useIpc(), ultimo = ultimoMes(serie), meses = useMemo(() => Object.keys(serie).sort().reverse(), [serie]), primero = meses.at(-1)!;
    const [que, setQue] = useState<Que>("arriendo");
    const [monto, setMonto] = useState<number | null>(450_000);
    const [desde, setDesde] = useState(() => mesMas(ultimo, -12)), [hasta, setHasta] = useState(ultimo);
    const { copiado, fallo, copiar } = useCopiarHerramienta(SLUG);

    const v = variacionIpc(serie, desde, hasta), nuevo = monto && v !== null ? reajustar(monto, v) : null;
    const atajo = (n: number) => { const a = mesMas(ultimo, -n); setHasta(ultimo); setDesde(a < primero ? primero : a); };
    const cuantos = meses.filter((m) => m > desde && m <= hasta).reverse();
    const aviso = nuevo === null || v === null ? "" : que === "arriendo"
        ? `Hola. Según lo pactado en el contrato, el arriendo se reajusta por la variación del IPC entre ${mesCL(desde)} y ${mesCL(hasta)}, que fue de ${porciento(v)} según el INE. El valor pasa de ${pesos(monto!)} a ${pesos(nuevo)} al mes. Cualquier duda, me dices.`
        : `Reajuste por IPC entre ${mesCL(desde)} y ${mesCL(hasta)}: ${porciento(v)} según el INE. ${pesos(monto!)} pasa a ${pesos(nuevo)}.`;

    const elegirMes = (id: string, valor: string, alCambiar: (m: string) => void) => (
        <select id={id} className="cl-entrada" value={valor} onChange={(e) => alCambiar(e.target.value)}>{meses.map((m) => <option key={m} value={m}>{mesCL(m)}</option>)}</select>
    );
    const entrada = (
        <>
            <LadoCabecera titulo="Qué reajustas" />
            <Selector etiqueta="Tipo de pago" valor={que} alCambiar={setQue} opciones={[{ valor: "arriendo", texto: "Arriendo" }, { valor: "pension", texto: "Pensión" }, { valor: "otro", texto: "Otro monto" }]} />
            <Campo htmlFor="ri-monto" etiqueta={NOMBRES[que].campo}>
                <div className="cl-prefijo"><span aria-hidden="true">$</span><CampoNumero id="ri-monto" className="cl-entrada" valor={monto} alCambiar={setMonto} onFocus={(e) => e.currentTarget.select()} /></div>
            </Campo>
            <ResultadoJunto nombre={NOMBRES[que].cifra} cifra={nuevo === null ? null : pesos(nuevo)} />
            <div className="md-pareja">
                <Campo htmlFor="ri-desde" etiqueta="Desde el IPC de">{elegirMes("ri-desde", desde, setDesde)}</Campo>
                <Campo htmlFor="ri-hasta" etiqueta="Hasta el IPC de">{elegirMes("ri-hasta", hasta, setHasta)}</Campo>
            </div>
            <div className="md-fila-acciones">
                <Accion onClick={() => atajo(6)}>Últimos 6 meses</Accion>
                <Accion onClick={() => atajo(12)}>Últimos 12 meses</Accion>
            </div>
            <p className="cl-nota">El IPC de un mes sale cerca del día 8 del mes siguiente. Si el contrato no dice qué meses usar, lo habitual es el último publicado contra el del reajuste anterior.</p>
        </>
    );
    const resultado = (
        <>
            <LadoCabecera titulo="Resultado"><Accion disabled={!aviso} onClick={() => void copiar(aviso, "aviso")}>{copiado === "aviso" ? "Copiado" : que === "arriendo" ? "Copiar aviso" : "Copiar detalle"}</Accion></LadoCabecera>
            {nuevo !== null && v !== null ? (
                <>
                    <div className="md-cifra">
                        <p className="md-rotulo">{NOMBRES[que].cifra}</p>
                        <p className="md-grande">{pesos(nuevo)}</p>
                        <p className="md-ayuda">{v === 0 ? "El IPC no varió: el monto queda igual." : `${v > 0 ? "Sube" : "Baja"} ${pesos(Math.abs(nuevo - monto!))}, un ${porciento(Math.abs(v))}.`}</p>
                    </div>
                    <dl className="cl-filas">
                        <div className="cl-fila"><dt>Variación del IPC<small>{mesCL(desde)} a {mesCL(hasta)}</small></dt><dd>{porciento(v)}</dd></div>
                        <div className="cl-fila"><dt>Índice de partida</dt><dd>{serie[desde]![0].toLocaleString("es-CL", { minimumFractionDigits: 2 })}</dd></div>
                        <div className="cl-fila"><dt>Índice de llegada</dt><dd>{serie[hasta]![0].toLocaleString("es-CL", { minimumFractionDigits: 2 })}</dd></div>
                    </dl>
                    {que === "arriendo" ? <div className="md-seccion"><h3>Aviso para quien arrienda</h3><p className="cl-nota ri-aviso">{aviso}</p></div> : null}
                    {cuantos.length ? (
                        <details className="md-desplegable">
                            <summary>Ver mes a mes</summary>
                            <dl className="cl-filas">{cuantos.map((m) => <div key={m} className="cl-fila"><dt>{mesCL(m)}</dt><dd>{porciento(serie[m]![1])}</dd></div>)}</dl>
                        </details>
                    ) : null}
                    <p className="sr-solo" aria-live="polite">{`${NOMBRES[que].cifra} ${pesos(nuevo)}, variación ${porciento(v)}.`}</p>
                </>
            ) : <p className="cl-estado cl-mal" role="status">{!monto ? "Escribe el monto actual en pesos." : "El mes de partida tiene que ser anterior al de llegada."}</p>}
            <p className="cl-estado cl-mal" role="status">{fallo ? "No se pudo copiar: selecciona el texto y cópialo a mano." : ""}</p>
            <Estado partes={[
                dondeSeProcesa(SLUG),
                <>Índice del INE que publica el <a href={`https://www.sii.cl/valores_y_fechas/utm/utm${ultimo.slice(0, 4)}.htm`} rel="noopener">SII</a>, hasta {mesCL(ultimo)}</>,
                `Desde ${mesCL(primero)}, cuando partió la serie con base 2023`,
            ]} />
        </>
    );
    return <MesaDos etiqueta="Calculadora de reajuste por IPC" entrada={entrada} resultado={resultado} />;
}
