"use client";

import { useMemo, useState } from "react";
import { contarHabiles, DESDE, diaSemana, feriadosDe, fechaValida, HASTA, masDias, sumarHabiles, type Feriado } from "@/lib/chile/feriados";
import { fechaCL, fechaLarga } from "@/lib/chile/indicadores";
import { descargarBlob } from "@/lib/tools/descargar";
import { CampoNumero } from "@/components/ui/CampoNumero";
import { Accion, Campo, Estado, LadoCabecera, MesaDos, Selector } from "@/components/tools/mesa/MesaDos";
import { dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import { useHoy } from "./IndicadoresContext";
import { useCopiarHerramienta } from "./comunes";
import "./chile.css";
import "./dias-habiles.css";

const SLUG = "dias-habiles";
const MAX_DIAS = 1000, MIN = `${DESDE}-01-01`, MAX = `${HASTA}-12-31`;
const uno = (n: number, singular: string, plural: string) => `${n.toLocaleString("es-CL")} ${n === 1 ? singular : plural}`;

/** Calendario iCalendar (RFC 5545) con los feriados de un año, de día completo: se abre con Google, Apple u Outlook. */
export function calendarioIcs(anio: number): string {
    const plano = (f: string) => f.replaceAll("-", "");
    return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//devnico.cl//Feriados de Chile//ES", "CALSCALE:GREGORIAN",
        ...feriadosDe(anio).flatMap((f) => ["BEGIN:VEVENT", `UID:${f.fecha}-${plano(f.fecha)}@devnico.cl`, `DTSTAMP:${anio}0101T000000Z`,
            `DTSTART;VALUE=DATE:${plano(f.fecha)}`, `DTEND;VALUE=DATE:${plano(masDias(f.fecha, 1))}`, `SUMMARY:${f.nombre}`, "TRANSP:TRANSPARENT", "END:VEVENT"]),
        "END:VCALENDAR", ""].join("\r\n");
}

/** Qué hace un feriado con la semana: alarga el fin de semana, deja un día suelto o se pierde. */
function efecto(f: Feriado): string {
    const d = diaSemana(f.fecha);
    if (d === 1 || d === 5) return "fin de semana largo";
    return d === 0 || d === 6 ? "cae en fin de semana" : d === 2 || d === 4 ? "a un día del fin de semana" : "a mitad de semana";
}

export function DiasHabiles() {
    const hoy = useHoy(), anioHoy = Number(hoy.slice(0, 4));
    const [modo, setModo] = useState<"sumar" | "contar">("sumar");
    const [desde, setDesde] = useState(hoy), [hasta, setHasta] = useState(() => masDias(hoy, 30));
    const [dias, setDias] = useState<number | null>(10), [sentido, setSentido] = useState<"despues" | "antes">("despues");
    const [semana, setSemana] = useState<"viernes" | "sabado">("viernes");
    // En diciembre lo que se busca es el año que viene.
    const [anio, setAnio] = useState(() => Math.min(HASTA, hoy.slice(5, 7) === "12" ? anioHoy + 1 : anioHoy));
    const { copiado, fallo, copiar } = useCopiarHerramienta(SLUG);

    const regla = useMemo(() => ({ sabado: semana === "sabado" }), [semana]);
    const enRango = (f: string) => fechaValida(f) && f >= MIN && f <= MAX;
    const calculo = useMemo(() => {
        if (!enRango(desde)) return { error: `Elige una fecha entre ${fechaCL(MIN)} y ${fechaCL(MAX)}.` };
        if (modo === "sumar") {
            if (dias === null) return { error: "Escribe cuántos días hábiles." };
            if (dias > MAX_DIAS) return { error: `Hasta ${MAX_DIAS.toLocaleString("es-CL")} días hábiles.` };
            const fin = sumarHabiles(desde, sentido === "antes" ? -dias : dias, regla);
            if (!enRango(fin)) return { error: `El resultado queda fuera de los años con feriados conocidos (${DESDE} a ${HASTA}).` };
            const [a, b] = fin < desde ? [fin, desde] : [desde, fin];
            return { fin, a, b, cuenta: contarHabiles(a, b, regla) };
        }
        if (!enRango(hasta)) return { error: `Elige una fecha entre ${fechaCL(MIN)} y ${fechaCL(MAX)}.` };
        const [a, b] = hasta < desde ? [hasta, desde] : [desde, hasta];
        return { fin: null, a, b, cuenta: contarHabiles(a, b, regla) };
    }, [modo, desde, hasta, dias, sentido, regla]);

    const saltados = calculo.cuenta ? Array.from({ length: Number(calculo.b.slice(0, 4)) - Number(calculo.a.slice(0, 4)) + 1 }, (_, i) => feriadosDe(Number(calculo.a.slice(0, 4)) + i)).flat()
        .filter((f) => f.fecha > calculo.a && f.fecha <= calculo.b && diaSemana(f.fecha) !== 0 && (diaSemana(f.fecha) !== 6 || regla.sabado)) : [];
    const titular = !calculo.cuenta ? "" : calculo.fin ? fechaLarga(calculo.fin) : uno(calculo.cuenta.habiles, "día hábil", "días hábiles");
    const lista = feriadosDe(anio), largos = lista.filter((f) => efecto(f) === "fin de semana largo").length;

    const entrada = (
        <>
            <LadoCabecera titulo="Tu plazo"><Accion onClick={() => { setDesde(hoy); setHasta(masDias(hoy, 30)); setDias(10); setSentido("despues"); }}>Volver a hoy</Accion></LadoCabecera>
            <Selector etiqueta="Qué quieres saber" valor={modo} alCambiar={setModo} opciones={[{ valor: "sumar", texto: "Qué fecha es" }, { valor: "contar", texto: "Cuántos días hay" }]} />
            <div className="md-pareja">
                <Campo htmlFor="dh-desde" etiqueta="Desde el" ayuda="ese día no cuenta">
                    <input id="dh-desde" type="date" className="cl-entrada cl-chica" min={MIN} max={MAX} value={desde} onChange={(e) => setDesde(e.target.value)} />
                </Campo>
                {modo === "sumar" ? (
                    <Campo htmlFor="dh-dias" etiqueta="Días hábiles"><CampoNumero id="dh-dias" className="cl-entrada cl-chica" valor={dias} alCambiar={setDias} onFocus={(e) => e.currentTarget.select()} /></Campo>
                ) : (
                    <Campo htmlFor="dh-hasta" etiqueta="Hasta el"><input id="dh-hasta" type="date" className="cl-entrada cl-chica" min={MIN} max={MAX} value={hasta} onChange={(e) => setHasta(e.target.value)} /></Campo>
                )}
            </div>
            {modo === "sumar" ? <Selector etiqueta="Hacia dónde" valor={sentido} alCambiar={setSentido} opciones={[{ valor: "despues", texto: "Hacia adelante" }, { valor: "antes", texto: "Hacia atrás" }]} /> : null}
            <Selector etiqueta="Qué días son hábiles" valor={semana} alCambiar={setSemana} opciones={[{ valor: "viernes", texto: "Lunes a viernes" }, { valor: "sabado", texto: "Lunes a sábado" }]} />
            <p className="cl-nota">{semana === "viernes" ? "Así cuentan los trámites con el Estado (Ley 19.880) y las vacaciones." : "Así cuentan los plazos de los tribunales civiles, donde el sábado es hábil."} Si tu plazo sale de un contrato o una ley, revisa cuál de las dos dice.</p>
        </>
    );
    const resultado = (
        <>
            <LadoCabecera titulo="Resultado"><Accion disabled={!titular} onClick={() => void copiar(titular, "fecha")}>{copiado === "fecha" ? "Copiado" : "Copiar"}</Accion></LadoCabecera>
            {calculo.cuenta ? (
                <>
                    <div className="md-cifra">
                        <p className="md-rotulo">{calculo.fin ? `${uno(dias!, "día hábil", "días hábiles")} ${sentido === "antes" ? "antes" : "después"} del ${fechaCL(desde)}` : `Entre el ${fechaCL(calculo.a)} y el ${fechaCL(calculo.b)}`}</p>
                        <p className="md-grande dh-fecha">{titular}</p>
                    </div>
                    <dl className="cl-filas">
                        <div className="cl-fila"><dt>Días corridos</dt><dd>{calculo.cuenta.corridos.toLocaleString("es-CL")}</dd></div>
                        <div className="cl-fila"><dt>{regla.sabado ? "Domingos" : "Sábados y domingos"}</dt><dd>{calculo.cuenta.finesDeSemana.toLocaleString("es-CL")}</dd></div>
                        <div className="cl-fila"><dt>Feriados en día de semana{saltados.length && saltados.length <= 6 ? <small>{saltados.map((f) => `${f.nombre} (${fechaCL(f.fecha).slice(0, 5)})`).join(", ")}</small> : null}</dt><dd>{calculo.cuenta.feriados.toLocaleString("es-CL")}</dd></div>
                    </dl>
                    <p className="sr-solo" aria-live="polite">{titular}</p>
                </>
            ) : <p className="cl-estado cl-mal" role="status">{calculo.error}</p>}
            <p className="cl-estado cl-mal" role="status">{fallo ? "No se pudo copiar: selecciona la fecha y cópiala a mano." : ""}</p>
            <Estado partes={[dondeSeProcesa(SLUG), `Feriados nacionales de ${DESDE} a ${HASTA}`, "No incluye los regionales: 7 de junio en Arica y Parinacota y 20 de agosto en Chillán"]} />
        </>
    );
    return (
        <>
            <MesaDos etiqueta="Calculadora de días hábiles" entrada={entrada} resultado={resultado} resultadoPrimero />
            <section className="dh-anio" aria-labelledby="dh-titulo">
                <div className="dh-cabeza">
                    <h2 id="dh-titulo">Feriados de {anio} en Chile</h2>
                    <div className="md-selector dh-anios" role="group" aria-label="Año">
                        {Array.from({ length: 4 }, (_, i) => Math.min(HASTA - 3, anioHoy) + i).map((a) => <button key={a} type="button" aria-pressed={a === anio} onClick={() => setAnio(a)}>{a}</button>)}
                    </div>
                </div>
                <p className="cl-nota">Son {lista.length} feriados nacionales y {largos} hacen fin de semana largo.</p>
                <table className="dh-tabla">
                    <caption className="sr-solo">Feriados nacionales de Chile en {anio}, con el día de la semana y si son irrenunciables</caption>
                    <thead><tr><th scope="col">Fecha</th><th scope="col">Feriado</th><th scope="col">Qué pasa</th></tr></thead>
                    <tbody>
                        {lista.map((f) => (
                            <tr key={f.fecha} data-paso={f.fecha < hoy || undefined}>
                                <th scope="row"><time dateTime={f.fecha}>{fechaLarga(f.fecha).replace(/ de \d{4}$/, "")}</time></th>
                                <td>{f.nombre}{f.irrenunciable ? <small>irrenunciable para el comercio</small> : null}</td>
                                <td data-largo={efecto(f) === "fin de semana largo" || undefined}>{efecto(f)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                <Accion onClick={() => descargarBlob(new Blob([calendarioIcs(anio)], { type: "text/calendar;charset=utf-8" }), `feriados-chile-${anio}.ics`)}>Agregar los de {anio} a mi calendario</Accion>
            </section>
        </>
    );
}
