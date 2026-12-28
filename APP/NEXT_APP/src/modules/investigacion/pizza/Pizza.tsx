"use client";

import { useId, useState } from "react";
import { acierta, azar, CUANTAS, FAMOSAS, nocheDe, PRIMERAS, sortear } from "./noches";

/** Cien noches al azar, cada una con su pizza: ¿cuántas «anunciaron» algo grande solo por casualidad? */
const MES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
export function Pizza() {
    const [noches, setNoches] = useState(PRIMERAS), [plazo, setPlazo] = useState(3), id = useId();
    const n = noches.filter((x) => acierta(x, plazo)).length, famosas = FAMOSAS.map((f) => ({ f, dia: `${Number(f.slice(8))} ${MES[Number(f.slice(5, 7)) - 1]}`, anio: f.slice(0, 4), si: acierta(nocheDe(f), plazo) })), dias = plazo === 1 ? "al día siguiente" : `en los ${plazo} días siguientes`;
    return (
        <div className="hm-experimento pz" role="group" aria-labelledby={`${id}t`}>
            <div className="pz-noches" role="img" aria-label={`${n} de ${CUANTAS} noches al azar tuvieron un día grande ${dias}`}>{noches.map((x, i) => <i key={i} data-si={acierta(x, plazo) || undefined} />)}</div>
            <div className="pz-lado">
                <h2 id={`${id}t`}>Pide una pizza cualquier noche</h2>
                <p>Son {CUANTAS} noches al azar entre 1986 y 2026. Se llena la que tuvo un día de gran tensión en el mundo dentro del plazo.</p>
                <p className="pz-cuenta" role="status"><b>{n} de {CUANTAS}</b> «lo anunciaron»</p>
                <label htmlFor={`${id}p`}>Plazo para acertar: <b>{plazo} {plazo === 1 ? "día" : "días"}</b></label>
                <input id={`${id}p`} type="range" min={1} max={14} value={plazo} onChange={(e) => setPlazo(Number(e.target.value))} aria-valuetext={`${plazo} ${plazo === 1 ? "día" : "días"}`} />
                <button type="button" className="boton linea" onClick={() => setNoches(sortear())}>Otras {CUANTAS} noches</button>
            </div>
            <div className="pz-famosas">
                <h3>Las noches que cuenta la leyenda</h3>
                <ul>{famosas.map((f) => <li key={f.f}><i data-si={f.si || undefined} /><span>{f.dia}<br />{f.anio}<span className="pz-dice">{f.si ? ": acierta" : ": no acierta"}</span></span></li>)}</ul>
                <p>Aciertan {famosas.filter((f) => f.si).length} de {famosas.length}. Pero se eligieron después, sabiendo lo que pasó. De todas las noches de esos años acierta el {(100 * azar(plazo)).toLocaleString("es-CL", { maximumFractionDigits: 0 })}{"\u00a0"}%.</p>
            </div>
        </div>
    );
}
