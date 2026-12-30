"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { calcularRamo, cortar, ESCALA, leerGuardado, LIMITES, necesaria, notaDe, notaEscrita, problemaDeEscala, puntajePara, tabla, type Corte, type Escala, type Evaluacion, type Guardado } from "@/lib/tools/notas";
import { CampoNumero } from "@/components/ui/CampoNumero";
import { Accion, Campo, Estado, LadoCabecera, MesaDos, ResultadoJunto, Selector } from "@/components/tools/mesa/MesaDos";
import { Interruptor } from "@/components/tools/mesa/Interruptor";
import { dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import { descargarTexto } from "@/lib/tools/descargar";
import { useCopiarHerramienta } from "./comunes";
import "./chile.css";
import "./notas.css";

const SLUG = "notas", CLAVE = "notas:ramo", METAS = [4, 5, 5.5, 6, 6.5, 7];
type Modo = "prueba" | "ramo";
const num = (n: number, decimales = 2) => n.toLocaleString("es-CL", { maximumFractionDigits: decimales });
const nota = (n: number) => n.toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const puntos = (n: number) => `${num(n)} ${n === 1 ? "punto" : "puntos"}`;
const EJEMPLO: Guardado = {
    evaluaciones: [{ id: "e0", nombre: "Prueba 1", nota: 5.2, peso: 25 }, { id: "e1", nombre: "Prueba 2", nota: 3.8, peso: 25 }, { id: "e2", nombre: "Trabajo", nota: 6.1, peso: 20 }, { id: "e3", nombre: "Examen", nota: null, peso: 30 }],
    iguales: false, meta: 4,
};
const VACIO: Guardado = { evaluaciones: [{ id: "e0", nombre: "", nota: null, peso: null }, { id: "e1", nombre: "", nota: null, peso: null }], iguales: false, meta: 4 };

/** Calculadora de notas: el puntaje de una prueba en la escala de 1,0 a 7,0, y el promedio de un ramo con lo que falta para llegar a una nota (src/lib/tools/notas.ts). */
export function Notas() {
    const [modo, setModo] = useState<Modo>("prueba"), [escala, setEscala] = useState<Escala>(ESCALA), [puntaje, setPuntaje] = useState<number | null>(21), [paso, setPaso] = useState<"1" | "0.5" | "0.1">("1");
    const [ramo, setRamo] = useState<Guardado>(EJEMPLO), [tocado, setTocado] = useState(false), nuevo = useRef<string | null>(null), raiz = useRef<HTMLDivElement>(null);
    const { copiado, fallo, copiar } = useCopiarHerramienta(SLUG);
    useEffect(() => { let g: Guardado | null = null; try { g = leerGuardado(localStorage.getItem(CLAVE)); } catch { /* sin almacenamiento */ } if (g) { setRamo(g); setTocado(true); } }, []);
    useEffect(() => { if (tocado) try { localStorage.setItem(CLAVE, JSON.stringify(ramo)); } catch { /* el ramo sigue en pantalla */ } }, [ramo, tocado]);
    useEffect(() => { if (!nuevo.current) return; raiz.current?.querySelector<HTMLInputElement>(`#${nuevo.current}`)?.focus(); nuevo.current = null; });

    const ajustar = <K extends keyof Escala>(k: K) => (v: Escala[K] | null) => setEscala((e) => ({ ...e, [k]: v ?? 0 }));
    const cambiar = (r: Partial<Guardado>) => { setRamo((x) => ({ ...x, ...r })); setTocado(true); };
    const editar = (id: string, x: Partial<Evaluacion>) => cambiar({ evaluaciones: ramo.evaluaciones.map((e) => (e.id === id ? { ...e, ...x } : e)) });
    const agregar = () => {
        const id = `e${Math.max(-1, ...ramo.evaluaciones.map((e) => Number(e.id.slice(1)))) + 1}`, suma = ramo.evaluaciones.reduce((s, e) => s + (e.peso ?? 0), 0);
        // Lo que falta para completar 100 % suele ser justo lo que vale la que se agrega.
        nuevo.current = `nt-n-${id}`; cambiar({ evaluaciones: [...ramo.evaluaciones, { id, nombre: "", nota: null, peso: suma > 0 && suma < 100 ? Math.round((100 - suma) * 10) / 10 : null }] });
    };

    const problema = problemaDeEscala(escala), filas = useMemo(() => (problemaDeEscala(escala) ? [] : tabla(escala, Number(paso))), [escala, paso]);
    const obtenido = Math.min(puntaje ?? 0, escala.maximo), sacada = problema ? null : notaDe(obtenido, escala), minimo = puntajePara(escala.aprobacion, filas), distancia = minimo === null ? 0 : Math.round((obtenido - minimo) * 100) / 100;
    const separador = "\t", comoTexto = (s: string) => [`Puntaje${s}Nota`, ...filas.map((f) => `${num(f.puntaje)}${s}${nota(f.nota)}`)].join("\n");

    const nombrePrueba = `Con ${puntos(obtenido)} de ${num(escala.maximo)}`, cifraPrueba = sacada === null ? null : nota(sacada);

    const mesaPrueba = (
        <>
            <div className="md-pareja">
                <Campo htmlFor="nt-maximo" etiqueta="Puntaje máximo"><CampoNumero id="nt-maximo" className="cl-entrada" decimales={1} valor={escala.maximo || null} alCambiar={ajustar("maximo")} onFocus={(e) => e.currentTarget.select()} /></Campo>
                <Campo htmlFor="nt-puntaje" etiqueta="Tu puntaje"><CampoNumero id="nt-puntaje" className="cl-entrada" decimales={2} valor={puntaje} alCambiar={setPuntaje} placeholder="0" onFocus={(e) => e.currentTarget.select()} /></Campo>
            </div>
            <ResultadoJunto nombre={nombrePrueba} cifra={cifraPrueba} />
            {problema ? null : <input type="range" className="nt-deslizar" aria-label="Mover tu puntaje" min={0} max={escala.maximo} step={Number(paso)} value={obtenido} aria-valuetext={`${puntos(obtenido)}, nota ${nota(sacada!)}`} onChange={(e) => setPuntaje(Number(e.target.value))} />}
            <Campo htmlFor="nt-exigencia" etiqueta="Exigencia" ayuda={`% del puntaje para un ${nota(escala.aprobacion)}`}>
                <div className="nt-exigencia">
                    <CampoNumero id="nt-exigencia" className="cl-entrada" decimales={1} valor={escala.exigencia || null} alCambiar={ajustar("exigencia")} onFocus={(e) => e.currentTarget.select()} />
                    {[50, 60, 70].map((x) => <button key={x} type="button" className="md-accion" aria-pressed={escala.exigencia === x} onClick={() => ajustar("exigencia")(x)}>{x}&nbsp;%</button>)}
                </div>
            </Campo>
            <details className="nt-mas">
                <summary>Cambiar la escala</summary>
                <div className="nt-escala">
                    {([["minima", "Nota mínima"], ["aprobacion", "Para aprobar"], ["maxima", "Nota máxima"]] as const).map(([k, t]) => <Campo key={k} htmlFor={`nt-${k}`} etiqueta={t}><CampoNumero id={`nt-${k}`} className="cl-entrada cl-chica" decimales={1} valor={escala[k]} alCambiar={ajustar(k)} /></Campo>)}
                </div>
                <Selector etiqueta="Puntajes de la tabla" valor={paso} alCambiar={setPaso} opciones={[{ valor: "1", texto: "Enteros" }, { valor: "0.5", texto: "Medios" }, { valor: "0.1", texto: "Décimas" }]} />
            </details>
        </>
    );
    const salidaPrueba = problema ? <p className="cl-estado cl-mal" role="status">{problema}</p> : (
        <>
            <div className="md-cifra">
                <p className="md-rotulo">{nombrePrueba}</p>
                <p className="md-grande" data-roja={sacada! < escala.aprobacion || undefined}>{cifraPrueba}</p>
                <p className="md-ayuda">{minimo === null ? "" : distancia >= 0 ? `Aprobada. El ${nota(escala.aprobacion)} se alcanza con ${puntos(minimo)}.` : `Te ${distancia === -1 ? "faltó" : "faltaron"} ${puntos(-distancia)} para el ${nota(escala.aprobacion)}.`}</p>
            </div>
            <div className="md-seccion">
                <h3>Toda la escala</h3>
                <div className="nt-tabla" role="region" aria-label={`Nota de cada puntaje, con ${num(escala.exigencia)} % de exigencia`} tabIndex={0}><ol>
                    {filas.map((f) => <li key={f.puntaje} data-roja={f.nota < escala.aprobacion || undefined} data-tuyo={f.puntaje === obtenido || undefined} data-quiebre={f.puntaje === minimo || undefined}><span>{num(f.puntaje)}</span><b>{nota(f.nota)}</b></li>)}
                </ol></div>
            </div>
            <p className="sr-solo" aria-live="polite">{`${puntos(obtenido)}: nota ${nota(sacada!)}`}</p>
        </>
    );

    const r = useMemo(() => calcularRamo(ramo.evaluaciones, ramo.iguales), [ramo]), reglas = { minima: 1, maxima: 7, corte: escala.corte };
    const mala = ramo.evaluaciones.find((e) => e.nota !== null && (e.nota < 1 || e.nota > 7)), metaMala = !(ramo.meta >= 1 && ramo.meta <= 7);
    const malRamo = mala ? `La nota de ${mala.nombre.trim() || "una evaluación"} tiene que ir de 1,0 a 7,0.` : metaMala ? "La nota a la que quieres llegar va de 1,0 a 7,0." : "problema" in r ? r.problema : null;
    const datos = malRamo || "problema" in r ? null : r, hace = datos && datos.final === null ? necesaria(datos, ramo.meta, reglas) : null, falta = datos ? `${num(datos.falta * 100, 1)} %` : "";
    const piso = datos ? cortar(datos.con(1), escala.corte) : 0, techo = datos ? cortar(datos.con(7), escala.corte) : 0, segura = !!datos && datos.final === null && piso >= ramo.meta;
    const resumenRamo = !datos ? "" : datos.final !== null ? `Promedio final: ${nota(cortar(datos.final, escala.corte))}` : segura ? `Ya aseguraste el ${nota(ramo.meta)}.` : hace === null ? `Ni con un 7,0 en lo que falta se llega al ${nota(ramo.meta)}.` : `Necesito un ${nota(hace)} en lo que falta (${falta}) para terminar con un ${nota(ramo.meta)}.`;
    const promedio = datos && datos.final !== null ? cortar(datos.final, escala.corte) : null, noAlcanza = promedio === null && !segura && hace === null;
    const nombreRamo = promedio !== null ? "Tu promedio final" : `Para terminar con un ${nota(ramo.meta)}${segura || noAlcanza ? "" : " necesitas un"}`;
    const cifraRamo = !datos ? null : promedio !== null ? nota(promedio) : segura ? "Listo" : hace === null ? "No alcanza" : nota(hace);
    const mesaRamo = (
        <>
            <ul className="nt-ramo" data-iguales={ramo.iguales || undefined}>
                {ramo.evaluaciones.map((e, i) => {
                    const cual = e.nombre.trim() || `la evaluación ${i + 1}`;
                    return (
                        <li key={e.id}>
                            <input id={`nt-n-${e.id}`} className="cl-entrada cl-chica" aria-label={`Nombre de la evaluación ${i + 1}`} placeholder={`Evaluación ${i + 1}`} maxLength={LIMITES.nombre} autoComplete="off" value={e.nombre} onChange={(x) => editar(e.id, { nombre: x.target.value })} />
                            <CampoNumero className="cl-entrada" decimales={1} aria-label={`Nota de ${cual}`} placeholder="Nota" valor={e.nota} alCambiar={(n) => editar(e.id, { nota: notaEscrita(n, 7) })} onFocus={(x) => x.currentTarget.select()} />
                            {ramo.iguales ? null : <div className="nt-peso"><CampoNumero className="cl-entrada" decimales={1} aria-label={`Cuánto vale ${cual}, en %`} placeholder="0" valor={e.peso} alCambiar={(n) => editar(e.id, { peso: n })} onFocus={(x) => x.currentTarget.select()} /><span aria-hidden="true">%</span></div>}
                            <button type="button" className="nt-quitar" aria-label={`Quitar ${cual}`} disabled={ramo.evaluaciones.length <= 1} onClick={() => cambiar({ evaluaciones: ramo.evaluaciones.filter((x) => x.id !== e.id) })}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg></button>
                        </li>
                    );
                })}
            </ul>
            <ResultadoJunto nombre={nombreRamo} cifra={cifraRamo} />
            <p className="cl-nota">Deja sin nota lo que todavía no rindes. Puedes escribir 55 por 5,5.</p>
            <div className="md-fila-acciones"><Accion principal disabled={ramo.evaluaciones.length >= LIMITES.evaluaciones} onClick={agregar}>Agregar evaluación</Accion></div>
            <Interruptor activo={ramo.iguales} alCambiar={(iguales) => cambiar({ iguales })}>Todas valen lo mismo</Interruptor>
            <Campo htmlFor="nt-meta" etiqueta="Quiero terminar con un"><CampoNumero id="nt-meta" className="cl-entrada nt-corta" decimales={1} valor={ramo.meta || null} alCambiar={(n) => cambiar({ meta: notaEscrita(n, 7) ?? 0 })} onFocus={(e) => e.currentTarget.select()} /></Campo>
        </>
    );
    const salidaRamo = !datos ? <p className="cl-estado cl-mal" role="status">{malRamo}</p> : (
        <>
            <div className="md-cifra">
                <p className="md-rotulo">{nombreRamo}</p>
                <p className="md-grande" data-roja={noAlcanza || (promedio !== null && promedio < 4) || undefined}>{cifraRamo}</p>
                <p className="md-ayuda">{datos.final !== null ? `Sin cortar decimales es ${num(datos.final)}.`
                    : segura ? `Aunque saques un 1,0 en el ${falta} que falta, terminas con un ${nota(piso)}.`
                    : noAlcanza ? `Con un 7,0 en el ${falta} que falta llegas a un ${nota(techo)}.`
                    : `En el ${falta} que falta${ramo.evaluaciones.filter((e) => e.nota === null).length > 1 ? ", como promedio" : ""}.`}</p>
            </div>
            {datos.final === null ? (
                <dl className="cl-filas" data-cortas>
                    {datos.parcial !== null ? <div className="cl-fila"><dt>Promedio de lo que llevas</dt><dd>{nota(cortar(datos.parcial, escala.corte))}</dd></div> : null}
                    {METAS.filter((m) => m !== ramo.meta).map((m) => { const n = necesaria(datos, m, reglas); return <div key={m} className="cl-fila" data-no={n === null || undefined}><dt>Para un {nota(m)}</dt><dd>{piso >= m ? "ya lo tienes" : n === null ? "no alcanza" : nota(n)}</dd></div>; })}
                </dl>
            ) : null}
            {!ramo.iguales && datos.suma < 99.95 ? <p className="cl-nota">Las ponderaciones suman {num(datos.suma, 1)}&nbsp;%: el {num(100 - datos.suma, 1)}&nbsp;% restante se cuenta como pendiente.</p> : null}
            <p className="sr-solo" aria-live="polite">{resumenRamo}</p>
        </>
    );

    const entrada = (
        <>
            <LadoCabecera titulo={modo === "prueba" ? "La prueba" : "Tus evaluaciones"}>{modo === "ramo" ? <><Accion onClick={() => { cambiar(VACIO); nuevo.current = "nt-n-e0"; }}>Empezar de cero</Accion><Accion onClick={() => { setRamo(EJEMPLO); setTocado(false); try { localStorage.removeItem(CLAVE); } catch { /* nada guardado */ } }}>Ver el ejemplo</Accion></> : null}</LadoCabecera>
            <Selector etiqueta="Qué quieres saber" valor={modo} alCambiar={setModo} opciones={[{ valor: "prueba", texto: "Nota de una prueba" }, { valor: "ramo", texto: "Promedio del ramo" }]} />
            {modo === "prueba" ? mesaPrueba : mesaRamo}
            <Selector<Corte> etiqueta="Un 3,95 queda en" valor={escala.corte} alCambiar={(corte) => setEscala((e) => ({ ...e, corte }))} opciones={[{ valor: "aproximar", texto: "4,0 (se aproxima)" }, { valor: "truncar", texto: "3,9 (se corta)" }]} />
        </>
    );
    const resultado = (
        <>
            <LadoCabecera titulo="Resultado">
                {modo === "prueba" ? <><Accion disabled={!!problema} onClick={() => void copiar(comoTexto(separador), "tabla")}>{copiado === "tabla" ? "Copiada" : "Copiar tabla"}</Accion><Accion disabled={!!problema} onClick={() => descargarTexto(`\uFEFF${comoTexto(";")}`, `escala-de-notas-${num(escala.maximo)}-puntos-${num(escala.exigencia)}.csv`, "text/csv")}>Bajar para Excel</Accion></>
                    : <Accion disabled={!datos} onClick={() => void copiar(resumenRamo, "ramo")}>{copiado === "ramo" ? "Copiado" : "Copiar resultado"}</Accion>}
            </LadoCabecera>
            {modo === "prueba" ? salidaPrueba : salidaRamo}
            <p className="cl-estado cl-mal" role="status">{fallo ? "No se pudo copiar: selecciona el resultado y cópialo a mano." : ""}</p>
            <Estado partes={[dondeSeProcesa(SLUG), modo === "ramo" ? "Tu ramo queda guardado en este equipo" : null]} />
        </>
    );
    return <div ref={raiz}><MesaDos etiqueta="Calculadora de notas" entrada={entrada} resultado={resultado} /></div>;
}
