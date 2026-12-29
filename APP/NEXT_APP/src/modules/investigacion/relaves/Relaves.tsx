"use client";

import { useId, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { acierta, cercaDe, DERRAMES, largo, tramo, vecesFormula, vecesModelo, volumen, type Derrame } from "./datos";

/** Ocho derrames de verdad. Se marca hasta dónde llegó cada uno y después se ve la huella, el cálculo y la fórmula. */
const PASOS = 200;
/** De 0,1 a 20 veces, en escala de multiplicar: quedarse en la mitad pesa lo mismo que pasarse al doble. */
const DESDE = Math.log(0.08), HASTA = Math.log(20), en = (veces: number) => `${(((Math.log(veces) - DESDE) / (HASTA - DESDE)) * 100).toFixed(2)}%`;
const linea = (p: [number, number][]) => `M${p.map(([a, b]) => `${a.toFixed(1)} ${b.toFixed(1)}`).join("L")}`;
const CUANTAS = ["Ninguno", "Uno", "Dos", "Tres", "Cuatro", "Cinco", "Seis", "Siete", "Ocho"];

export function Relaves() {
    const [cual, setCual] = useState(0), [marca, setMarca] = useState(12), [hechas, setHechas] = useState<Record<string, number>>({}), id = useId(), lamina = useRef<SVGSVGElement>(null);
    const d = DERRAMES[cual]!, tuya = hechas[d.id], visto = tuya !== undefined, km = visto ? tuya : (marca / PASOS) * d.largo, va = tramo(d, km / d.largo), [x, y] = va.at(-1)!;
    const faltan = DERRAMES.filter((r) => hechas[r.id] === undefined), listo = faltan.length === 0, cerca = DERRAMES.filter((r) => acierta((hechas[r.id] ?? 0) / r.real)).length;
    const toca = (e: PointerEvent) => {
        if (visto || (e.type === "pointermove" && !e.buttons)) return;
        const c = lamina.current!.getBoundingClientRect();
        if (e.type === "pointerdown") lamina.current!.setPointerCapture(e.pointerId);
        setMarca(Math.max(1, Math.round(cercaDe(d, ((e.clientX - c.left) / c.width) * d.w, ((e.clientY - c.top) / c.height) * d.h) * PASOS)));
    };
    const abre = (i: number) => { setCual(i); setMarca(12); };
    const sigue = () => abre(DERRAMES.findIndex((r) => r.id === (faltan.find((f) => DERRAMES.indexOf(f) > cual) ?? faltan[0])!.id));
    return (
        <div className="hm-experimento rl" role="group" aria-labelledby={`${id}t`}>
            <figure className="rl-mapa" style={{ "--foto": `url("/investigacion/relaves/${d.id}.avif")` } as CSSProperties}>
                <div className="rl-lamina" style={{ "--w": d.w, "--h": d.h } as CSSProperties}>
                    <img key={d.id} src={`/investigacion/relaves/${d.id}.avif`} width={d.w} height={d.h} alt={`Relieve del valle de ${d.n}, visto desde arriba`} decoding="async" />
                    <svg ref={lamina} viewBox={`0 0 ${d.w} ${d.h}`} data-visto={visto || undefined} onPointerDown={toca} onPointerMove={toca} aria-hidden="true">
                        {visto && <>{d.huella && <path className="rl-huella" d={d.huella} fillRule="evenodd" />}<path className="rl-calculada" d={d.calculada} fillRule="evenodd" /></>}
                        <path className="rl-valle" d={linea(d.camino)} />
                        <path className="rl-tramo" d={linea(va)} />
                        <circle className="rl-inicio" cx={d.camino[0]![0]} cy={d.camino[0]![1]} r={d.w / 110} />
                        <g className="rl-marca" transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}><circle r={d.w / 42} /><circle r={d.w / 150} /></g>
                    </svg>
                    <span className="rl-escala" style={{ width: `${(d.escala / d.w) * 100}%` }}>{largo(d.escalaKm)}</span>
                </div>
                <input type="range" min={1} max={PASOS} value={visto ? Math.round((tuya / d.largo) * PASOS) : marca} disabled={visto} onChange={(e) => setMarca(Number(e.target.value))} aria-label={`Hasta dónde crees que llegó el derrame de ${d.n}`} aria-valuetext={largo(km)} />
                <figcaption>{d.n}, {d.pais}, {d.anio}. Salieron {volumen(d.vol)}.{visto && !d.huella && " Su contorno no tiene permiso para publicarse."}</figcaption>
            </figure>
            <div className="rl-lado">
                <h2 id={`${id}t`}>¿Hasta dónde llegó?</h2>
                <div className="rl-dice" role="status">
                    {visto ? <Salio d={d} tuya={tuya} /> : <><p>Se rompió en el punto y bajó por la línea, que sigue el fondo del valle.</p><p>Arrastra la marca hasta donde crees que paró: <b>{largo(km)}</b>.</p></>}
                </div>
                <div className="rl-sigue">
                    {!visto ? <button type="button" className="boton lleno" onClick={() => setHechas({ ...hechas, [d.id]: km })}>Ver hasta dónde llegó</button>
                        : listo ? <p>{CUANTAS[cerca]} de tus ocho {cerca < 2 ? "quedó" : "quedaron"} entre la mitad y el doble. Del cálculo, tres.</p>
                            : <button type="button" className="boton lleno" onClick={sigue}>Otro derrame</button>}
                </div>
            </div>
            <figure className="rl-todos" aria-labelledby={`${id}v`}>
                <h3 id={`${id}v`}>Cuántas veces la distancia real</h3>
                <p className="rl-clave" aria-hidden="true"><span className="rl-tu">Tu marca</span><span className="rl-mo">El cálculo</span><span className="rl-fo">La fórmula</span></p>
                <ol style={{ "--a": en(0.5), "--b": en(2) } as CSSProperties}>
                    {DERRAMES.map((r, i) => {
                        const mia = hechas[r.id];
                        return (
                            <li key={r.id}>
                                <button type="button" aria-current={i === cual || undefined} onClick={() => abre(i)}>
                                    <span className="rl-nombre">{r.n}</span>
                                    <span className="rl-eje" data-visto={mia !== undefined || undefined}>
                                        {mia !== undefined && <><i className="rl-fo" style={{ left: en(vecesFormula(r)) }} /><i className="rl-mo" style={{ left: en(vecesModelo(r)) }} /><i className="rl-tu" style={{ left: en(Math.max(0.085, mia / r.real)) }} /></>}
                                    </span>
                                    <span className="ia-oculto">{mia === undefined ? "sin ver" : `tu marca, ${veces(mia / r.real)}; el cálculo, ${veces(vecesModelo(r))}; la fórmula, ${veces(vecesFormula(r))}`}</span>
                                </button>
                            </li>
                        );
                    })}
                </ol>
                <div className="rl-regla" aria-hidden="true">{[0.1, 0.5, 1, 2, 10].map((v) => <span key={v} style={{ left: en(v) }}>{String(v).replace(".", ",")}×</span>)}</div>
            </figure>
        </div>
    );
}
const UNO = new Intl.NumberFormat("es-CL", { maximumSignificantDigits: 2 }), veces = (v: number) => `${UNO.format(v)} veces`;

function Salio({ d, tuya }: { d: Derrame; tuya: number }) {
    return (
        <>
            <p className="rl-llego"><b>Llegó a {largo(d.real)}.</b></p>
            <dl>
                <div><dt className="rl-tu">Tu marca</dt><dd>{largo(tuya)}</dd></div>
                <div><dt className="rl-mo">El cálculo</dt><dd>{largo(d.modelo)}</dd></div>
                <div><dt className="rl-fo">La fórmula</dt><dd>{largo(d.formula)}</dd></div>
            </dl>
        </>
    );
}
