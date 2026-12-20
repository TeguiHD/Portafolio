"use client";

import { useState } from "react";
import { combinaciones } from "./pin";

/** Un teclado simulado: se escribe un PIN inventado y queda solo lo que alguien vería después, las teclas tocadas. */
const TECLAS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0"];
export function Pin() {
    const [largo, setLargo] = useState(4);
    const [pin, setPin] = useState("");
    const listo = pin.length === largo, marcas = new Set(pin), n = combinaciones(largo, marcas.size);
    const tocar = (t: string) => setPin((p) => (p.length < largo ? p + t : p));
    return (
        <div className="se-pin" data-listo={listo || undefined}>
            <div className="se-teclado" role="group" aria-label="Teclado simulado">
                {TECLAS.map((t, i) => (t ? <button key={t} type="button" disabled={listo} data-marca={(listo && marcas.has(t)) || undefined} aria-label={listo && marcas.has(t) ? `${t}, marcada` : t} onClick={() => tocar(t)}>{t}</button> : <i key={i} />))}
            </div>
            <div className="se-dice">
                <p className="hm-grande" role="status">{!listo ? `Escribe un PIN inventado de ${largo} cifras` : `Quedan ${n.toLocaleString("es-CL")} PIN posibles de ${(10 ** largo).toLocaleString("es-CL")}`}</p>
                {!listo ? <p aria-label={`${pin.length} de ${largo} cifras`}>{"●".repeat(pin.length)}{"○".repeat(largo - pin.length)}</p> : (
                    <p>Las huellas delatan {marcas.size === 1 ? "una tecla" : `${marcas.size} teclas`}, no el orden. {marcas.size === largo
                        ? `Con una cifra repetida quedarían ${combinaciones(largo, largo - 1).toLocaleString("es-CL")}: más dudas, aunque toques menos teclas.`
                        : marcas.size === 1 ? "Con una sola cifra repetida no queda ninguna duda." : `Sin repetir ninguna habrían quedado ${combinaciones(largo, largo).toLocaleString("es-CL")}.`} Limpiar la pantalla, o un teclado que cambie de orden, borra esa pista.</p>
                )}
                <div className="hm-botones">
                    <button type="button" className="boton linea chico" disabled={!pin} onClick={() => setPin("")}>Probar otro</button>
                    <label>Largo <select value={largo} onChange={(e) => { setLargo(Number(e.target.value)); setPin(""); }}>{[4, 5, 6].map((x) => <option key={x} value={x}>{x} cifras</option>)}</select></label>
                </div>
            </div>
        </div>
    );
}
