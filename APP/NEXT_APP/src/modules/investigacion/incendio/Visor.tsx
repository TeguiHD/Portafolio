"use client";

import { useId, useState } from "react";
import { aLaIzquierda, escala, escena, noCaben, INCENDIOS, rumbo, type Escena, type Marca } from "./escenas";

/** Lo que marcó cada forma de calcular, puesto sobre lo que se quemó en las tres horas siguientes. Abre en Tomé: es la hora típica más parecida al promedio de los cuatro. */
const HORAS: [Escena["hora"], string][] = [["tipica", "Una típica"], ["peor", "La peor"]], MARCAS: [Marca, string][] = [["modelo", "El modelo"], ["igual", "Igual hacia todos lados"]];
const pct = (n: number) => `${n}\u00a0%`;

export function Visor() {
    const [caso, setCaso] = useState<string>(INCENDIOS[1][0]), [hora, setHora] = useState<Escena["hora"]>("tipica"), [marca, setMarca] = useState<Marca>("modelo"), id = useId();
    const e = escena(caso, hora), [km, parte] = escala(e.lado), en = (v: number) => `${((v / e.lado) * 100).toFixed(1)}%`, sobran = noCaben(e), sobra = (m: Marca) => (e.sobra ? pct(e.sobra[m]) : "nada marcado");
    return (
        <div className="hm-experimento fg" role="group" aria-labelledby={`${id}t`}>
            <h2 id={`${id}t`}>Lo marcado y lo que se quemó</h2>
            <figure>
                <div className="fg-mapa">
                    <svg key={caso + hora} viewBox={`0 0 ${e.lado} ${e.lado}`} aria-hidden="true">
                        <path className="fg-mar" d={e.mar} fillRule="evenodd" /><path className="fg-antes" d={e.antes} fillRule="evenodd" /><path className="fg-nuevo" d={e.nuevo} fillRule="evenodd" /><path className="fg-marca" d={e[marca]} fillRule="evenodd" />
                    </svg>
                    {e.lugares.map(([n, x, y]) => <span key={n} className="fg-lugar" data-izq={aLaIzquierda(e.lado, x) || undefined} data-sobra={sobran.includes(n) || undefined} style={{ left: en(x), top: en(y) }}>{n}</span>)}
                    <span className="fg-escala" style={{ width: `${(parte * 100).toFixed(1)}%` }}>{km}&nbsp;km</span>
                </div>
                <figcaption className="fg-clave"><span data-que="antes">Ya quemado</span><span data-que="nuevo">Se quemó en las 3 horas siguientes</span><span data-que="marca">Marcado</span></figcaption>
            </figure>
            <div className="fg-lado">
                <fieldset><legend>Incendio</legend><div className="ia-opciones">{INCENDIOS.map(([k, n]) => <label key={k}><input type="radio" name={`${id}i`} checked={caso === k} onChange={() => setCaso(k)} /><span>{n}</span></label>)}</div></fieldset>
                <fieldset><legend>Hora</legend><div className="ia-opciones">{HORAS.map(([k, n]) => <label key={k}><input type="radio" name={`${id}h`} checked={hora === k} onChange={() => setHora(k)} /><span>{n}</span></label>)}</div></fieldset>
                <p className="fg-cuando" role="status">{e.dia}, {e.reloj} horas. Viento de {e.kmh}&nbsp;km/h hacia <span className="fg-rumbo">{rumbo(e.hacia)}. <svg viewBox="0 0 20 20" aria-hidden="true" style={{ rotate: `${e.hacia}deg` }}><path d="M10 17V3M5 8l5-5 5 5" /></svg></span></p>
                <fieldset className="fg-tabla"><legend>Lo que se marcó</legend>
                    <p aria-hidden="true"><span>De lo que se quemó, estaba marcado</span><span>De lo marcado, no se quemó</span></p>
                    {MARCAS.map(([k, n]) => (
                        <label key={k}><input type="radio" name={`${id}m`} checked={marca === k} onChange={() => setMarca(k)} aria-label={e.sobra ? `${n}: estaba marcado el ${pct(e.acierto[k])} de lo que se quemó; de lo marcado, el ${sobra(k)} no se quemó` : `${n}: no marcó nada`} /><span>{n}</span><b>{pct(e.acierto[k])}</b><b>{sobra(k)}</b></label>
                    ))}
                </fieldset>
            </div>
        </div>
    );
}
