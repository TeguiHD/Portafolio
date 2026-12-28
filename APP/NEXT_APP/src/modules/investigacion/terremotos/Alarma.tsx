"use client";

import { useId, useMemo, useState, type CSSProperties } from "react";
import { avisos, cuenta, CURVAS, FIN, GRANDES, NOMBRES, perfil, TOPE } from "./alarma";

/** Quien visita elige cuántos sismos hacen sonar la alarma y ve, en 41 años de catálogo, cuántas veces habría sonado por nada. */
const PERFILES = CURVAS.map(perfil), pos = (t: number) => `${(100 * Math.max(0, t)) / FIN}%`;
const veces = (n: number) => (n === 1 ? "una vez" : `${n} veces`);

export function Alarma() {
    const [n, setN] = useState(5), id = useId(), lista = useMemo(() => avisos(n), [n]), c = cuenta(lista);
    return (
        <div className="hm-experimento te" role="group" aria-labelledby={`${id}t`}>
            <div className="te-cabeza">
                <div>
                    <h2 id={`${id}t`}>Arma tu alarma</h2>
                    <label className="te-regla" htmlFor={`${id}n`}>Que suene si una zona junta en 30 días <b>{n} {n === 1 ? "sismo" : "sismos"}</b></label>
                    <input id={`${id}n`} type="range" min={1} max={TOPE} value={n} onChange={(e) => setN(Number(e.target.value))} aria-valuetext={`${n} ${n === 1 ? "sismo" : "sismos"} en 30 días`} />
                </div>
                <div className="te-cuenta" role="status">
                    <p><b>{c.suena ? `Suena ${veces(c.suena)}` : "No suena nunca"}</b>{c.suena > 0 && (c.acierta ? ` y acierta ${c.acierta === c.suena ? "siempre" : c.acierta}.` : " y nunca acierta.")}</p>
                    <p><b>Se le {c.perdidos === 1 ? "pasa 1 terremoto" : `pasan ${c.perdidos} terremotos`}</b> de {GRANDES.length}.</p>
                </div>
            </div>
            <div className="te-zonas" style={{ "--n": n / TOPE } as CSSProperties}>
                {NOMBRES.map((nombre, z) => {
                    const mios = GRANDES.filter((g) => g.zona === z);
                    return (
                        <div key={nombre} className="te-zona">
                            <h3>{nombre}</h3>
                            <div className="te-tira" role="img" aria-label={`${nombre}: ${lista.filter((a) => a.zona === z && a.que === "falso").length} avisos falsos y ${lista.filter((a) => a.zona === z && a.que === "acierto").length} que acertaron. Terremotos: ${mios.map((g) => `${g.anio}, magnitud ${g.mag.toLocaleString("es-CL", { minimumFractionDigits: 1 })}`).join("; ")}.`}>
                                <svg viewBox={`0 0 ${CURVAS[z]!.length} ${TOPE}`} preserveAspectRatio="none"><path d={PERFILES[z]} /></svg>
                                <span className="te-linea" />
                                {lista.filter((a) => a.zona === z).map((a) => <i key={a.desde} data-que={a.que} style={{ left: pos(a.desde), width: `${(100 * (Math.min(a.hasta, FIN) - Math.max(0, a.desde))) / FIN}%` }} />)}
                                {mios.map((g, i) => <span key={g.t} className="te-grande" data-izq={(mios[i + 1] && mios[i + 1]!.t - g.t < 0.08 * FIN) || g.t > 0.9 * FIN || undefined} style={{ left: pos(g.t) }}>{g.mag.toLocaleString("es-CL", { minimumFractionDigits: 1 })}</span>)}
                            </div>
                        </div>
                    );
                })}
                <div className="te-eje" aria-hidden="true">{[1990, 2000, 2010, 2020].map((a) => <span key={a} style={{ left: pos((a - 1985) * 36525) }}>{a}</span>)}</div>
            </div>
            <ul className="te-clave" aria-hidden="true"><li><i data-que="cuenta" />Sismos juntos en 30 días</li><li><i data-que="falso" />Aviso falso</li><li><i data-que="acierto" />Aviso que acertó</li><li><i data-que="replicas" />Réplicas</li><li><i data-que="grande" />Terremoto de 7 o más</li></ul>
        </div>
    );
}
