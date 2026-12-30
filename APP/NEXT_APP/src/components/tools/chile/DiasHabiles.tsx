"use client";

import { useMemo, useState } from "react";
import { contarHabiles, DESDE, diaSemana, feriadosDe, fechaValida, HASTA, masDias, sumarHabiles } from "@/lib/chile/feriados";
import { fechaCL, fechaLarga } from "@/lib/chile/indicadores";
import { CampoNumero } from "@/components/ui/CampoNumero";
import { Accion, Campo, Estado, LadoCabecera, MesaDos, ResultadoJunto, Selector } from "@/components/tools/mesa/MesaDos";
import { dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import { useHoy } from "./IndicadoresContext";
import { useCopiarHerramienta } from "./comunes";
import "./chile.css";
import "./dias-habiles.css";

const SLUG = "dias-habiles";
const MAX_DIAS = 1000, MIN = `${DESDE}-01-01`, MAX = `${HASTA}-12-31`;
const uno = (n: number, singular: string, plural: string) => `${n.toLocaleString("es-CL")} ${n === 1 ? singular : plural}`;

export function DiasHabiles() {
    const hoy = useHoy();
    const [modo, setModo] = useState<"sumar" | "contar">("sumar");
    const [desde, setDesde] = useState(hoy), [hasta, setHasta] = useState(() => masDias(hoy, 30));
    const [dias, setDias] = useState<number | null>(10), [sentido, setSentido] = useState<"despues" | "antes">("despues");
    const [semana, setSemana] = useState<"viernes" | "sabado">("viernes");
    // En diciembre lo que se busca es el año que viene.
    const anio = Math.min(HASTA, Number(hoy.slice(0, 4)) + (hoy.slice(5, 7) === "12" ? 1 : 0));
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
            {/* La fecha o los días se entienden solos: el nombre («10 días hábiles después del…») no cabe en la línea. */}
            <ResultadoJunto cifra={titular} />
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
            <MesaDos etiqueta="Calculadora de días hábiles" entrada={entrada} resultado={resultado} />
            <p className="dh-feriados">¿Buscas el calendario? Están todos los <a href="/herramientas/feriados" target="_blank" rel="noopener">feriados de {anio}</a>, con los fines de semana largos y las mejores fechas para tus vacaciones.</p>
        </>
    );
}
