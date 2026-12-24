"use client";

import { useRef, useState } from "react";
import { FRASE, parecido, ritmo } from "./senas";

/** La forma de teclear: la misma frase varias veces, y cuánto se parecen los ritmos. Todo queda en la memoria de la pestaña. */
interface Vuelta { quien: "yo" | "otra"; ritmo: number[] }
const NOMBRE = { yo: "Tú", otra: "La otra persona" };

export function Ritmo() {
    const [texto, setTexto] = useState(""), [vueltas, setVueltas] = useState<Vuelta[]>([]), [quien, setQuien] = useState<"yo" | "otra">("yo"), [aviso, setAviso] = useState(""), tiempos = useRef<number[]>([]), campo = useRef<HTMLInputElement>(null);
    const reiniciar = (m = "") => { tiempos.current = []; setTexto(""); setAviso(m); };
    function escribe(v: string) {
        v = v.toLowerCase(); if (!v) { reiniciar(); return; }
        if (!FRASE.startsWith(v)) { reiniciar("Se cruzó una letra. Empieza la frase de nuevo."); return; }
        if (v.length > texto.length + 1) { reiniciar("Tu teclado completó la palabra solo. Escríbela letra por letra."); return; }
        if (v.length <= texto.length) { reiniciar("Al borrar se pierde el ritmo. Empieza la frase de nuevo."); return; }
        tiempos.current.push(performance.now()); setTexto(v); setAviso("");
        if (v === FRASE) { const r = ritmo(tiempos.current); setVueltas((x) => [...x, { quien, ritmo: r }].slice(-6)); reiniciar(); }
    }
    const base = vueltas.find((v) => v.quien === "yo"), tope = 1.15, W = 640, H = 170, linea = (r: number[]) => r.map((v, i) => `${i ? "L" : "M"}${(12 + (i / (r.length - 1)) * (W - 24)).toFixed(1)} ${(H / 2 - (Math.max(-tope, Math.min(tope, v)) / tope) * (H / 2 - 12)).toFixed(1)}`).join("");
    const mias = vueltas.filter((v) => v.quien === "yo").length, comparadas = base ? vueltas.filter((v) => v !== base) : [];
    return (
        <div className="hm-experimento hu-ritmo">
            <label htmlFor="hu-frase">{mias < 2 ? `Escribe esta frase ${mias ? "otra vez" : "dos veces"}, como escribes siempre` : quien === "otra" ? "Ahora, que la escriba la otra persona" : "Escríbela otra vez, o pásale el teclado a alguien"}</label>
            <p className="hu-frase" aria-hidden="true"><b>{FRASE.slice(0, texto.length).replace(/ $/, "\u00a0")}</b>{FRASE.slice(texto.length)}</p>
            <input id="hu-frase" ref={campo} value={texto} onChange={(e) => escribe(e.target.value)} onPaste={(e) => e.preventDefault()} autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} aria-describedby="hu-aviso" placeholder={FRASE} />
            <p id="hu-aviso" className="hm-nota" role="status">{aviso || (vueltas.length ? "" : "Los tiempos quedan en la memoria de esta pestaña y se borran al cerrarla.")}</p>
            {mias >= 2 && <div className="hm-opciones hu-quien" role="group" aria-label="Quién escribe">{(["yo", "otra"] as const).map((q) => <button key={q} type="button" className="boton linea chico" aria-pressed={quien === q} onClick={() => { setQuien(q); reiniciar(); campo.current?.focus(); }}>{q === "yo" ? "Sigo yo" : "Escribe otra persona"}</button>)}</div>}
            {vueltas.length > 0 && <figure>
                <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="El ritmo de cada vuelta: arriba, las letras que costaron más"><line x1="12" x2={W - 12} y1={H / 2} y2={H / 2} className="ap-guia" />{vueltas.map((v, i) => <path key={i} d={linea(v.ritmo)} data-quien={v.quien} />)}</svg>
                <figcaption className="hm-nota">Cada línea es una vuelta. Sube donde te demoraste más entre una letra y la siguiente.</figcaption>
            </figure>}
            {comparadas.length > 0 && <ul className="hu-parecidos">{comparadas.map((v, i) => { const p = parecido(base!.ritmo, v.ritmo); return <li key={i} data-quien={v.quien}><span>{NOMBRE[v.quien]}</span><i style={{ transform: `scaleX(${Math.max(0.004, p)})` }} /><b>{p.toLocaleString("es-CL", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b></li>; })}</ul>}
            {comparadas.length > 0 && <p className="hm-nota">Parecido con tu primera vuelta: 1 es el mismo ritmo y 0 es nada en común. Es una cuenta simple, con una sola frase: sirve para ver la idea y no para reconocer a nadie.</p>}
        </div>
    );
}
