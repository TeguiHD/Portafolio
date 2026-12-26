"use client";

import { useEffect, useRef, useState } from "react";
import { valor as valorDe } from "../calibracion/preguntas";
import { bajarCsv, guardar, leerGuardadas, olvidar } from "../respuestas";
import { alAzar, armar, contar, type Dicha, enFilas, ENUNCIADO, esDicha, OPCIONES, puntaje, REGLAS, TANDA, type Pregunta } from "./reglas";

/** El experimento de /investigacion/adivinar: diez preguntas de cinco opciones en las que se puede pasar, contadas con tres reglas. */
const GUARDA = "investigacion:adivinar", TOPE = 400;
const num = (v: number) => v.toLocaleString("es-CL", { maximumFractionDigits: 2 });

export function Adivinar() {
    const [preguntas, setPreguntas] = useState<Pregunta[] | null>(null), [dichas, setDichas] = useState<(number | null)[]>([]), [guardadas, setGuardadas] = useState<Dicha[]>([]);
    const titulo = useRef<HTMLHeadingElement>(null);
    // Lo guardado se lee después de montar: el servidor no lo conoce.
    useEffect(() => { const id = requestAnimationFrame(() => setGuardadas(leerGuardadas(GUARDA, esDicha))); return () => cancelAnimationFrame(id); }, []);
    const enfocar = () => requestAnimationFrame(() => titulo.current?.focus({ preventScroll: true }));
    function empezar() { setPreguntas(armar(crypto.getRandomValues(new Uint32Array(1))[0]!)); setDichas([]); enfocar(); }
    function decir(d: number | null) {
        const q = preguntas![dichas.length]!, todas = [...guardadas, { cuando: new Date().toISOString(), tema: q.tema, opciones: q.opciones.map((c) => c.nombre), dijo: d, es: q.es }];
        setGuardadas(todas); guardar(GUARDA, todas, TOPE); setDichas([...dichas, d]); enfocar();
    }
    const suyas = guardadas.length > 0 && <><button type="button" className="boton linea" onClick={() => bajarCsv("adivinar-mis-respuestas.csv", enFilas(guardadas))}>Bajar mis {guardadas.length} respuestas</button><button type="button" className="boton linea" onClick={() => { olvidar(GUARDA); setGuardadas([]); }}>Borrarlas</button></>;

    if (!preguntas) return (
        <div className="hm-experimento adi">
            <p className="ca-pide">{TANDA} preguntas sobre comunas de Chile, cada una con {OPCIONES} opciones, como en la PSU. Si no sabes, puedes pasar.</p>
            <p className="hm-nota">No se dice si acertaste hasta el final. Ahí se cuenta lo mismo con tres reglas distintas y se ve cuál te convenía.</p>
            <div className="inv-ir"><button type="button" className="boton lleno" onClick={empezar}>Empezar</button>{suyas}</div>
        </div>
    );
    const i = dichas.length, p = preguntas[i];
    if (!p) {
        const c = contar(dichas, preguntas.map((q) => q.es));
        const mejor = REGLAS.reduce((a, r) => (puntaje(c.bien, c.mal, r.castigo) > puntaje(c.bien, c.mal, a.castigo) ? r : a));
        return (
            <div className="hm-experimento adi">
                <h2 ref={titulo} tabIndex={-1}>{c.bien} buenas, {c.mal} malas y {c.pasa} sin responder</h2>
                <table className="ad-tabla">
                    <caption className="ia-oculto">Tu puntaje con cada regla</caption>
                    <thead><tr><th scope="col">Regla</th><th scope="col">Cada mala resta</th><th scope="col">Tu puntaje</th><th scope="col">Si adivinabas las que pasaste</th></tr></thead>
                    <tbody>{REGLAS.map((r) => {
                        const ahora = puntaje(c.bien, c.mal, r.castigo), azar = alAzar(c.pasa, r.castigo);
                        return <tr key={r.clave} data-regla={r.clave}><th scope="row">{r.nombre}<span>{r.nota}</span></th><td>{num(r.castigo)}</td><td>{num(ahora)}</td><td>{c.pasa ? `${azar > 1e-9 ? "+" : azar < -1e-9 ? "−" : ""}${num(Math.abs(azar))} en promedio` : "No pasaste ninguna"}</td></tr>;
                    })}</tbody>
                </table>
                <p className="hm-nota">
                    {c.pasa === 0 ? "Respondiste todo: con descuento, cada mala te cuesta. " : "Sin descuento, pasar siempre pierde: adivinar a ciegas entre cinco da 0,2 en promedio. Con la regla de la PSU da cero, y con la exigente resta. "}
                    {c.mal > 0 ? `Tu mejor regla fue «${mejor.nombre.toLowerCase()}».` : "Sin malas, ninguna regla te quita nada."}
                </p>
                <div className="inv-ir"><button type="button" className="boton lleno" onClick={empezar}>Otras {TANDA}</button>{suyas}</div>
                <details className="ca-todas"><summary>Ver las respuestas</summary><ul>{preguntas.map((q, k) => <li key={k} data-bien={dichas[k] === q.es || undefined}><b>{ENUNCIADO[q.tema]}</b> {q.opciones[q.es]!.nombre}, {valorDe(q.tema, q.opciones[q.es]!)}. {dichas[k] === null ? "Pasaste." : dichas[k] === q.es ? "Acertaste." : `Dijiste ${q.opciones[dichas[k]!]!.nombre}, ${valorDe(q.tema, q.opciones[dichas[k]!]!)}.`}</li>)}</ul></details>
            </div>
        );
    }
    return (
        <div className="hm-experimento adi" data-pregunta={i} data-es={p.es}>
            <div className="ca-avance" role="progressbar" aria-label="Preguntas" aria-valuemin={0} aria-valuemax={preguntas.length} aria-valuenow={i}><i style={{ transform: `scaleX(${i / preguntas.length})` }} /></div>
            <h2 ref={titulo} tabIndex={-1}>{ENUNCIADO[p.tema]} <span>{i + 1} de {preguntas.length}</span></h2>
            <div className="ad-opciones" role="group" aria-label="Opciones">
                {p.opciones.map((c, k) => <button key={c.nombre} type="button" onClick={() => decir(k)}><span aria-hidden="true">{"ABCDE"[k]}</span>{c.nombre}</button>)}
            </div>
            <button type="button" className="boton linea ad-paso" onClick={() => decir(null)}>No sé</button>
        </div>
    );
}
