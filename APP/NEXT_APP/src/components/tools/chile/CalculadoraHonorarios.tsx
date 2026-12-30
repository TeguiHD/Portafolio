"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { brutoDesdeLiquido, liquidoDesdeBruto } from "@/lib/chile/honorarios";
import { RETENCION_HONORARIOS, FUENTE_RETENCION } from "@/lib/chile/parametros";
import { pesos } from "@/lib/chile/indicadores";
import { CampoNumero } from "@/components/ui/CampoNumero";
import { IconoCopiar, useCopiarHerramienta } from "./comunes";
import { Accion, Campo, Estado, LadoCabecera, MesaDos, ResultadoJunto, Selector } from "@/components/tools/mesa/MesaDos";
import { BarraReparto } from "@/components/tools/mesa/BarraReparto";
import { dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import { anioDe } from "@/modules/temporadas/calendario";
import "./chile.css";

type Sentido = "bruto" | "liquido";
const SLUG = "boleta-honorarios";
const ANIOS = Object.keys(RETENCION_HONORARIOS).map(Number).sort((a, b) => a - b);

/** El monto con que abre y al que vuelve «Volver al ejemplo». */
const EJEMPLO_MONTO = 500000;
const tasaTexto = (t: number) => `${(t * 100).toLocaleString("es-CL", { maximumFractionDigits: 2 })} %`;

/** El año de la boleta con que abre: el de hoy en Chile, si hay tasa para él; si no, el último con tasa. */
const anioConTasa = (a: number) => (ANIOS.includes(a) ? a : ANIOS[ANIOS.length - 1]!);

/**
 * Boleta de honorarios: del bruto al líquido o del líquido que quieres recibir al bruto que debes cobrar.
 * `anioServidor`: la página es estática y se generó al compilar; si el navegador eligiera su año al pintar, el 1 de enero
 * no coincidiría con el HTML y React volvería a pintar la página entera. Se parte con el del servidor y se corrige al
 * montar (si quien la usa no eligió otro año todavía).
 */
export function CalculadoraHonorarios({ anioServidor }: { anioServidor: number }) {
    const [anioDeFabrica, setAnioDeFabrica] = useState(() => anioConTasa(anioServidor));
    const [anio, setAnio] = useState(anioDeFabrica);
    const elegido = useRef(false);
    useEffect(() => {
        const hoy = anioConTasa(anioDe());
        setAnioDeFabrica(hoy);
        if (!elegido.current) setAnio(hoy);
    }, []);
    const [sentido, setSentido] = useState<Sentido>("bruto");
    const [monto, setMonto] = useState<number | null>(EJEMPLO_MONTO);
    const { copiado, fallo, copiar } = useCopiarHerramienta(SLUG);
    const tasa = RETENCION_HONORARIOS[anio]!;
    const n = monto;
    const r = useMemo(() => (n === null || n <= 0 ? null : sentido === "bruto" ? liquidoDesdeBruto(n, tasa) : brutoDesdeLiquido(n, tasa)), [n, sentido, tasa]);

    const fila = (clave: string, rotulo: string, valor: number, extra = "") => (
        <div className={`cl-fila${extra}`}>
            <dt>{rotulo}</dt>
            <dd>{pesos(valor)}<button type="button" className="cl-copiar" aria-label={`Copiar ${rotulo.toLowerCase()}`} onClick={() => void copiar(String(valor), clave)}><IconoCopiar hecho={copiado === clave} /></button></dd>
        </div>
    );
    const volverAlEjemplo = () => { setSentido("bruto"); setMonto(EJEMPLO_MONTO); setAnio(anioDeFabrica); };

    const nombre = sentido === "bruto" ? "Líquido que recibes" : "Bruto que debes cobrar", cifra = r ? pesos(sentido === "bruto" ? r.liquido : r.bruto) : null;

    const entrada = (
        <>
            <LadoCabecera titulo="Tu boleta"><Accion onClick={volverAlEjemplo}>Volver al ejemplo</Accion></LadoCabecera>
            <Selector etiqueta="Calculo desde" valor={sentido} alCambiar={setSentido}
                opciones={[{ valor: "bruto", texto: "Tengo el bruto" }, { valor: "liquido", texto: "Quiero recibir" }]} />
            <Campo htmlFor="hon-monto" etiqueta={sentido === "bruto" ? "Monto bruto de la boleta" : "Monto líquido que quieres recibir"}>
                <div className="cl-prefijo"><span aria-hidden="true">$</span>
                    <CampoNumero id="hon-monto" className="cl-entrada" valor={monto} alCambiar={setMonto} onFocus={(e) => e.currentTarget.select()} />
                </div>
            </Campo>
            <ResultadoJunto nombre={nombre} cifra={cifra} />
            <Campo htmlFor="hon-anio" etiqueta="Año de la boleta">
                <select id="hon-anio" className="cl-entrada" value={anio} onChange={(e) => { elegido.current = true; setAnio(Number(e.target.value)); }}>
                    {ANIOS.map((a) => <option key={a} value={a}>{a}, retención {tasaTexto(RETENCION_HONORARIOS[a]!)}</option>)}
                </select>
            </Campo>
            <p className="cl-nota">Si la boleta va a una empresa, ella retiene ese monto y lo paga al SII; si va a una persona, la pagas tú. En la Operación Renta de abril la retención se usa para tus cotizaciones de salud y pensión y para tu impuesto.</p>
        </>
    );

    const resultado = (
        <>
            <LadoCabecera titulo="Resultado" />
            {r ? (
                <>
                    <div className="md-cifra">
                        <p className="md-rotulo">{nombre}</p>
                        <p className="md-grande">{cifra}</p>
                    </div>
                    <BarraReparto total={r.bruto} principal="liquido" partes={[
                        { clave: "liquido", nombre: "líquido", valor: r.liquido },
                        { clave: "retencion", nombre: "retención", valor: r.retencion },
                    ]} />
                    <dl className="cl-filas">
                        {fila("bruto", "Bruto de la boleta", r.bruto, sentido === "liquido" ? " cl-total" : "")}
                        {fila("retencion", `Retención (${tasaTexto(tasa)})`, r.retencion, " cl-resta")}
                        {fila("liquido", "Líquido que recibes", r.liquido, sentido === "bruto" ? " cl-total" : "")}
                    </dl>
                </>
            ) : <p className="cl-estado cl-mal" role="status">{monto !== null ? "Escribe un monto en pesos, por ejemplo 500.000." : "Escribe un monto para calcular."}</p>}
            {r ? <p className="sr-solo" aria-live="polite">{`Bruto ${pesos(r.bruto)}, retención ${pesos(r.retencion)}, líquido ${pesos(r.liquido)}.`}</p> : null}
            <p className="cl-estado cl-mal" role="status">{fallo ? "No se pudo copiar: selecciona la cifra y cópiala a mano." : ""}</p>
            <Estado partes={[
                dondeSeProcesa(SLUG),
                `Fuente: ${FUENTE_RETENCION}`,
            ]} />
        </>
    );

    return <MesaDos etiqueta="Calculadora de boleta de honorarios" entrada={entrada} resultado={resultado} />;
}
