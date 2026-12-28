"use client";

import { useId, useState, type CSSProperties } from "react";
import { sinCortes } from "@/lib/sin-cortes";
import { foto, hectareas, LUGARES, mancha } from "./lugares";

/** La foto de antes sobre la de después, con una línea que se arrastra. Encima de la segunda, lo que el modelo marca como cambiado. */
export function Comparar() {
    const [cual, setCual] = useState(0), [corte, setCorte] = useState(50), [marcar, setMarcar] = useState(true), id = useId(), l = LUGARES[cual]!, ha = hectareas(l);
    return (
        <div className="hm-experimento tr" role="group" aria-labelledby={`${id}t`}>
            <div className="tr-foto" style={{ "--corte": `${corte}%` } as CSSProperties}>
                <img src={foto(l, "despues")} width={1024} height={1024} alt={`${l.nombre} desde el satélite, ${l.despues[1].toLowerCase()}`} />
                {marcar && <span className="tr-mancha" style={{ maskImage: `url(${mancha(l)})` }} />}
                <img className="tr-antes" src={foto(l, "antes")} width={1024} height={1024} alt={`El mismo lugar, ${l.antes[1].toLowerCase()}`} />
                <span className="tr-fecha">{l.antes[1]}</span><span className="tr-fecha">{l.despues[1]}</span>
                <span className="tr-linea" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m9 6-6 6 6 6M15 6l6 6-6 6" /></svg></span>
                <input type="range" min={0} max={100} value={corte} onChange={(e) => setCorte(Number(e.target.value))} aria-label="Cuánto se ve de la foto de antes" aria-valuetext={`${corte} % de la foto de antes`} />
            </div>
            <div className="tr-lado">
                <h2 id={`${id}t`}>Mueve la línea</h2>
                <fieldset className="tr-lugares" aria-label="Lugar">
                    {LUGARES.map((x, i) => <label key={x.id}><input type="radio" name={`${id}l`} checked={i === cual} onChange={() => setCual(i)} /><span>{x.nombre}</span> <span>{x.que}</span></label>)}
                </fieldset>
                <div className="tr-dato" role="status">
                    <p><b>{ha ? `${ha.toLocaleString("es-CL")} hectáreas marcadas` : "Nada marcado"}</b> de 10.486</p>
                    <p>{sinCortes(l.dato)}</p>
                </div>
                <label className="tr-marcar"><input type="checkbox" checked={marcar} onChange={(e) => setMarcar(e.target.checked)} />Marcar lo que cambió</label>
            </div>
        </div>
    );
}
