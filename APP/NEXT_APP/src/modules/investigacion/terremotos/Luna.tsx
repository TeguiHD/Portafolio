"use client";

import { useState } from "react";
import { LUNA } from "./alarma";

/** Los mismos sismos repartidos por fase de la luna, con sus réplicas y sin ellas. */
const FASES = ["Nueva", "", "Creciente", "", "Llena", "", "Menguante", ""];
export function Luna() {
    const [con, setCon] = useState(true), cuentas = con ? LUNA.con : LUNA.sin, total = cuentas.reduce((a, b) => a + b, 0), parejo = 1 / 8;
    return (
        <figure className="te-luna">
            <label><input type="checkbox" checked={con} onChange={(e) => setCon(e.target.checked)} />Contar también las réplicas</label>
            <div role="img" aria-label={`Sismos por fase de la luna, ${con ? "con" : "sin"} réplicas: ${cuentas.map((v, i) => `${FASES[i] ? `${FASES[i]!.toLowerCase()} ` : ""}${v}`).join(", ")}`}>
                {cuentas.map((v, i) => <span key={i}><i style={{ height: `${(100 * v) / total / 0.2}%` }}><b>{v}</b></i></span>)}
                <em style={{ bottom: `${(100 * parejo) / 0.2}%` }} />
            </div>
            <div className="te-fases" aria-hidden="true">{FASES.map((f, i) => <span key={i}>{f}</span>)}</div>
            <figcaption role="status">{con ? "3.102 sismos. Parece que en luna llena tiembla más." : "872 sismos. Las diferencias que quedan son las que da el azar."}</figcaption>
        </figure>
    );
}
