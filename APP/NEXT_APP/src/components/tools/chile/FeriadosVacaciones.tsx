"use client";

import { useDeferredValue, useMemo, useState, useSyncExternalStore } from "react";
import { diaSemana, diasEntre, HASTA, masDias, type Feriado } from "@/lib/chile/feriados";
import { fechaCL, fechaLarga } from "@/lib/chile/indicadores";
import { calendarioIcs, feriadosCon, finesDeSemanaLargos, mejorReparto, proximoFeriado, sandwiches, type Descanso, type Region } from "@/lib/chile/vacaciones";
import { descargarBlob } from "@/lib/tools/descargar";
import { CampoNumero } from "@/components/ui/CampoNumero";
import { Accion, Campo, Estado, LadoCabecera, MesaDos, Selector } from "@/components/tools/mesa/MesaDos";
import { Interruptor } from "@/components/tools/mesa/Interruptor";
import { dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import { useHoy } from "./IndicadoresContext";
import { useCopiarHerramienta } from "./comunes";
import "./chile.css";
import "./feriados.css";

const SLUG = "feriados", MAX_DIAS = 30;
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const REGIONES: { valor: Region; texto: string }[] = [
    { valor: "ninguna", texto: "Solo los nacionales" }, { valor: "arica", texto: "Arica y Parinacota (7 de junio)" }, { valor: "chillan", texto: "Chillán y Chillán Viejo (20 de agosto)" },
];
const uno = (n: number, singular: string, plural: string) => `${n} ${n === 1 ? singular : plural}`;
const sinAnio = (f: string) => fechaLarga(f).replace(/ de \d{4}$/, "");
/** «del lunes 13 al jueves 16 de septiembre»; si cambia el mes, los dos completos. */
const tramo = (a: string, b: string) => a === b ? `el ${sinAnio(a)}` : `del ${a.slice(0, 7) === b.slice(0, 7) ? sinAnio(a).replace(/ de \p{L}+$/u, "") : sinAnio(a)} al ${sinAnio(b)}`;
const lista = (partes: string[]) => partes.length < 2 ? partes.join("") : `${partes.slice(0, -1).join(", ")} y ${partes.at(-1)}`;

/** La fecha de hoy en Chile: la del servidor en el HTML y, ya en el navegador, la del momento (la página puede venir de la caché). */
const sinCambios = () => () => {};
const hoyEnChile = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Santiago" });

/** Qué hace un feriado con la semana: alarga el fin de semana, deja un día suelto o se pierde. */
function efecto(f: Feriado): string {
    const d = diaSemana(f.fecha);
    if (d === 1 || d === 5) return "fin de semana largo";
    return d === 0 || d === 6 ? "cae en fin de semana" : d === 2 || d === 4 ? "a un día del fin de semana" : "a mitad de semana";
}

export function FeriadosVacaciones() {
    const hoyServidor = useHoy(), hoy = useSyncExternalStore(sinCambios, hoyEnChile, () => hoyServidor), anioHoy = Number(hoyServidor.slice(0, 4));
    // En diciembre lo que se busca es el año que viene.
    const [anio, setAnio] = useState(() => Math.min(HASTA, hoyServidor.slice(5, 7) === "12" ? anioHoy + 1 : anioHoy));
    const [dias, setDias] = useState<number | null>(15), [partes, setPartes] = useState("2"), [diezSeguidos, setDiezSeguidos] = useState(true);
    const [mesDesde, setMesDesde] = useState(1), [mesHasta, setMesHasta] = useState(12), [region, setRegion] = useState<Region>("ninguna");
    const { copiado, fallo, copiar } = useCopiarHerramienta(SLUG);

    const opciones = useDeferredValue(useMemo(() => ({ anio, dias, partes: Number(partes), region, mesDesde, mesHasta, hoy, diezSeguidos }), [anio, dias, partes, region, mesDesde, mesHasta, hoy, diezSeguidos]));
    const calculo = useMemo((): { plan: Descanso[]; error?: undefined } | { plan?: undefined; error: string } => {
        const o = opciones;
        if (!o.dias) return { error: "Escribe cuántos días hábiles quieres pedir." };
        if (o.dias > MAX_DIAS) return { error: `Hasta ${MAX_DIAS} días hábiles.` };
        if (o.dias < o.partes) return { error: `Con ${uno(o.dias, "día", "días")} no alcanza para ${o.partes} partes.` };
        if (o.mesHasta < o.mesDesde) return { error: "El último mes no puede ser anterior al primero." };
        const plan = mejorReparto({ ...o, dias: o.dias });
        return plan ? { plan } : { error: `En esos meses de ${o.anio} no caben ${o.dias} días hábiles${o.partes > 1 ? ` en ${o.partes} partes` : ""}. Amplía los meses o cambia el año.` };
    }, [opciones]);
    const plan = calculo.plan, total = plan?.reduce((n, d) => n + d.seguidos, 0) ?? 0;

    const { feriados, largos, sueltos } = useMemo(() => ({ feriados: feriadosCon(anio, region), largos: finesDeSemanaLargos(anio, region), sueltos: sandwiches({ anio, region, hoy: "" }) }), [anio, region]);
    const perdidos = feriados.filter((f) => efecto(f) === "cae en fin de semana").length;
    const proximo = proximoFeriado(hoy, region), faltan = diasEntre(hoy, proximo.fecha);
    const pedir = (d: Descanso) => `${tramo(d.pedir[0]!, d.pedir.at(-1)!)}`;
    const solicitud = plan ? `Hola. Quiero pedir ${uno(opciones.dias!, "día hábil", "días hábiles")} de vacaciones en ${anio}: ${lista(plan.map((d) => `${pedir(d)} (${uno(d.pedir.length, "día", "días")})`))}. ¿Me confirmas si se puede?` : "";
    const anios = Array.from({ length: 3 }, (_, i) => Math.min(HASTA - 2, anioHoy) + i);

    const elegirMes = (id: string, valor: number, alCambiar: (n: number) => void) => (
        <select id={id} className="cl-entrada" value={valor} onChange={(e) => alCambiar(Number(e.target.value))}>{MESES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select>
    );
    const entrada = (
        <>
            <LadoCabecera titulo="Tus vacaciones" />
            <Selector etiqueta="Año" valor={String(anio)} alCambiar={(a) => setAnio(Number(a))} opciones={anios.map((a) => ({ valor: String(a), texto: String(a) }))} />
            <Campo htmlFor="fe-dias" etiqueta="Días hábiles que vas a pedir" ayuda="la ley da 15 al año">
                <CampoNumero id="fe-dias" className="cl-entrada cl-chica" valor={dias} alCambiar={setDias} onFocus={(e) => e.currentTarget.select()} />
            </Campo>
            <Selector etiqueta="En cuántas partes" valor={partes} alCambiar={setPartes} opciones={["1", "2", "3", "4"].map((n) => ({ valor: n, texto: n === "1" ? "Una" : n }))} />
            <div className="md-pareja">
                <Campo htmlFor="fe-desde" etiqueta="Desde">{elegirMes("fe-desde", mesDesde, setMesDesde)}</Campo>
                <Campo htmlFor="fe-hasta" etiqueta="Hasta">{elegirMes("fe-hasta", mesHasta, setMesHasta)}</Campo>
            </div>
            <Campo htmlFor="fe-region" etiqueta="Feriados de tu región">
                <select id="fe-region" className="cl-entrada" value={region} onChange={(e) => setRegion(e.target.value as Region)}>{REGIONES.map((r) => <option key={r.valor} value={r.valor}>{r.texto}</option>)}</select>
            </Campo>
            {(dias ?? 0) >= 10 ? <Interruptor activo={diezSeguidos} alCambiar={setDiezSeguidos}>Diez días hábiles seguidos en una de las partes</Interruptor> : null}
            <p className="cl-nota">La ley pide que diez días hábiles sean seguidos; los que pasen de diez se pueden repartir si lo acuerdas con la empresa (artículo 70 del Código del Trabajo). El sábado no se descuenta.</p>
        </>
    );
    const resultado = (
        <>
            <LadoCabecera titulo="Lo que más rinde"><Accion disabled={!plan} onClick={() => void copiar(solicitud, "solicitud")}>{copiado === "solicitud" ? "Copiada" : "Copiar solicitud"}</Accion></LadoCabecera>
            {plan ? (
                <>
                    <div className="md-cifra">
                        <p className="md-rotulo">Pides {uno(opciones.dias!, "día hábil", "días hábiles")} y descansas</p>
                        <p className="md-grande">{uno(total, "día", "días")}</p>
                    </div>
                    <ol className="fe-tramos">
                        {plan.map((d) => (
                            <li key={d.desde}>
                                <p className="fe-cuando"><span>{tramo(d.desde, d.hasta)}</span> <strong>{uno(d.seguidos, "día", "días")}</strong></p>
                                <p>Pide {pedir(d)}: {uno(d.pedir.length, "día hábil", "días hábiles")}.</p>
                            </li>
                        ))}
                    </ol>
                    <div className="md-fila-acciones">
                        <Accion onClick={() => descargarBlob(new Blob([calendarioIcs(plan.map((d) => ({ desde: d.desde, hasta: d.hasta, titulo: "Vacaciones" })), anio)], { type: "text/calendar;charset=utf-8" }), `vacaciones-${anio}.ics`)}>Agregar a mi calendario</Accion>
                    </div>
                    <p className="sr-solo" aria-live="polite">{`${uno(total, "día", "días")} de descanso`}</p>
                </>
            ) : <p className="cl-estado cl-mal" role="status">{calculo.error}</p>}
            <p className="cl-estado cl-mal" role="status">{fallo ? "No se pudo copiar: selecciona las fechas y cópialas a mano." : ""}</p>
            <Estado partes={[dondeSeProcesa(SLUG), "Prueba todas las combinaciones del año", anio === anioHoy ? `Solo días después del ${fechaCL(hoy)}` : null]} />
        </>
    );
    return (
        <>
            <p className="fe-proximo">{faltan === 0 ? <>Hoy es feriado: <strong>{proximo.nombre}</strong>.</> : <>Próximo feriado: <strong>{proximo.nombre}</strong>, el {sinAnio(proximo.fecha)}. {faltan === 1 ? "Es mañana." : `Faltan ${faltan} días.`}</>} <a href="#feriados-del-anio">Ver los de {anio}</a></p>
            <MesaDos etiqueta="Planificador de vacaciones" entrada={entrada} resultado={resultado} resultadoPrimero />
            <div className="fe-anio">
                <h2 id="feriados-del-anio">Feriados de {anio} en Chile</h2>
                <p className="cl-nota">Son {feriados.length} feriados y {largos.length} fines de semana largos. {perdidos ? `${uno(perdidos, "cae", "caen")} en sábado o domingo. ` : ""}{sueltos.length ? `${sueltos.length === 1 ? "Hay un día sándwich" : `Hay ${sueltos.length} días sándwich`}: ${lista(sueltos.map((s) => sinAnio(s.pedir[0]!)))}.` : "No hay días sándwich: ninguno cae martes ni jueves."}</p>
                <Calendario anio={anio} hoy={hoy} feriados={feriados} plan={plan ?? []} />
                <table className="fe-tabla">
                    <caption className="sr-solo">Feriados de Chile en {anio}, con el día de la semana y si son irrenunciables</caption>
                    <thead><tr><th scope="col">Fecha</th><th scope="col">Feriado</th><th scope="col">Qué pasa</th></tr></thead>
                    <tbody>
                        {feriados.map((f) => (
                            <tr key={f.fecha} data-paso={f.fecha < hoy || undefined}>
                                <th scope="row"><time dateTime={f.fecha}>{sinAnio(f.fecha)}</time></th>
                                <td>{f.nombre}{f.irrenunciable ? <small>irrenunciable para el comercio</small> : null}</td>
                                <td data-largo={efecto(f) === "fin de semana largo" || undefined}>{efecto(f)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                <Accion onClick={() => descargarBlob(new Blob([calendarioIcs(feriados.map((f) => ({ desde: f.fecha, hasta: f.fecha, titulo: f.nombre })), anio)], { type: "text/calendar;charset=utf-8" }), `feriados-chile-${anio}.ics`)}>Agregar los feriados de {anio} a mi calendario</Accion>
            </div>
        </>
    );
}

/** Los doce meses con los feriados y el descanso propuesto. Es un dibujo: las mismas fechas van escritas arriba y en la tabla. */
function Calendario({ anio, hoy, feriados, plan }: { anio: number; hoy: string; feriados: Feriado[]; plan: Descanso[] }) {
    const libres = new Set(feriados.map((f) => f.fecha)), pedidos = new Set(plan.flatMap((d) => d.pedir));
    const tipo = (f: string) => pedidos.has(f) ? "pedido" : libres.has(f) ? "feriado" : plan.some((d) => f >= d.desde && f <= d.hasta) ? "descanso" : undefined;
    return (
        <>
            <ul className="fe-leyenda">
                <li><i data-t="feriado" aria-hidden="true" />Feriado</li><li><i data-t="pedido" aria-hidden="true" />Día que pides</li><li><i data-t="descanso" aria-hidden="true" />Descansas sin pedirlo</li>
            </ul>
            <div className="fe-meses" aria-hidden="true">
                {MESES.map((nombre, m) => {
                    const primero = `${anio}-${String(m + 1).padStart(2, "0")}-01`, cuantos = new Date(Date.UTC(anio, m + 1, 0)).getUTCDate(), corrido = (diaSemana(primero) + 6) % 7;
                    return (
                        <div key={nombre} className="fe-mes">
                            <p>{nombre}</p>
                            <div className="fe-dias">
                                {["l", "m", "m", "j", "v", "s", "d"].map((d, i) => <b key={i}>{d}</b>)}
                                {Array.from({ length: cuantos }, (_, i) => {
                                    const f = masDias(primero, i);
                                    return <span key={f} style={i === 0 && corrido ? { gridColumnStart: corrido + 1 } : undefined} data-t={tipo(f)} data-hoy={f === hoy || undefined}>{i + 1}</span>;
                                })}
                            </div>
                        </div>
                    );
                })}
            </div>
        </>
    );
}
