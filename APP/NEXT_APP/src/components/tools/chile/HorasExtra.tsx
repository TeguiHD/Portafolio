"use client";

import { useMemo, useState } from "react";
import { calcularHoras, DIAS_DESCANSO_MAX, horasDeLaSemana, INGRESO_MINIMO, jornadaMaxima, JORNADAS, minutosDelDia, type Dia } from "@/lib/chile/horas-extra";
import { fechaCL, pesos } from "@/lib/chile/indicadores";
import { CampoNumero } from "@/components/ui/CampoNumero";
import { Accion, Campo, Estado, LadoCabecera, MesaDos, ResultadoJunto, Selector } from "@/components/tools/mesa/MesaDos";
import { Interruptor } from "@/components/tools/mesa/Interruptor";
import { dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import { useHoy } from "./IndicadoresContext";
import { IconoCopiar, useCopiarHerramienta } from "./comunes";
import "./chile.css";
import "./horas-extra.css";

const SLUG = "horas-extra";
const NOMBRES = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const HORARIO: Dia = { entrada: "09:00", salida: "18:30" };
type Modo = "horas" | "horario";
interface Datos {
    modo: Modo; desde: string; sueldo: number | null; jornada: number | null; horas: number | null; comercio: boolean; horasDomingo: number | null; recargo: number | null;
    colacion: number | null; dias: (Dia | null)[]; semanas: number[];
}

const cifra = (n: number, decimales = 2) => n.toLocaleString("es-CL", { maximumFractionDigits: decimales });
const uno = (n: number, singular: string, plural: string) => `${cifra(n, 1)} ${Number(n.toFixed(1)) === 1 ? singular : plural}`;
/** 630 → «10 h 30 min». */
const enHoras = (minutos: number) => { const h = Math.floor(minutos / 60), m = Math.round(minutos % 60); return [h || !m ? `${h} h` : "", m ? `${m} min` : ""].filter(Boolean).join(" "); };

/** Horas extra: cuánto vale cada una, con las que ya contaste o con tu horario (src/lib/chile/horas-extra.ts). */
export function HorasExtra() {
    const hoy = useHoy(), vigente = JORNADAS.findLast((j) => hoy >= j.desde)!;
    const ejemplo = useMemo<Datos>(() => ({
        modo: "horas", desde: vigente.desde, sueldo: 800_000, jornada: vigente.horas, horas: 10, comercio: false, horasDomingo: null, recargo: 50,
        colacion: 30, dias: [HORARIO, HORARIO, HORARIO, HORARIO, HORARIO, null, null], semanas: [],
    }), [vigente]);
    const [d, setD] = useState(ejemplo);
    const poner = <K extends keyof Datos>(k: K) => (v: Datos[K]) => setD((x) => ({ ...x, [k]: v }));
    const { copiado, fallo, copiar } = useCopiarHerramienta(SLUG);

    // Un día del período elegido: para el actual, hoy (así se compara con el ingreso mínimo que rige).
    const fecha = d.desde === vigente.desde ? hoy : d.desde, maxima = jornadaMaxima(fecha), jornada = Math.min(d.jornada ?? 0, maxima);
    const semana = horasDeLaSemana(d.dias, d.colacion ?? 0, jornada), minutos = semana.extra + d.semanas.reduce((s, m) => s + m, 0);
    const horas = d.modo === "horario" ? minutos / 60 : d.horas ?? 0, domingo = d.comercio && d.modo === "horas" ? d.horasDomingo ?? 0 : 0;
    const error = !d.sueldo ? "Escribe tu sueldo base mensual." : !d.jornada ? "Escribe cuántas horas a la semana dice tu contrato." : null;
    const r = error ? null : calcularHoras({ sueldo: d.sueldo!, jornada: d.jornada!, horas, horasDomingo: domingo, recargo: (d.recargo ?? 0) / 100, fecha });
    const pct = r ? cifra(r.recargo * 100, 1) : "50", total = d.modo === "horario" ? enHoras(minutos) : uno(horas + domingo, "hora", "horas");

    const periodos = JORNADAS.slice(1).filter((j) => j.desde <= hoy).reverse();
    const formula = r ? `${pesos(r.base)} ÷ 30 × 28 ÷ ${cifra(4 * r.jornada)} = ${pesos(Math.round(r.hora))}` : "";
    const detalle = r ? [
        `Horas extra: ${pesos(r.total)} brutos por ${total}`, `Sueldo base: ${pesos(r.base)}${r.baseMinima ? " (ingreso mínimo)" : ""}, jornada de ${cifra(r.jornada)} horas a la semana`,
        `Hora normal: ${formula}`, `Hora extra: ${pesos(Math.round(r.extra))} (${pct} % más)`, domingo ? `Hora extra en domingo: ${pesos(Math.round(r.extraDomingo))}` : "", "Calculado en devnico.cl/herramientas/horas-extra",
    ].filter(Boolean).join("\n") : "";

    const cambiarDia = (i: number, dia: Dia | null) => poner("dias")(d.dias.map((x, k) => (k === i ? dia : x)));
    const horario = (
        <>
            <fieldset className="hx-semana">
                <legend className="md-etiqueta">Tu semana<small>marca los días que trabajaste</small></legend>
                {NOMBRES.map((nombre, i) => {
                    const dia = d.dias[i] ?? null, m = dia ? minutosDelDia(dia, d.colacion ?? 0) : null;
                    return (
                        <div key={nombre} className="hx-dia" data-libre={!dia || undefined}>
                            <label className="hx-nombre"><input type="checkbox" checked={!!dia} onChange={(e) => cambiarDia(i, e.target.checked ? d.dias.find((x) => x) ?? HORARIO : null)} />{nombre}</label>
                            {dia ? (
                                <>
                                    <input type="time" className="cl-entrada cl-chica" aria-label={`Entrada del ${nombre.toLowerCase()}`} value={dia.entrada} onChange={(e) => cambiarDia(i, { ...dia, entrada: e.target.value })} />
                                    <input type="time" className="cl-entrada cl-chica" aria-label={`Salida del ${nombre.toLowerCase()}`} value={dia.salida} onChange={(e) => cambiarDia(i, { ...dia, salida: e.target.value })} />
                                    <output>{m === null ? "Falta la hora" : enHoras(m)}</output>
                                </>
                            ) : <span className="hx-libre">Libre</span>}
                        </div>
                    );
                })}
            </fieldset>
            <Campo htmlFor="hx-colacion" etiqueta="Colación" ayuda="minutos por día que no cuentan como jornada">
                <CampoNumero id="hx-colacion" className="cl-entrada cl-chica" valor={d.colacion} alCambiar={poner("colacion")} placeholder="0" />
            </Campo>
            <div className="hx-suma">
                <p>Esta semana: <b>{enHoras(semana.trabajados)}</b>, <b>{enHoras(semana.extra)}</b> extra.</p>
                <Accion disabled={!semana.extra} onClick={() => poner("semanas")([...d.semanas, semana.extra])}>Guardar y anotar otra semana</Accion>
            </div>
            {d.semanas.length ? (
                <ul className="hx-semanas" aria-label="Semanas guardadas">
                    {d.semanas.map((m, i) => <li key={i}><span>Semana {i + 1}: {enHoras(m)}</span><button type="button" className="md-accion" aria-label={`Quitar la semana ${i + 1}`} onClick={() => poner("semanas")(d.semanas.filter((_, k) => k !== i))}>Quitar</button></li>)}
                </ul>
            ) : null}
        </>
    );

    const rotulo = "Te corresponden", monto = r ? pesos(r.total) : null;

    const entrada = (
        <>
            <LadoCabecera titulo="Tu sueldo y tus horas"><Accion onClick={() => setD(ejemplo)}>Volver al ejemplo</Accion></LadoCabecera>
            <div className="md-pareja">
                <Campo htmlFor="hx-sueldo" etiqueta="Sueldo base mensual" ayuda="sin bonos ni colación">
                    <div className="cl-prefijo"><span aria-hidden="true">$</span><CampoNumero id="hx-sueldo" className="cl-entrada" valor={d.sueldo} alCambiar={poner("sueldo")} onFocus={(e) => e.currentTarget.select()} /></div>
                </Campo>
                <Campo htmlFor="hx-jornada" etiqueta="Horas a la semana" ayuda="las de tu contrato">
                    <CampoNumero id="hx-jornada" className="cl-entrada" decimales={1} valor={d.jornada} alCambiar={poner("jornada")} onFocus={(e) => e.currentTarget.select()} />
                </Campo>
            </div>
            <ResultadoJunto nombre={rotulo} cifra={monto} />
            <Selector etiqueta="Tus horas extra" valor={d.modo} alCambiar={poner("modo")} opciones={[{ valor: "horas", texto: "Sé cuántas hice" }, { valor: "horario", texto: "Contarlas con mi horario" }]} />
            {d.modo === "horario" ? horario : (
                <>
                    <Campo htmlFor="hx-horas" etiqueta="Horas extra del mes" ayuda="media hora es 0,5">
                        <CampoNumero id="hx-horas" className="cl-entrada" decimales={2} valor={d.horas} alCambiar={poner("horas")} placeholder="0" onFocus={(e) => e.currentTarget.select()} />
                    </Campo>
                    <Interruptor activo={d.comercio} alCambiar={poner("comercio")}>Trabajo en el comercio e hice horas extra en domingo</Interruptor>
                    {d.comercio ? (
                        <Campo htmlFor="hx-domingo" etiqueta="De domingo, aparte de las anteriores">
                            <CampoNumero id="hx-domingo" className="cl-entrada" decimales={2} valor={d.horasDomingo} alCambiar={poner("horasDomingo")} placeholder="0" />
                        </Campo>
                    ) : null}
                </>
            )}
            <div className="md-pareja">
                <Campo htmlFor="hx-recargo" etiqueta="Recargo" ayuda="el mínimo es 50 %">
                    <CampoNumero id="hx-recargo" className="cl-entrada cl-chica" valor={d.recargo} alCambiar={poner("recargo")} placeholder="50" />
                </Campo>
                <Campo htmlFor="hx-periodo" etiqueta="Cuándo las trabajaste">
                    <select id="hx-periodo" className="cl-entrada" value={d.desde} onChange={(e) => poner("desde")(e.target.value)}>
                        {periodos.map((j, i) => <option key={j.desde} value={j.desde}>{i ? `Antes del ${fechaCL(periodos[i - 1]!.desde)}` : `Desde el ${fechaCL(j.desde)}`}</option>)}
                    </select>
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
                        <p className="md-rotulo">{rotulo}</p>
                        <p className="md-grande">{monto}</p>
                        <p className="md-ayuda">Por {total}, antes de los descuentos de AFP, salud e impuesto.</p>
                    </div>
                    <dl className="cl-filas">
                        {[
                            { clave: "extra", rotulo: "Cada hora extra", valor: r.extra, detalle: `la hora normal más ${pct} %` },
                            domingo ? { clave: "domingo", rotulo: "Cada hora extra de domingo", valor: r.extraDomingo, detalle: "con el 30 % de domingo del comercio" } : null,
                            { clave: "normal", rotulo: "Tu hora normal", valor: r.hora, detalle: formula },
                        ].filter((f) => f !== null).map((f) => (
                            <div key={f.clave} className="cl-fila">
                                <dt>{f.rotulo}<small>{f.detalle}</small></dt>
                                <dd>{pesos(Math.round(f.valor))}<button type="button" className="cl-copiar" aria-label={`Copiar ${f.rotulo.toLowerCase()}`} onClick={() => void copiar(String(Math.round(f.valor)), f.clave)}><IconoCopiar hecho={copiado === f.clave} /></button></dd>
                            </div>
                        ))}
                    </dl>
                    {r.horasDescanso ? (
                        <div className="md-seccion">
                            <h3>Si prefieres descanso</h3>
                            <p className="cl-nota">Son {uno(r.horasDescanso, "hora", "horas")} libres, {r.descansoTopado ? `más que los ${DIAS_DESCANSO_MAX} días que se pueden cambiar en un año: el resto se paga` : `unos ${uno(r.diasDescanso, "día", "días")} de tu jornada`}. Hay que acordarlo por escrito y usarlo dentro de seis meses.</p>
                        </div>
                    ) : null}
                    <div className="md-seccion">
                        <h3>Antes de reclamar</h3>
                        <ul className="md-avisos">
                            {r.jornadaAjustada ? <li>Tu contrato dice más horas que el máximo legal de ese período: se calculó con {cifra(r.jornada)}, y lo que pase de ahí ya es hora extra.</li> : null}
                            {r.baseMinima ? <li>Tu sueldo base es menor que el ingreso mínimo que corresponde a tu jornada, así que la ley manda usar {pesos(r.base)} ({INGRESO_MINIMO.ley}).</li> : null}
                            {(d.recargo ?? 0) < 50 ? <li>El recargo no puede ser menor que 50&nbsp;%: se usó ese.</li> : null}
                            {d.modo === "horario" && semana.pasaDelDia ? <li>Son más de dos horas extra por día, el máximo que se puede pactar. Igual te las deben pagar.</li> : null}
                            <li>Sin un pacto escrito también se pagan, si tu jefatura sabía que te quedaste trabajando.</li>
                            <li>Se pagan junto con el sueldo del mes. Tienes seis meses para cobrarlas desde la fecha en que debieron pagarlas.</li>
                        </ul>
                    </div>
                    <p className="sr-solo" aria-live="polite">{`${pesos(r.total)} por ${total}. Cada hora extra vale ${pesos(Math.round(r.extra))}.`}</p>
                </>
            ) : <p className="cl-estado cl-mal" role="status">{error}</p>}
            <p className="cl-estado cl-mal" role="status">{fallo ? "No se pudo copiar: selecciona la cifra y cópiala a mano." : ""}</p>
            <Estado partes={[dondeSeProcesa(SLUG), "Fuente: Código del Trabajo, artículos 22, 32, 38 y 510"]} />
        </>
    );

    return <MesaDos etiqueta="Calculadora de horas extra" entrada={entrada} resultado={resultado} />;
}
