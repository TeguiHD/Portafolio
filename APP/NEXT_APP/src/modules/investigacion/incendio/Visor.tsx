"use client";

import { useDeferredValue, useId, useMemo, useState, type PointerEvent as Toque } from "react";
import { conViento, mapaDe } from "./avance";
import { aLaIzquierda, escala, escena, noCaben, INCENDIOS, rumbo, type Escena, type Marca } from "./escenas";

/** Lo que marcó cada forma de calcular, puesto sobre lo que se quemó en las tres horas siguientes. Abre en Tomé: es la hora típica más parecida al promedio de los cuatro. */
const HORAS: [Escena["hora"], string][] = [["tipica", "Una típica"], ["peor", "La peor"]], MARCAS: [Marca, string][] = [["modelo", "El modelo"], ["igual", "Igual hacia todos lados"]];
/** Lo más fuerte que deja poner: sobre eso la fórmula no se ha medido. */
const TOPE = 60;
const pct = (n: number) => `${n}\u00a0%`;

export function Visor() {
    const [caso, setCaso] = useState<string>(INCENDIOS[1][0]), [hora, setHora] = useState<Escena["hora"]>("tipica"), [marca, setMarca] = useState<Marca | "tuyo">("modelo"), [tuyo, setTuyo] = useState<{ kmh: number; hacia: number } | null>(null), id = useId();
    const e = escena(caso, hora), [km, parte] = escala(e.lado), en = (v: number) => `${((v / e.lado) * 100).toFixed(1)}%`, sobran = noCaben(e), sobra = (m: Marca) => (e.sobra ? pct(e.sobra[m]) : "nada marcado");
    const viento = tuyo ?? { kmh: e.kmh, hacia: e.hacia }, puesto = useDeferredValue(viento), mapa = useMemo(() => mapaDe(e), [e]), mio = useMemo(() => conViento(mapa, puesto.kmh, puesto.hacia), [mapa, puesto.kmh, puesto.hacia]);
    const pone = (v: Partial<typeof viento>) => { setTuyo({ ...viento, ...v }); setMarca("tuyo"); }, otro = () => setTuyo(null);
    /** La flecha sale del centro de la lámina: su largo es la fuerza y su punta, hacia dónde sopla. */
    const apunta = (p: Toque<HTMLSpanElement>) => {
        if (p.type === "pointerdown") { p.currentTarget.setPointerCapture(p.pointerId); return; } if (!p.currentTarget.hasPointerCapture(p.pointerId)) return;
        const r = p.currentTarget.parentElement!.getBoundingClientRect(), x = (p.clientX - r.left) / r.width - 0.5, y = (p.clientY - r.top) / r.height - 0.5; pone({ kmh: Math.min(TOPE, Math.round((Math.hypot(x, y) / 0.42) * TOPE)), hacia: Math.round((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360 });
    };
    const g = (viento.hacia * Math.PI) / 180, largo = (viento.kmh / TOPE) * 0.42 * e.lado, punta: [number, number] = [e.lado / 2 + Math.sin(g) * largo, e.lado / 2 - Math.cos(g) * largo];
    return (
        <div className="hm-experimento fg" role="group" aria-labelledby={`${id}t`}>
            <h2 id={`${id}t`}>Lo marcado y lo que se quemó</h2>
            <figure>
                <div className="fg-mapa" data-tuyo={marca === "tuyo" || undefined}>
                    <svg key={caso + hora} viewBox={`0 0 ${e.lado} ${e.lado}`} aria-hidden="true">
                        <path className="fg-mar" d={e.mar} fillRule="evenodd" /><path className="fg-antes" d={e.antes} fillRule="evenodd" /><path className="fg-nuevo" d={e.nuevo} fillRule="evenodd" /><path className="fg-marca" d={marca === "tuyo" ? mio.d : e[marca]} fillRule="evenodd" />
                        {marca === "tuyo" ? <g className="fg-flecha"><path d={`M${e.lado / 2} ${e.lado / 2}L${punta.join(" ")}`} /></g> : null}
                    </svg>
                    {marca === "tuyo" ? <span className="fg-punta" style={{ left: en(punta[0]), top: en(punta[1]) }} onPointerDown={apunta} onPointerMove={apunta} /> : null}
                    {e.lugares.map(([n, x, y]) => <span key={n} className="fg-lugar" data-izq={aLaIzquierda(e.lado, x) || undefined} data-sobra={sobran.includes(n) || undefined} style={{ left: en(x), top: en(y) }}>{n}</span>)}
                    <span className="fg-escala" style={{ width: `${(parte * 100).toFixed(1)}%` }}>{km}&nbsp;km</span>
                </div>
                <figcaption className="fg-clave"><span data-que="antes">Ya quemado</span><span data-que="nuevo">Se quemó en las 3 horas siguientes</span><span data-que="marca">Marcado</span></figcaption>
                <fieldset className="fg-viento"><legend>Mueve el viento</legend>
                    <label htmlFor={`${id}v`}><span>Fuerza</span><b>{viento.kmh}&nbsp;km/h</b></label><input id={`${id}v`} type="range" min={0} max={TOPE} value={viento.kmh} onChange={(x) => pone({ kmh: Number(x.target.value) })} aria-valuetext={`${viento.kmh} kilómetros por hora`} />
                    <label htmlFor={`${id}r`}><span>Hacia</span><b>{rumbo(viento.hacia)}</b></label><input id={`${id}r`} type="range" min={0} max={359} step={1} value={viento.hacia} onChange={(x) => pone({ hacia: Number(x.target.value) })} aria-valuetext={rumbo(viento.hacia)} />
                </fieldset>
            </figure>
            <div className="fg-lado">
                <fieldset><legend>Incendio</legend><div className="ia-opciones">{INCENDIOS.map(([k, n]) => <label key={k}><input type="radio" name={`${id}i`} checked={caso === k} onChange={() => { setCaso(k); otro(); }} /><span>{n}</span></label>)}</div></fieldset>
                <fieldset><legend>Hora</legend><div className="ia-opciones">{HORAS.map(([k, n]) => <label key={k}><input type="radio" name={`${id}h`} checked={hora === k} onChange={() => { setHora(k); otro(); }} /><span>{n}</span></label>)}</div></fieldset>
                <p className="fg-cuando" role="status">{e.dia}, {e.reloj} horas. Viento de {e.kmh}&nbsp;km/h hacia <span className="fg-rumbo">{rumbo(e.hacia)}. <svg viewBox="0 0 20 20" aria-hidden="true" style={{ rotate: `${e.hacia}deg` }}><path d="M10 17V3M5 8l5-5 5 5" /></svg></span></p>
                <fieldset className="fg-tabla"><legend>Lo que se marcó</legend>
                    <p aria-hidden="true"><span>De lo que se quemó, estaba marcado</span><span>De lo marcado, no se quemó</span></p>
                    {MARCAS.map(([k, n]) => (
                        <label key={k}><input type="radio" name={`${id}m`} checked={marca === k} onChange={() => setMarca(k)} aria-label={e.sobra ? `${n}: estaba marcado el ${pct(e.acierto[k])} de lo que se quemó; de lo marcado, el ${sobra(k)} no se quemó` : `${n}: no marcó nada`} /><span>{n}</span><b>{pct(e.acierto[k])}</b><b>{sobra(k)}</b></label>
                    ))}
                    <label><input type="radio" name={`${id}m`} checked={marca === "tuyo"} onChange={() => setMarca("tuyo")} aria-label={`Con tu viento, sin los cerros: estaría marcado el ${pct(mio.acierto)} de lo que se quemó${mio.sobra === null ? "" : `; de lo marcado, el ${pct(mio.sobra)} no se quemó`}`} /><span>Con tu viento, sin los cerros</span>{marca === "tuyo" || tuyo ? <><b>{pct(mio.acierto)}</b><b>{mio.sobra === null ? "nada marcado" : pct(mio.sobra)}</b></> : null}</label>
                </fieldset>
            </div>
        </div>
    );
}
