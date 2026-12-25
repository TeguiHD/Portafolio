"use client";

import { useEffect, useId, useRef } from "react";
import type { Paso } from "./guia";

/**
 * La guía, debajo de la consola: una pregunta con tres caminos. El que sirve escribe su comando y queda explicado; los otros
 * dicen por qué no y se puede elegir de nuevo.
 */
export function Guia({ pasos, paso, malas, hecho, alElegir, alSeguir }: { pasos: readonly Paso[]; paso: number; malas: number[]; hecho: boolean; alElegir(k: number): void; alSeguir(): void }) {
    const p = pasos[paso], id = useId(), pregunta = useRef<HTMLParagraphElement>(null), lee = useRef<HTMLParagraphElement>(null), primera = useRef(true), ultimo = paso === pasos.length - 1;
    // Al cambiar de paso, quien usa teclado o lector de pantalla queda donde sigue la lectura.
    useEffect(() => { if (primera.current) { primera.current = false; return; } (hecho ? lee : pregunta).current?.focus({ preventScroll: true }); }, [paso, hecho]);
    return (
        <div className="tn-guia" role="group" aria-labelledby={`${id}-p`} data-paso={paso + 1}>
            <p className="tn-paso">Paso {paso + 1} de {pasos.length}</p>
            {hecho ? <>
                <p id={`${id}-p`} ref={lee} tabIndex={-1} className="tn-pregunta">{p.lee}</p>
                <dl className="tn-partes">{p.partes.map(([c, q]) => <div key={c}><dt><code>{c}</code></dt><dd>{q}</dd></div>)}</dl>
                <button type="button" className="boton lleno" onClick={alSeguir}>{ultimo ? "Ver qué había pasado" : "Seguir"}</button>
            </> : <>
                <p id={`${id}-p`} ref={pregunta} tabIndex={-1} className="tn-pregunta">{p.pregunta}</p>
                {p.palabras?.map(([t, q]) => <p key={t} className="tn-palabra"><b>{t}:</b> {q}</p>)}
                <ul className="tn-opciones">{p.opciones.map((o, k) => {
                    const mala = malas.includes(k);
                    return <li key={o.dice} data-mala={mala || undefined}><button type="button" aria-disabled={mala || undefined} aria-describedby={mala ? `${id}-${k}` : undefined} onClick={() => { if (!mala) alElegir(k); }}>{o.dice}</button><p id={`${id}-${k}`} role="status">{mala ? o.porque : ""}</p></li>;
                })}</ul>
            </>}
        </div>
    );
}
