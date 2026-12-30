"use client";

import { useMemo, useState } from "react";
import { calcularFiniquito, TOPE_ANIOS, TOPE_UF, type Causal, type Tiempo } from "@/lib/chile/finiquito";
import { fechaValida } from "@/lib/chile/feriados";
import { fechaCL, pesos } from "@/lib/chile/indicadores";
import { REFERENCIA_INDICADORES } from "@/lib/chile/parametros";
import { CampoNumero } from "@/components/ui/CampoNumero";
import { Accion, Campo, Estado, LadoCabecera, MesaDos, ResultadoJunto } from "@/components/tools/mesa/MesaDos";
import { Interruptor } from "@/components/tools/mesa/Interruptor";
import { dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import { useHoy, useIndicadores } from "./IndicadoresContext";
import { IconoCopiar, useCopiarHerramienta } from "./comunes";
import "./chile.css";

const SLUG = "finiquito";
const CAUSALES: { valor: Causal; texto: string }[] = [
    { valor: "empresa", texto: "Necesidades de la empresa o desahucio (art. 161)" },
    { valor: "renuncia", texto: "Renuncia (art. 159 N° 2)" },
    { valor: "acuerdo", texto: "Mutuo acuerdo (art. 159 N° 1)" },
    { valor: "plazo", texto: "Venció el plazo del contrato (art. 159 N° 4)" },
    { valor: "obra", texto: "Terminó la obra o faena (art. 159 N° 5)" },
    { valor: "falta", texto: "Despido por falta, sin indemnización (art. 160)" },
];
/** Antes de esta fecha la indemnización no tenía tope de años; antes de 2021 no están las fechas de los feriados. */
const INICIO_MIN = "1981-08-14", TERMINO_MIN = "2021-01-01", TERMINO_MAX = "2030-11-30", OBRA_MIN = "2022-01-01";

const uno = (n: number, singular: string, plural: string) => `${n.toLocaleString("es-CL", { maximumFractionDigits: 2 })} ${n === 1 ? singular : plural}`;
const enPalabras = ({ anios, meses, dias }: Tiempo) => {
    const partes = [anios && uno(anios, "año", "años"), meses && uno(meses, "mes", "meses"), dias && uno(dias, "día", "días")].filter(Boolean) as string[];
    return partes.length > 1 ? `${partes.slice(0, -1).join(", ")} y ${partes.at(-1)}` : partes[0] ?? "";
};

/**
 * Finiquito con cada pago por separado y la base que le corresponde (src/lib/chile/finiquito.ts). Las fechas parten del
 * día que manda el servidor: con el reloj del navegador, el HTML y la página no calzarían.
 */
export function CalculadoraFiniquito() {
    const hoy = useHoy(), ind = useIndicadores();
    const uf = ind?.ufMesPasado ?? ind?.uf ?? REFERENCIA_INDICADORES.uf;
    const ejemplo = useMemo(() => ({
        causal: "empresa" as Causal, inicio: `${Number(hoy.slice(0, 4)) - 4}-05-02`, termino: hoy, sueldo: 900_000 as number | null, gratificacion: 200_000 as number | null,
        noImponible: 80_000 as number | null, variable: null as number | null, avisoPrevio: false, vacaciones: null as number | null, pagarMes: true, cesantia: null as number | null,
    }), [hoy]);
    const [d, setD] = useState(ejemplo);
    const poner = <K extends keyof typeof d>(k: K) => (v: (typeof d)[K]) => setD((x) => ({ ...x, [k]: v }));
    const { copiado, fallo, copiar } = useCopiarHerramienta(SLUG);

    const inicioMin = d.causal === "obra" ? OBRA_MIN : INICIO_MIN;
    const error = !fechaValida(d.inicio) || !fechaValida(d.termino) ? "Elige las dos fechas del contrato."
        : d.termino < d.inicio ? "El último día trabajado no puede ser anterior al primero."
        : d.termino < TERMINO_MIN || d.termino > TERMINO_MAX ? `El último día tiene que estar entre ${fechaCL(TERMINO_MIN)} y ${fechaCL(TERMINO_MAX)}.`
        : d.inicio < inicioMin ? (d.causal === "obra" ? "Los contratos por obra firmados antes de 2022 tienen una tasa menor por mes: esta calculadora cubre los de 2022 en adelante." : "Los contratos anteriores al 14 de agosto de 1981 no tienen tope de años: ese caso no está cubierto.")
        : !d.sueldo ? "Escribe el sueldo base mensual." : null;
    const r = useMemo(() => error ? null : calcularFiniquito({
        inicio: d.inicio, termino: d.termino, causal: d.causal, sueldo: d.sueldo!, gratificacion: d.gratificacion ?? 0, noImponible: d.noImponible ?? 0, variable: d.variable ?? 0,
        avisoPrevio: d.avisoPrevio, vacacionesPendientes: Math.min(d.vacaciones ?? 0, 60), pagarMes: d.pagarMes, seguroCesantia: d.causal === "empresa" ? d.cesantia ?? 0 : 0, uf: uf.valor,
    }), [d, error, uf.valor]);

    const filas = !r ? [] : [
        r.porAnios ? { clave: "anios", rotulo: "Años de servicio", valor: r.porAnios, detalle: `${uno(r.anios, "mes", "meses")} de ${pesos(r.baseIndemnizacion)}${r.anios === TOPE_ANIOS ? ", el máximo legal" : ""}` } : null,
        r.porAviso ? { clave: "aviso", rotulo: "Aviso previo", valor: r.porAviso, detalle: "un mes, porque no avisaron con treinta días" } : null,
        r.porObra ? { clave: "obra", rotulo: "Término de obra", valor: r.porObra, detalle: `${uno(r.diasObra, "día", "días")} de ${pesos(Math.round(r.baseIndemnizacion / 30))}` } : null,
        { clave: "vacaciones", rotulo: "Vacaciones que no tomaste", valor: r.porFeriado, detalle: r.feriado.habiles ? `${uno(r.feriado.habiles, "día hábil", "días hábiles")}, que son ${uno(r.feriado.corridos, "día corrido", "días corridos")} hasta el ${fechaCL(r.feriado.hasta)}` : "ningún día pendiente" },
        r.porMes ? { clave: "mes", rotulo: "Días trabajados del mes", valor: r.porMes, detalle: `${uno(r.diasMes, "día", "días")}, en bruto: aquí sí se descuentan AFP y salud` } : null,
        r.descuentoCesantia ? { clave: "cesantia", rotulo: "Aporte al seguro de cesantía", valor: -r.descuentoCesantia, detalle: "lo puso el empleador y puede descontarlo" } : null,
    ].filter((f) => f !== null);
    const signo = (n: number) => (n < 0 ? `−${pesos(-n)}` : pesos(n));
    const detalle = r ? [
        `Finiquito estimado: ${pesos(r.total)}`, `Contrato del ${fechaCL(d.inicio)} al ${fechaCL(d.termino)} (${enPalabras(r.tiempo)})`, `Causal: ${CAUSALES.find((c) => c.valor === d.causal)!.texto}`,
        ...filas.map((f) => `${f.rotulo}: ${signo(f.valor)} (${f.detalle})`), "Calculado en devnico.cl/herramientas/finiquito",
    ].join("\n") : "";

    const monto = (id: string, valor: number | null, alCambiar: (n: number | null) => void, chica = true) => (
        <div className="cl-prefijo"><span aria-hidden="true">$</span>
            <CampoNumero id={id} className={`cl-entrada${chica ? " cl-chica" : ""}`} valor={valor} alCambiar={alCambiar} placeholder="0" onFocus={(e) => e.currentTarget.select()} />
        </div>
    );
    const nombre = "Tu finiquito, aproximado", cifra = r ? pesos(r.total) : null;
    const entrada = (
        <>
            <LadoCabecera titulo="Tu contrato"><Accion onClick={() => setD(ejemplo)}>Volver al ejemplo</Accion></LadoCabecera>
            <Campo htmlFor="fq-causal" etiqueta="Por qué termina" ayuda="sale en la carta de aviso">
                <select id="fq-causal" className="cl-entrada" value={d.causal} onChange={(e) => poner("causal")(e.target.value as Causal)}>
                    {CAUSALES.map((c) => <option key={c.valor} value={c.valor}>{c.texto}</option>)}
                </select>
            </Campo>
            <div className="md-pareja">
                <Campo htmlFor="fq-inicio" etiqueta="Primer día">
                    <input id="fq-inicio" type="date" className="cl-entrada cl-chica" min={inicioMin} max={d.termino || undefined} value={d.inicio} onChange={(e) => poner("inicio")(e.target.value)} />
                </Campo>
                <Campo htmlFor="fq-termino" etiqueta="Último día trabajado">
                    <input id="fq-termino" type="date" className="cl-entrada cl-chica" min={TERMINO_MIN} max={TERMINO_MAX} value={d.termino} onChange={(e) => poner("termino")(e.target.value)} />
                </Campo>
            </div>
            <div className="md-pareja">
                <Campo htmlFor="fq-sueldo" etiqueta="Sueldo base mensual">{monto("fq-sueldo", d.sueldo, poner("sueldo"))}</Campo>
                <Campo htmlFor="fq-gratificacion" etiqueta="Gratificación mensual">{monto("fq-gratificacion", d.gratificacion, poner("gratificacion"))}</Campo>
            </div>
            <ResultadoJunto nombre={nombre} cifra={cifra} />
            <div className="md-pareja">
                <Campo htmlFor="fq-noimp" etiqueta="Colación y movilización">{monto("fq-noimp", d.noImponible, poner("noImponible"))}</Campo>
                <Campo htmlFor="fq-variable" etiqueta="Comisiones" ayuda="promedio de 3 meses">{monto("fq-variable", d.variable, poner("variable"))}</Campo>
            </div>
            <Campo htmlFor="fq-vacaciones" etiqueta="Vacaciones de años anteriores sin tomar" ayuda="días hábiles, 15 por año">
                <CampoNumero id="fq-vacaciones" className="cl-entrada cl-chica" decimales={2} valor={d.vacaciones} alCambiar={poner("vacaciones")} placeholder="0" />
            </Campo>
            {d.causal === "empresa" ? (
                <>
                    <Interruptor activo={d.avisoPrevio} alCambiar={poner("avisoPrevio")}>Avisaron por escrito con treinta días</Interruptor>
                    <Campo htmlFor="fq-cesantia" etiqueta="Aporte del empleador al seguro de cesantía" ayuda="sale en tu cartola de la AFC">{monto("fq-cesantia", d.cesantia, poner("cesantia"))}</Campo>
                </>
            ) : null}
            <Interruptor activo={d.pagarMes} alCambiar={poner("pagarMes")}>Falta pagar los días trabajados del último mes</Interruptor>
        </>
    );

    const j = r?.siInjustificado;
    const resultado = (
        <>
            <LadoCabecera titulo="Resultado"><Accion disabled={!r} onClick={() => void copiar(detalle, "detalle")}>{copiado === "detalle" ? "Copiado" : "Copiar detalle"}</Accion></LadoCabecera>
            {r ? (
                <>
                    <div className="md-cifra">
                        <p className="md-rotulo">{nombre}</p>
                        <p className="md-grande">{cifra}</p>
                        <p className="md-ayuda">Trabajaste {enPalabras(r.tiempo)}. Se paga dentro de 10 días hábiles desde que terminas.</p>
                    </div>
                    <dl className="cl-filas">
                        {filas.map((f) => (
                            <div key={f.clave} className={`cl-fila${f.valor < 0 ? " cl-resta" : ""}`}>
                                <dt>{f.rotulo}<small>{f.detalle}</small></dt>
                                <dd>{signo(f.valor)}
                                    <button type="button" className="cl-copiar" aria-label={`Copiar ${f.rotulo.toLowerCase()}`} onClick={() => void copiar(String(f.valor), f.clave)}><IconoCopiar hecho={copiado === f.clave} /></button></dd>
                            </div>
                        ))}
                    </dl>
                    <div className="md-seccion">
                        <h3>Con qué se calcula cada pago</h3>
                        <ul className="md-avisos">
                            {r.porAnios || r.porAviso || r.porObra ? <li>Indemnizaciones: {pesos(r.baseIndemnizacion)} al mes, con gratificación, colación y movilización{r.topada ? `, limitado a ${TOPE_UF} UF` : ""}.</li> : null}
                            <li>Vacaciones: {pesos(r.baseFeriado)} al mes. Aquí no entran la gratificación, la colación ni la movilización.</li>
                            {d.causal === "empresa" && r.tiempo.anios < 1 ? <li>Con menos de un año no hay indemnización por años de servicio.</li> : null}
                            {r.tiempo.anios > 0 && !r.tiempo.meses && r.tiempo.dias <= 1 ? <li>Cumpliste el año justo: si no tomaste las vacaciones de ese año, escribe 15 días arriba.</li> : null}
                        </ul>
                    </div>
                    {j ? (
                        <div className="md-seccion">
                            <h3>Si el despido no se justifica</h3>
                            <p className="cl-nota">Tienes 60 días hábiles para demandar. Si un juez te da la razón, los años de servicio, el aviso y un recargo del {j.recargo}&nbsp;% sumarían {pesos(j.total)}, además de las vacaciones. Con dudas, la Dirección del Trabajo orienta gratis y puedes firmar con reserva de derechos.</p>
                        </div>
                    ) : null}
                </>
            ) : <p className="cl-estado cl-mal" role="status">{error}</p>}
            {r ? <p className="sr-solo" aria-live="polite">{`Finiquito aproximado ${pesos(r.total)}.`}</p> : null}
            <p className="cl-estado cl-mal" role="status">{fallo ? "No se pudo copiar: selecciona la cifra y cópiala a mano." : ""}</p>
            <Estado partes={[
                dondeSeProcesa(SLUG),
                `Tope de ${TOPE_UF} UF con la UF del ${fechaCL(uf.fecha)} (${pesos(uf.valor, 2)})${ind?.ufMesPasado ? "" : "; la ley usa la del último día del mes anterior al pago"}`,
                <>Reglas del <a href="https://www.dt.gob.cl/legislacion/1624/articles-95516_recurso_1.pdf" rel="noopener">Código del Trabajo</a>, edición de diciembre de 2026</>,
                "No cubre trabajo de casa particular ni indemnizaciones pactadas",
            ]} />
        </>
    );
    return <MesaDos etiqueta="Calculadora de finiquito" entrada={entrada} resultado={resultado} />;
}
