"use client";

import { useState } from "react";
import { palabras, tapar, type Pregunta } from "@/lib/repaso/preguntas";

function Palabras({ p, alTapar }: { p: Pregunta; alTapar: (h: { de: number; a: number }) => void }) {
    const l = palabras(p.frase); let va = 0;
    return (
        <p className="re-frase re-eligiendo">
            {l.map((w, i) => { const antes = p.frase.slice(va, w.de); va = w.a; const dentro = w.a > p.de && w.de < p.a; return <span key={w.de}>{antes}<button type="button" aria-pressed={dentro} onClick={() => alTapar(tapar(p, i))}>{p.frase.slice(w.de, w.a)}</button></span>; })}
            {p.frase.slice(va)}
        </p>
    );
}

/** Las preguntas que salieron de los apuntes, antes de guardarlas: se botan las malas y se cambia lo tapado. */
export function Preguntas({ lista, alCambiar, alQuitar }: { lista: readonly Pregunta[]; alCambiar: (p: Pregunta, h: { de: number; a: number }) => void; alQuitar: (p: Pregunta) => void }) {
    const [abierta, setAbierta] = useState<string | null>(null);
    return (
        <ul className="re-lista">
            {lista.map((p) => {
                const elige = abierta === p.frase, respuesta = p.frase.slice(p.de, p.a);
                return (
                    <li key={p.frase}>
                        {elige ? <Palabras p={p} alTapar={(h) => alCambiar(p, h)} /> : <p className="re-frase">{p.frase.slice(0, p.de)}<mark>{respuesta}</mark>{p.frase.slice(p.a)}</p>}
                        <div className="re-botones re-suaves">
                            <button type="button" className="cl-boton" aria-expanded={elige} onClick={() => setAbierta(elige ? null : p.frase)}>{elige ? "Listo" : "Tapar otra cosa"}</button>
                            <button type="button" className="cl-boton" aria-label={`Quitar la pregunta sobre ${respuesta}`} onClick={() => alQuitar(p)}>Quitar</button>
                        </div>
                    </li>
                );
            })}
        </ul>
    );
}
