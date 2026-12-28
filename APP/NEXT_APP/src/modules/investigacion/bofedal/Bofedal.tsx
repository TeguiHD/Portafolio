"use client";

import { useId, useState, type CSSProperties } from "react";
import { banda, FILAS, FIN, INICIO, linea, metros, num } from "./datos";

/** El bofedal desde arriba y un pozo cortado por el lado. Primero se marca dónde se cree que está el agua; después los dos cambian con el año. */
const HONDO = 15, HOY = FILAS.at(-1)!, POZO_1991 = 1.1, ANCHO = FIN - INICIO, HA = 12;

export function Bofedal() {
    const [anio, setAnio] = useState(FIN), [marca, setMarca] = useState(5), [visto, setVisto] = useState(false), id = useId();
    const f = FILAS[anio - INICIO]!, agua = visto ? f.agua : marca, verde = f.verde === null ? "sin foto útil" : f.verde < 0.1 ? "0 hectáreas" : `${num(f.verde)} hectáreas`;
    const dicho = f.agua === null ? "sin medida" : metros(f.agua);
    return (
        <div className="hm-experimento bo" role="group" aria-labelledby={`${id}t`}>
            <div className="bo-vistas">
                <figure className="bo-arriba">
                    <div role="img" aria-label={`El bofedal desde el satélite en ${anio}: ${verde} de verde`} data-vacio={f.verde === null || undefined} style={{ "--k": anio - INICIO, "--n": ANCHO } as CSSProperties} />
                    <figcaption>Desde arriba, {anio}. En celeste, la laguna</figcaption>
                </figure>
                <figure className="bo-abajo">
                    <div className="bo-pozo" data-visto={visto || undefined} data-vacio={agua === null || undefined} style={{ "--agua": (agua ?? HONDO) / HONDO } as CSSProperties}>
                        <span className="bo-tubo" />
                        <span className="bo-agua" />
                        {[0, 5, 10].map((m) => <span key={m} className="bo-metro" style={{ "--m": m / HONDO } as CSSProperties}>{m ? `${m} m` : "Suelo"}</span>)}
                        <span className="bo-antes" style={{ "--m": POZO_1991 / HONDO } as CSSProperties} />
                        {!visto && <span className="bo-perilla" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m6 9 6-6 6 6M6 15l6 6 6-6" /></svg></span>}
                        {!visto && <input type="range" min={0} max={HONDO} step={0.5} value={marca} onChange={(e) => setMarca(Number(e.target.value))} aria-label="A qué profundidad crees que está el agua hoy" aria-valuetext={metros(marca)} />}
                    </div>
                    <figcaption>El pozo, {visto ? anio : "hoy"}</figcaption>
                </figure>
            </div>
            <div className="bo-lado">
                <h2 id={`${id}t`}>El verde volvió. ¿Y el agua?</h2>
                <div className="bo-dice" role="status">
                    {visto
                        ? <><p><b>Está a {metros(HOY.agua!)}.</b> Tú marcaste {metros(marca)}.</p><p>Son 8 metros más abajo que antes del bombeo. Viene subiendo: 1,8 metros en los últimos tres años.</p></>
                        : <><p>En 1991, antes de que empezara el bombeo, el agua de este pozo estaba a 1,1 metros: es la línea punteada.</p><p>Mueve la otra línea hasta donde crees que está hoy.</p></>}
                </div>
                <div className="bo-sigue">{visto ? "Ahora mueve los años." : <button type="button" className="boton lleno" onClick={() => setVisto(true)}>Ver el agua</button>}</div>
            </div>
            <div className="bo-anios" style={{ "--x": (anio - INICIO) / ANCHO } as CSSProperties}>
                <div className="bo-series">
                    <p>Verde, de 0 a {HA} hectáreas</p>
                    <svg className="bo-serie" viewBox={`0 0 ${ANCHO} ${HA}`} preserveAspectRatio="none" aria-hidden="true">{banda(HA).map((d) => <path key={d} className="bo-banda" d={d} />)}<path className="bo-verde" d={linea((x) => x.verde, (v) => HA - v)} /></svg>
                    <p>Agua, de 0 a {HONDO} metros bajo el suelo</p>
                    <svg className="bo-serie bo-serie-agua" data-visto={visto || undefined} viewBox={`0 0 ${ANCHO} ${HONDO}`} preserveAspectRatio="none" aria-hidden="true"><path className="bo-suelo" d={`M0 0H${ANCHO}`} /><path className="bo-nivel" d={linea((x) => x.agua, (v) => v)} /></svg>
                    <span className="bo-cursor" aria-hidden="true"><i /></span>
                    <input type="range" min={INICIO} max={FIN} value={anio} onChange={(e) => setAnio(Number(e.target.value))} aria-label="Año" aria-valuetext={`${anio}: ${verde} de verde${visto ? `, agua ${f.agua === null ? dicho : `a ${dicho}`}` : ""}`} />
                </div>
                <div className="bo-eje" aria-hidden="true">{[1990, 2000, 2010, 2020].map((a) => <span key={a} style={{ "--p": (a - INICIO) / ANCHO } as CSSProperties}>{a}</span>)}</div>
                <dl className="bo-cifras">
                    <div><dt>Año</dt><dd>{anio}</dd></div>
                    <div><dt>Verde</dt><dd>{f.verde === null ? "Sin foto útil" : `${num(f.verde)} ha`}</dd></div>
                    <div><dt>Agua</dt><dd>{!visto ? "Sin ver" : f.agua === null ? "Sin medida" : metros(f.agua)}</dd></div>
                    <div><dt>Riego</dt><dd>{f.riego === null ? "Sin dato" : f.riego ? `${num(f.riego)} l/s` : "No había"}</dd></div>
                </dl>
            </div>
        </div>
    );
}
