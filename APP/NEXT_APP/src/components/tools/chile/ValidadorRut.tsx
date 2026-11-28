"use client";

import { useMemo, useState } from "react";
import { formatearRut, generarRut, validarRut } from "@/lib/chile/rut";
import { IconoCopiar, useCopiarHerramienta } from "./comunes";
import { Accion, Campo, Estado, LadoCabecera, MesaDos, Selector } from "@/components/tools/mesa/MesaDos";
import { dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import "./chile.css";

type Modo = "uno" | "lista";
const SLUG = "rut";
/** Con lo que abre el validador y a lo que vuelve «Volver al ejemplo». */
const EJEMPLO = { texto: "12.345.678-5", lista: "12.345.678-5\n7.654.321-6\n11.111.111-2\n6-k" };

/** Validador de RUT: uno a la vez o una lista entera, y RUT de prueba para formularios. Todo en el navegador. */
export function ValidadorRut() {
    const [modo, setModo] = useState<Modo>("uno");
    const [texto, setTexto] = useState(EJEMPLO.texto);
    const [lista, setLista] = useState(EJEMPLO.lista);
    const [prueba, setPrueba] = useState<string[]>([]);
    const { copiado, fallo, copiar } = useCopiarHerramienta(SLUG);

    const uno = useMemo(() => (texto.trim() ? validarRut(texto) : null), [texto]);
    const revisados = useMemo(() => lista.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 2000).map((l) => ({ original: l, r: validarRut(l) })), [lista]);
    const validos = revisados.filter((x) => x.r.valido);

    const volverAlEjemplo = () => { setModo("uno"); setTexto(EJEMPLO.texto); setLista(EJEMPLO.lista); };

    const entrada = (
        <>
            <LadoCabecera titulo="Tu RUT"><Accion onClick={volverAlEjemplo}>Volver al ejemplo</Accion></LadoCabecera>
            <Selector etiqueta="Qué quieres hacer" valor={modo} alCambiar={setModo} opciones={[{ valor: "uno", texto: "Validar un RUT" }, { valor: "lista", texto: "Revisar una lista" }]} />
            {modo === "uno" ? (
                <Campo htmlFor="rut-uno" etiqueta="RUT" ayuda="con o sin puntos y guion">
                    <input id="rut-uno" className="cl-entrada" value={texto} onChange={(e) => setTexto(e.target.value.slice(0, 20))} inputMode="text" autoComplete="off" spellCheck={false} aria-describedby="rut-estado" />
                </Campo>
            ) : (
                <Campo htmlFor="rut-lista" etiqueta="Un RUT por línea" ayuda="hasta 2.000">
                    <textarea id="rut-lista" className="cl-entrada" value={lista} onChange={(e) => setLista(e.target.value.slice(0, 40000))} spellCheck={false} />
                </Campo>
            )}
        </>
    );

    const resultado = (
        <>
            <LadoCabecera titulo="Resultado" />
            {modo === "uno" ? (
                <>
                    <p id="rut-estado" className={`cl-estado ${uno ? (uno.valido ? "cl-ok" : "cl-mal") : ""}`} role="status">
                        {!uno ? "Escribe un RUT para revisarlo." : uno.valido ? `RUT válido: ${formatearRut(texto)}` : uno.motivo}
                    </p>
                    {uno && (uno.valido || uno.esperado) ? (
                        <dl className="cl-filas">
                            <div className="cl-fila"><dt>Con formato</dt><dd>{uno.valido ? formatearRut(texto) : `${formatearRut(`${uno.cuerpo}${uno.esperado}`)}`}
                                <button type="button" className="cl-copiar" aria-label="Copiar el RUT con formato" onClick={() => void copiar(uno.valido ? formatearRut(texto) : formatearRut(`${uno.cuerpo}${uno.esperado}`), "formato")}><IconoCopiar hecho={copiado === "formato"} /></button></dd></div>
                            <div className="cl-fila"><dt>Sin puntos ni guion</dt><dd>{`${uno.cuerpo}${uno.valido ? uno.dv : uno.esperado}`}
                                <button type="button" className="cl-copiar" aria-label="Copiar el RUT sin formato" onClick={() => void copiar(`${uno.cuerpo}${uno.valido ? uno.dv : uno.esperado}`, "limpio")}><IconoCopiar hecho={copiado === "limpio"} /></button></dd></div>
                            <div className="cl-fila"><dt>Dígito verificador</dt><dd>{uno.valido ? uno.dv : uno.esperado}</dd></div>
                        </dl>
                    ) : null}
                </>
            ) : (
                <>
                    <p className="cl-estado" role="status">{revisados.length ? `${validos.length} de ${revisados.length} son válidos.` : "Pega tu lista para revisarla."}</p>
                    {revisados.length ? (
                        <ul className="cl-lista" aria-label="Resultado de la lista">
                            {revisados.slice(0, 200).map((x, i) => (
                                <li key={i}><span>{x.r.valido ? formatearRut(x.original) : x.original}</span><span className={x.r.valido ? "cl-ok" : "cl-mal"}>{x.r.valido ? "Válido" : x.r.esperado ? `Debería terminar en ${x.r.esperado}` : "No es un RUT"}</span></li>
                            ))}
                        </ul>
                    ) : null}
                    {revisados.length > 200 ? <p className="cl-nota">Se muestran los primeros 200; copiar incluye todos los válidos.</p> : null}
                    <div className="md-acciones">
                        <Accion disabled={!validos.length} onClick={() => void copiar(validos.map((x) => formatearRut(x.original)).join("\n"), "validos")}>
                            {copiado === "validos" ? "Copiados" : `Copiar los ${validos.length} válidos`}
                        </Accion>
                    </div>
                </>
            )}
            <section className="md-seccion">
                <h3>RUT de prueba</h3>
                <p className="cl-nota">Válidos y al azar, para probar formularios. Cumplen el cálculo del dígito verificador y pueden coincidir con el RUT de una persona real: úsalos solo para probar.</p>
                <div className="md-acciones">
                    <Accion onClick={() => setPrueba(Array.from({ length: 5 }, () => generarRut()))}>Generar 5</Accion>
                    {prueba.length ? <Accion onClick={() => void copiar(prueba.join("\n"), "prueba")}>{copiado === "prueba" ? "Copiados" : "Copiar"}</Accion> : null}
                </div>
                {prueba.length ? <ul className="cl-lista" aria-label="RUT de prueba">{prueba.map((r) => <li key={r}><span>{r}</span><span>de prueba</span></li>)}</ul> : null}
            </section>
            <p className="cl-estado cl-mal" role="status">{fallo ? "No se pudo copiar: selecciona el texto y cópialo a mano." : ""}</p>
            <Estado partes={[dondeSeProcesa(SLUG)]} />
        </>
    );

    return <MesaDos etiqueta="Validador de RUT" entrada={entrada} resultado={resultado} />;
}
