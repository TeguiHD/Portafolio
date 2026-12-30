"use client";

import { useMemo, useState } from "react";
import { calcularCredito, type ResultadoCredito } from "@/lib/chile/hipotecario";
import { fechaCL, pesos } from "@/lib/chile/indicadores";
import { REFERENCIA_INDICADORES } from "@/lib/chile/parametros";
import { CampoNumero } from "@/components/ui/CampoNumero";
import { Interruptor } from "@/components/tools/mesa/Interruptor";
import { Accion, Campo, Estado, LadoCabecera, MesaDos, ResultadoJunto, Selector } from "@/components/tools/mesa/MesaDos";
import { dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import { useIndicadores } from "./IndicadoresContext";
import { useCopiarHerramienta } from "./comunes";
import "./chile.css";
import "@/components/tools/documentos/documentos.css";

const SLUG = "credito-hipotecario", PLAZOS = ["15", "20", "25", "30"] as const;
const uf = (n: number, d = 2) => `${n.toLocaleString("es-CL", { minimumFractionDigits: d, maximumFractionDigits: d })} UF`;
const tiempo = (m: number) => { const a = Math.floor(m / 12), r = m % 12; return [a ? `${a} ${a === 1 ? "año" : "años"}` : "", r ? `${r} ${r === 1 ? "mes" : "meses"}` : ""].filter(Boolean).join(" y ") || "0 meses"; };

/** El saldo que queda, año a año. Punteado: cómo iría sin pagar de más. */
function Saldo({ r, base, anios }: { r: ResultadoCredito; base: ResultadoCredito; anios: number }) {
    const W = 600, H = 200, punto = (anio: number, saldo: number) => `${((anio / anios) * W).toFixed(1)},${(H - (saldo / r.monto) * H).toFixed(1)}`;
    const linea = (x: ResultadoCredito) => [punto(0, x.monto), ...x.tabla.map((t, i) => punto(i === x.tabla.length - 1 ? x.meses / 12 : t.anio, t.saldo))].join(" "), mitad = r.tabla.find((t) => t.saldo <= r.monto / 2);
    return (
        <figure className="ch-grafico">
            <figcaption>{mitad ? `En el año ${mitad.anio} ya pagaste la mitad de la deuda` : "Lo que vas debiendo"}</figcaption>
            <svg viewBox={`0 -4 ${W} ${H + 8}`} role="img" aria-label={`El saldo baja de ${uf(r.monto, 0)} a cero en ${tiempo(r.meses)}.`} preserveAspectRatio="none">
                <polygon className="ch-area" points={`0,${H} ${linea(r)} ${((r.meses / 12 / anios) * W).toFixed(1)},${H}`} />
                {base.meses !== r.meses ? <polyline className="ch-base" points={linea(base)} /> : null}
                <polyline className="ch-linea" points={linea(r)} />
            </svg>
            <div className="ch-eje" aria-hidden="true"><span>Hoy</span><span>Año {Math.round(anios / 2)}</span><span>Año {anios}</span></div>
        </figure>
    );
}

export function CreditoHipotecario() {
    const ind = useIndicadores(), valorUf = ind?.uf ?? REFERENCIA_INDICADORES.uf, { copiado, copiar } = useCopiarHerramienta(SLUG);
    const [d, setD] = useState({ valor: 3000 as number | null, pie: 20 as number | null, tasa: 4.1 as number | null, anios: "25" as (typeof PLAZOS)[number], seguros: 0.6 as number | null, extra: 0 as number | null, abono: 0 as number | null, abonoAnio: 5 as number | null });
    const [otra, setOtra] = useState<{ tasa: number | null; seguros: number | null } | null>(null), [todos, setTodos] = useState(false);
    const poner = <K extends keyof typeof d>(k: K) => (v: (typeof d)[K]) => setD((x) => ({ ...x, [k]: v }));
    const anios = Number(d.anios), pieUf = ((d.valor ?? 0) * Math.min(100, d.pie ?? 0)) / 100;
    const error = !d.valor ? "Escribe el valor de la vivienda en UF." : (d.pie ?? 0) >= 100 ? "Con ese pie no hace falta un crédito." : (d.tasa ?? 0) > 30 ? "La tasa anual no puede pasar de 30 %." : d.tasa === null ? "Escribe la tasa anual que te ofrecen." : null;
    const { r, base, b } = useMemo(() => {
        const c = { valor: d.valor ?? 0, pie: pieUf, tasa: Math.min(30, d.tasa ?? 0), anios, seguros: d.seguros ?? 0 };
        return { base: calcularCredito(c), r: calcularCredito({ ...c, extra: d.extra ?? 0, abono: d.abono ?? 0, abonoAnio: Math.min(anios, Math.max(1, d.abonoAnio ?? 1)) }), b: otra ? calcularCredito({ ...c, tasa: Math.min(30, otra.tasa ?? 0), seguros: otra.seguros ?? 0 }) : null };
    }, [d, pieUf, anios, otra]);
    const clp = (n: number) => pesos(Math.round(n * valorUf.valor)), ahorro = base.total - r.total, dif = b ? b.dividendo - base.dividendo : 0;
    const resumen = () => [`Crédito de ${uf(r.monto, 0)} a ${anios} años, tasa ${d.tasa?.toLocaleString("es-CL")} % anual`, `Dividendo: ${uf(r.dividendo)} (${clp(r.dividendo)}), con seguros`, `Total a pagar: ${uf(r.total, 0)}, de los que ${uf(r.intereses, 0)} son intereses`, `UF del ${fechaCL(valorUf.fecha)}: ${pesos(valorUf.valor, 2)}`].join("\n");

    const nombre = `${uf(r.dividendo)} al mes, con seguros`, cifra = error ? null : clp(r.dividendo);

    const entrada = (
        <>
            <LadoCabecera titulo="La vivienda y el crédito" />
            <div className="md-pareja">
                <Campo etiqueta="Valor de la vivienda" ayuda="en UF" htmlFor="ch-valor"><CampoNumero id="ch-valor" className="cl-entrada" valor={d.valor} alCambiar={poner("valor")} decimales={2} /></Campo>
                <Campo etiqueta="Pie" ayuda="en %" htmlFor="ch-pie"><CampoNumero id="ch-pie" className="cl-entrada" valor={d.pie} alCambiar={poner("pie")} decimales={2} /></Campo>
            </div>
            <ResultadoJunto nombre={nombre} cifra={cifra} />
            <Selector etiqueta="Plazo, en años" valor={d.anios} alCambiar={poner("anios")} opciones={PLAZOS.map((p) => ({ valor: p, texto: p }))} />
            <div className="md-pareja">
                <Campo etiqueta="Tasa anual" ayuda="UF + %" htmlFor="ch-tasa"><CampoNumero id="ch-tasa" className="cl-entrada" valor={d.tasa} alCambiar={poner("tasa")} decimales={2} /></Campo>
                <Campo etiqueta="Seguros" ayuda="UF al mes" htmlFor="ch-seguros"><CampoNumero id="ch-seguros" className="cl-entrada" valor={d.seguros} alCambiar={poner("seguros")} decimales={3} /></Campo>
            </div>
            <p className="cl-nota">La tasa de partida es el promedio del Banco Central en octubre de 2026 (4,1&nbsp;%). Los seguros de desgravamen, incendio y sismo vienen en la cotización de cada banco: cámbialos por los tuyos.</p>
            <LadoCabecera titulo="Si pagas de más" />
            <div className="md-pareja">
                <Campo etiqueta="Cada mes" ayuda="UF" htmlFor="ch-extra"><CampoNumero id="ch-extra" className="cl-entrada" valor={d.extra} alCambiar={poner("extra")} decimales={2} /></Campo>
                <Campo etiqueta="Una sola vez" ayuda="UF" htmlFor="ch-abono"><CampoNumero id="ch-abono" className="cl-entrada" valor={d.abono} alCambiar={poner("abono")} decimales={2} /></Campo>
                {d.abono ? <Campo etiqueta="Al terminar el año" htmlFor="ch-abono-anio"><CampoNumero id="ch-abono-anio" className="cl-entrada" valor={d.abonoAnio} alCambiar={poner("abonoAnio")} /></Campo> : null}
            </div>
            <Interruptor activo={!!otra} alCambiar={(v) => setOtra(v ? { tasa: Math.max(0, (d.tasa ?? 4) - 0.3), seguros: d.seguros } : null)}>Comparar con otra oferta</Interruptor>
            {otra ? <div className="md-pareja"><Campo etiqueta="Tasa de la otra" ayuda="UF + %" htmlFor="ch-tasa2"><CampoNumero id="ch-tasa2" className="cl-entrada" valor={otra.tasa} alCambiar={(tasa) => setOtra({ ...otra, tasa })} decimales={2} /></Campo><Campo etiqueta="Seguros de la otra" ayuda="UF al mes" htmlFor="ch-seg2"><CampoNumero id="ch-seg2" className="cl-entrada" valor={otra.seguros} alCambiar={(seguros) => setOtra({ ...otra, seguros })} decimales={3} /></Campo></div> : null}
        </>
    );
    const resultado = error ? <><LadoCabecera titulo="Tu dividendo" /><p className="cl-estado cl-mal" role="status">{error}</p><Estado partes={[dondeSeProcesa(SLUG)]} /></> : (
        <>
            <LadoCabecera titulo="Tu dividendo"><Accion onClick={() => void copiar(resumen(), "resumen")}>{copiado === "resumen" ? "Copiado" : "Copiar resumen"}</Accion></LadoCabecera>
            <div className="md-cifra" aria-live="polite"><p className="md-rotulo">{nombre}</p><p className="md-grande">{cifra}</p><p className="md-ayuda">Los bancos suelen pedir un sueldo de unas cuatro veces eso: {clp(r.dividendo * 4)}</p></div>
            <dl className="cl-filas">
                <div className="cl-fila"><dt>Pides al banco</dt><dd>{uf(r.monto, 0)}</dd></div>
                <div className="cl-fila"><dt>Pie que tienes que tener<small>Además de tasación, notaría e impuestos</small></dt><dd>{clp(pieUf)}</dd></div>
                <div className="cl-fila"><dt>Intereses en total</dt><dd>{uf(r.intereses, 0)}</dd></div>
                <div className="cl-fila"><dt>Seguros en total</dt><dd>{uf(r.seguros, 0)}</dd></div>
                <div className="cl-fila cl-total"><dt>Terminas pagando<small>{(r.total / r.monto).toLocaleString("es-CL", { maximumFractionDigits: 2 })}&nbsp;UF por cada UF que pides</small></dt><dd>{uf(r.total, 0)}</dd></div>
            </dl>
            {r.meses < base.meses ? <p className="cl-estado cl-ok">Pagando de más terminas {tiempo(base.meses - r.meses)} antes y ahorras {uf(ahorro, 0)} ({clp(ahorro)}).</p> : null}
            {b ? <p className="cl-estado">{Math.abs(dif) < 0.005 ? "Las dos ofertas cuestan lo mismo." : `La otra oferta es ${clp(Math.abs(dif))} ${dif < 0 ? "más barata" : "más cara"} al mes: ${uf(Math.abs(b.total - base.total), 0)} ${dif < 0 ? "menos" : "más"} en ${anios} años.`}</p> : null}
            <Saldo r={r} base={base} anios={anios} />
            <table className="ch-tabla">
                <caption className="sr-only">Lo que se paga cada año, en UF</caption>
                <thead><tr><th scope="col">Año</th><th scope="col">Interés</th><th scope="col">Deuda pagada</th><th scope="col">Saldo</th></tr></thead>
                <tbody>{(todos ? r.tabla : r.tabla.slice(0, 5)).map((t) => <tr key={t.anio}><td>{t.anio}</td><td>{uf(t.interes, 1).slice(0, -3)}</td><td>{uf(t.capital, 1).slice(0, -3)}</td><td>{uf(t.saldo, 0).slice(0, -3)}</td></tr>)}</tbody>
            </table>
            {r.tabla.length > 5 ? <div className="md-fila-acciones"><Accion aria-expanded={todos} onClick={() => setTodos(!todos)}>{todos ? "Ver menos" : `Ver los ${r.tabla.length} años`}</Accion></div> : null}
            <p className="cl-nota">Prepagar tiene un costo: según la <a href="https://www.cmfchile.cl/educa/621/w3-article-27382.html" target="_blank" rel="noopener noreferrer">CMF</a>, entre un mes y un mes y medio de intereses sobre lo que adelantas. Si el abono es de menos del 10&nbsp;% de la deuda, <a href="https://www.cmfchile.cl/educa/600/w3-article-27379.html" target="_blank" rel="noopener noreferrer">necesitas que el banco esté de acuerdo</a>.</p>
            <Estado partes={[`UF del ${fechaCL(valorUf.fecha)}: ${pesos(valorUf.valor, 2)}`, "La tasa mensual es la anual dividida en doce", dondeSeProcesa(SLUG)]} />
        </>
    );
    return <MesaDos etiqueta="Crédito hipotecario" entrada={entrada} resultado={resultado} />;
}
