"use client";

import { useMemo, useState } from "react";
import { brutoParaLiquido, calcularSueldo, type DatosSueldo } from "@/lib/chile/sueldo";
import { AFPS, PARAMETROS_SUELDO, FUENTES_SUELDO, REFERENCIA_INDICADORES } from "@/lib/chile/parametros";
import { fechaCL, mesCL, pesos } from "@/lib/chile/indicadores";
import { useIndicadores } from "./IndicadoresContext";
import { CampoNumero } from "@/components/ui/CampoNumero";
import { textoDeNumero } from "@/lib/tools/numeros";
import { IconoCopiar, useCopiarHerramienta } from "./comunes";
import { Accion, Campo, Estado, LadoCabecera, MesaDos, ResultadoJunto, Selector } from "@/components/tools/mesa/MesaDos";
import { BarraReparto } from "@/components/tools/mesa/BarraReparto";
import { dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import "./chile.css";

type Sentido = "bruto" | "liquido";
const SLUG = "sueldo-liquido";
/** Con lo que abre la calculadora y a lo que vuelve «Volver al ejemplo». */
const EJEMPLO = { sentido: "bruto" as Sentido, monto: 1200000 as number | null, afp: AFPS[0]!.nombre, salud: "fonasa" as "fonasa" | "isapre", plan: 3.5 as number | null, contrato: "indefinido" as DatosSueldo["contrato"], noImp: null as number | null };
const porcentaje = (t: number) => `${(t * 100).toLocaleString("es-CL", { maximumFractionDigits: 2 })} %`;

/**
 * Sueldo líquido de un mes normal (sin gratificación ni horas extra), con la UF y la UTM del día que trae el servidor
 * y los parámetros vigentes con su fuente (src/lib/chile/parametros.ts). Se puede ir del bruto al líquido o al revés.
 */
export function CalculadoraSueldo() {
    const ind = useIndicadores();
    const uf = ind?.uf ?? REFERENCIA_INDICADORES.uf, utm = ind?.utm ?? REFERENCIA_INDICADORES.utm;
    const ufTopes = ind?.ufFinDeMes ?? uf;
    const p = useMemo(() => ({ ...PARAMETROS_SUELDO, uf: uf.valor, ufTopes: ufTopes.valor, utm: utm.valor }), [uf.valor, ufTopes.valor, utm.valor]);

    const [sentido, setSentido] = useState<Sentido>(EJEMPLO.sentido);
    const [monto, setMonto] = useState<number | null>(EJEMPLO.monto);
    const [afp, setAfp] = useState(EJEMPLO.afp);
    const [salud, setSalud] = useState<"fonasa" | "isapre">(EJEMPLO.salud);
    const [plan, setPlan] = useState<number | null>(EJEMPLO.plan);
    const [contrato, setContrato] = useState<DatosSueldo["contrato"]>(EJEMPLO.contrato);
    const [noImp, setNoImp] = useState<number | null>(EJEMPLO.noImp);
    const { copiado, fallo, copiar } = useCopiarHerramienta(SLUG);

    const comision = AFPS.find((a) => a.nombre === afp)!.comision;
    const n = monto, planUf = plan, extra = noImp ?? 0;
    const r = useMemo(() => {
        if (n === null || n <= 0 || (salud === "isapre" && (planUf === null || planUf <= 0))) return null;
        const datos: Omit<DatosSueldo, "bruto"> = { comisionAfp: comision, salud: salud === "isapre" ? { tipo: "isapre", planUf: planUf! } : { tipo: "fonasa" }, contrato, noImponible: extra };
        const bruto = sentido === "bruto" ? n : brutoParaLiquido(n, datos, p);
        return calcularSueldo({ ...datos, bruto }, p);
    }, [n, sentido, comision, salud, planUf, contrato, extra, p]);

    const fila = (clave: string, rotulo: string, valor: number, clase = "", detalle?: string) => (
        <div className={`cl-fila ${clase}`}>
            <dt>{rotulo}{detalle ? <small>{detalle}</small> : null}</dt>
            <dd>{clase.includes("cl-resta") && valor > 0 ? "−" : ""}{pesos(valor)}
                <button type="button" className="cl-copiar" aria-label={`Copiar ${rotulo.toLowerCase()}`} onClick={() => void copiar(String(valor), clave)}><IconoCopiar hecho={copiado === clave} /></button></dd>
        </div>
    );
    const volverAlEjemplo = () => {
        setSentido(EJEMPLO.sentido); setMonto(EJEMPLO.monto); setAfp(EJEMPLO.afp); setSalud(EJEMPLO.salud);
        setPlan(EJEMPLO.plan); setContrato(EJEMPLO.contrato); setNoImp(EJEMPLO.noImp);
    };
    const detalle = r ? [
        `Sueldo bruto: ${pesos(r.bruto)}`, `AFP ${afp}: −${pesos(r.afp)}`, `Salud: −${pesos(r.salud)}`, `Seguro de cesantía: −${pesos(r.cesantia)}`,
        `Impuesto único: −${pesos(r.impuesto)}`, ...(r.noImponible ? [`Colación y movilización: ${pesos(r.noImponible)}`] : []), `Sueldo líquido: ${pesos(r.liquido)}`,
    ].join("\n") : "";

    const nombre = sentido === "bruto" ? "Sueldo líquido" : "Sueldo bruto que necesitas", cifra = r ? pesos(sentido === "bruto" ? r.liquido : r.bruto) : null;

    const entrada = (
        <>
            <LadoCabecera titulo="Tus datos"><Accion onClick={volverAlEjemplo}>Volver al ejemplo</Accion></LadoCabecera>
            <Selector etiqueta="Calculo desde" valor={sentido} alCambiar={setSentido}
                opciones={[{ valor: "bruto", texto: "El sueldo bruto" }, { valor: "liquido", texto: "El líquido que quiero" }]} />
            <Campo htmlFor="sl-monto" etiqueta={sentido === "bruto" ? "Sueldo bruto mensual" : "Sueldo líquido que quieres"} ayuda="imponible, sin colación ni movilización">
                <div className="cl-prefijo"><span aria-hidden="true">$</span>
                    <CampoNumero id="sl-monto" className="cl-entrada" valor={monto} alCambiar={setMonto} onFocus={(e) => e.currentTarget.select()} />
                </div>
            </Campo>
            <ResultadoJunto nombre={nombre} cifra={cifra} />
            <div className="md-pareja">
                <Campo htmlFor="sl-afp" etiqueta="AFP">
                    <select id="sl-afp" className="cl-entrada" value={afp} onChange={(e) => setAfp(e.target.value)}>
                        {AFPS.map((a) => <option key={a.nombre} value={a.nombre}>{a.nombre}, comisión {porcentaje(a.comision)}</option>)}
                    </select>
                </Campo>
                <Selector etiqueta="Salud" valor={salud} alCambiar={setSalud} opciones={[{ valor: "fonasa", texto: "Fonasa (7 %)" }, { valor: "isapre", texto: "Isapre" }]} />
            </div>
            {salud === "isapre" ? (
                <Campo htmlFor="sl-plan" etiqueta="Precio de tu plan" ayuda="en UF al mes, sale en tu contrato">
                    <CampoNumero id="sl-plan" className="cl-entrada cl-chica" decimales={2} valor={plan} alCambiar={setPlan} />
                </Campo>
            ) : null}
            <div className="md-pareja">
                <Selector etiqueta="Contrato" valor={contrato} alCambiar={setContrato} opciones={[{ valor: "indefinido", texto: "Indefinido" }, { valor: "plazo", texto: "Plazo fijo u obra" }]} />
                <Campo htmlFor="sl-noimp" etiqueta="Colación y movilización" ayuda="opcional">
                    <div className="cl-prefijo"><span aria-hidden="true">$</span>
                        <CampoNumero id="sl-noimp" className="cl-entrada cl-chica" valor={noImp} alCambiar={setNoImp} placeholder="0" />
                    </div>
                </Campo>
            </div>
        </>
    );

    const resultado = (
        <>
            <LadoCabecera titulo="Resultado"><Accion disabled={!r} onClick={() => void copiar(detalle, "detalle")}>{copiado === "detalle" ? "Copiado" : "Copiar detalle"}</Accion></LadoCabecera>
            {r ? (
                <>
                    <div className="md-cifra">
                        <p className="md-rotulo">{nombre}</p>
                        <p className="md-grande">{cifra}</p>
                        <p className="md-ayuda">Un mes normal, sin gratificación, horas extra, APV ni otros descuentos de tu contrato.</p>
                    </div>
                    <BarraReparto total={r.bruto + r.noImponible} principal="liquido" partes={[
                        { clave: "liquido", nombre: "líquido", valor: r.liquido },
                        { clave: "afp", nombre: "AFP", valor: r.afp },
                        { clave: "salud", nombre: "salud", valor: r.salud },
                        { clave: "cesantia", nombre: "cesantía", valor: r.cesantia },
                        { clave: "impuesto", nombre: "impuesto", valor: r.impuesto },
                    ]} />
                    <dl className="cl-filas">
                        {fila("bruto", "Sueldo bruto", r.bruto, sentido === "liquido" ? "cl-total" : "")}
                        {fila("afp", `AFP ${afp}`, r.afp, "cl-resta", `${porcentaje(p.cotizacionAfp)} + comisión ${porcentaje(comision)}${r.imponible < r.bruto ? " sobre el tope imponible" : ""}`)}
                        {fila("salud", salud === "fonasa" ? "Salud (Fonasa)" : "Salud (Isapre)", r.salud, "cl-resta", salud === "fonasa" ? "7 %" : r.salud > Math.round(r.imponible * 0.07) ? `plan de ${textoDeNumero(plan, { decimales: 2 })} UF` : "7 % (mayor que el plan)")}
                        {fila("cesantia", "Seguro de cesantía", r.cesantia, "cl-resta", contrato === "indefinido" ? porcentaje(p.cesantiaTrabajador.indefinido) : "lo paga el empleador")}
                        {fila("impuesto", "Impuesto único", r.impuesto, "cl-resta", r.factorTramo ? `tramo del ${porcentaje(r.factorTramo)}` : "exento")}
                        {r.noImponible ? fila("noimp", "Colación y movilización", r.noImponible) : null}
                        {fila("liquido", "Sueldo líquido", r.liquido, sentido === "bruto" ? "cl-total" : "")}
                    </dl>
                </>
            ) : <p className="cl-estado cl-mal" role="status">{monto !== null ? "Escribe un monto en pesos, por ejemplo 1.200.000." : "Escribe un monto para calcular."}</p>}
            {r ? <p className="sr-solo" aria-live="polite">{`Sueldo líquido ${pesos(r.liquido)}, bruto ${pesos(r.bruto)}.`}</p> : null}
            {ind ? null : <p className="cl-estado cl-mal">Valores de referencia: la fuente del día no respondió.</p>}
            <p className="cl-estado cl-mal" role="status">{fallo ? "No se pudo copiar: selecciona la cifra y cópiala a mano." : ""}</p>
            <Estado partes={[
                dondeSeProcesa(SLUG),
                `UTM de ${mesCL(utm.fecha)} (${pesos(utm.valor)})`,
                `topes con la UF del ${fechaCL(ufTopes.fecha)} (${pesos(ufTopes.valor, 2)})${salud === "isapre" ? ` y el plan con la del ${fechaCL(uf.fecha)}` : ""}`,
                `parámetros vigentes desde ${FUENTES_SUELDO.vigencia}: ${FUENTES_SUELDO.texto}`,
            ]} />
        </>
    );

    return <MesaDos etiqueta="Calculadora de sueldo líquido" entrada={entrada} resultado={resultado} />;
}
