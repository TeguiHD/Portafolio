"use client";

import { useEffect, useId, useRef, useState } from "react";
import { LARGO, OIDOS, REAL, type Oido } from "./caso";
import { NUMERO } from "./idioma";
import { pct, Teclas } from "./Teclas";

const RUIDOS: [Oido["ruido"], string][] = [["limpio", "Nada"], ["suave", "Ruido suave"], ["fuerte", "Tan fuerte como las teclas"]];
const enNumeros = (s: string) => [...s].map((c) => NUMERO[c]!), ESCRITO = enNumeros(REAL[0]);
const cuantas = (t: readonly number[], ms: number) => { let n = 0; while (n < t.length && t[n]! <= ms) n++; return n; };

/** Una grabación real: lo que alguien escribió y lo que se reconstruye de su sonido. Se lee sin apretar nada. */
export function Caso() {
    const [ruido, setRuido] = useState<Oido["ruido"]>("limpio"), [saben, setSaben] = useState(300), [suena, setSuena] = useState(false), [ms, setMs] = useState<number | null>(null), [falla, setFalla] = useState(false);
    const audio = useRef<HTMLAudioElement>(null), id = useId(), o = OIDOS.find((x) => x.ruido === ruido && x.teclas === saben)!, [texto, tiempos, bien] = o.oido;
    useEffect(() => {
        if (!suena) return; let q = 0; const mira = () => { const a = audio.current; if (a) setMs(Math.floor((a.currentTime * 1000) / 40) * 40); q = requestAnimationFrame(mira); }; q = requestAnimationFrame(mira); return () => cancelAnimationFrame(q);
    }, [suena]);
    function tocar() { const a = audio.current; if (!a) return; if (suena) return a.pause(); setFalla(false); a.play().catch(() => setFalla(true)); }
    function cambiar(r: Oido["ruido"]) { audio.current?.pause(); setRuido(r); setMs(null); }
    return (
        <div className="hm-experimento td" role="group" aria-labelledby={`${id}t`}>
            <h2 id={`${id}t`}>Una persona copiando un correo</h2>
            <p className="hm-nota">El programa conoce sus primeras {saben.toLocaleString("es-CL")} teclas. De ahí en adelante solo oye.</p>
            <div className="td-toca">
                <button type="button" className="boton lleno" onClick={tocar}>{suena ? "Pausar" : "Escuchar"}</button>
                <div className="td-avance" aria-hidden="true"><i style={{ transform: `scaleX(${(ms ?? 0) / LARGO})` }} /></div>
                <audio ref={audio} src={`/investigacion/teclado-${ruido}.mp3`} preload="none" onPlay={() => setSuena(true)} onPause={() => setSuena(false)} onEnded={() => { setSuena(false); setMs(null); }} onError={() => { if (audio.current?.currentSrc) setFalla(true); }} />
            </div>
            {falla && <p className="hm-nota td-error" role="alert">No se pudo cargar el audio. Revisa la conexión y vuelve a intentarlo.</p>}
            <Teclas titulo="Lo que escribió" teclas={ESCRITO} ya={ms === null ? undefined : cuantas(REAL[1], ms)} resumen="Un trozo de un correo en inglés." />
            <Teclas titulo="Lo que se oyó" teclas={enNumeros(texto)} bien={[...bien].map((b) => b === "1")} ya={ms === null ? undefined : cuantas(tiempos, ms)} resumen={`El mismo trozo, con ${[...bien].filter((b) => b === "0").length} teclas equivocadas de ${bien.length}.`} />
            <p className="td-acierto" role="status">Acertó <b>{pct(o.acierto)}</b> de sus últimas 300 teclas.</p>
            <div className="td-opciones">
                <fieldset><legend>Qué más suena en la pieza</legend>{RUIDOS.map(([v, n]) => <label key={v}><input type="radio" name={`${id}r`} checked={ruido === v} onChange={() => cambiar(v)} />{n}</label>)}</fieldset>
                <fieldset><legend>Teclas que ya conoce</legend>{[300, 1000].map((v) => <label key={v}><input type="radio" name={`${id}n`} checked={saben === v} onChange={() => setSaben(v)} />{v.toLocaleString("es-CL")}</label>)}</fieldset>
            </div>
        </div>
    );
}
