"use client";

import { useEffect, useId, useRef, useState } from "react";
import { megas } from "../comun";
import { Escucha } from "./escucha";
import type { Que } from "./oido";
import { aprender, limpiarNombre, NOMBRE_MAX, PROPIOS_MAX, type Falla, type Propio, type Salidas } from "./propio";

const SEGUNDOS = 10;
type Fase = { t: "quieto" } | { t: "modelo"; cargado: number } | { t: "graba"; van: number } | { t: "aprende" } | { t: "listo"; nombre: string; dudoso: boolean } | { t: "error"; mensaje: string };
const FALLAS: Record<Falla, string> = {
    bajo: "Casi no se oyó nada. Acerca el equipo a lo que suena y graba de nuevo.",
    pocas: "Se oyó muy poco rato. Hazlo sonar tres veces mientras graba.",
    voz: "Sonó a una voz. Esto es para aparatos, puertas y otros ruidos, no para reconocer personas.",
};

/** «Un sonido tuyo»: se graba diez segundos, se guarda cómo suena y se vigila junto con los demás. */
export function Propios({ propios, cambiar, ocupado, cargar, salidas, pesoMB }: { propios: Propio[]; cambiar: (l: Propio[]) => void; ocupado: boolean; cargar: (alAvanzar: (b: number) => void) => Promise<void>; salidas: Salidas; pesoMB: number }) {
    const id = useId(), [nombre, setNombre] = useState(""), [abierto, setAbierto] = useState(false), [fase, setFase] = useState<Fase>({ t: "quieto" });
    const turno = useRef(0), e = useRef<Escucha | null>(null), corta = useRef<(() => void) | null>(null);
    useEffect(() => () => { turno.current++; corta.current?.(); e.current?.cerrar(); }, []);
    const enCurso = fase.t === "modelo" || fase.t === "graba" || fase.t === "aprende", limpio = limpiarNombre(nombre);

    async function grabar() {
        const mio = ++turno.current, vigente = () => turno.current === mio, mal = (mensaje: string) => { e.current?.cerrar(); e.current = null; if (vigente()) setFase({ t: "error", mensaje }); };
        // Nace con el clic: Safari no deja andar un contexto creado después de esperar.
        const ctx = new AudioContext(); void ctx.resume();
        try { await cargar((cargado) => { if (vigente()) setFase({ t: "modelo", cargado }); }); } catch { void ctx.close(); return mal("No se pudo cargar el modelo. Revisa la conexión y vuelve a intentarlo."); }
        let stream: MediaStream;
        try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } }); }
        catch (x) { void ctx.close(); return mal((x as DOMException)?.name === "NotFoundError" ? "No se encontró un micrófono." : "El navegador no dio permiso para usar el micrófono."); }
        const oye = new Escucha(ctx, async (_, __, pasos) => new Float32Array(pasos), () => {});
        if (!vigente()) { stream.getTracks().forEach((t) => t.stop()); return oye.cerrar(); }
        e.current = oye;
        try { await oye.conectar(ctx.createMediaStreamSource(stream), stream); } catch { stream.getTracks().forEach((t) => t.stop()); return mal("Este navegador no puede escuchar de corrido. Actualízalo o prueba con otro."); }
        const de = Date.now(); setFase({ t: "graba", van: 0 });
        await new Promise<void>((ok) => { const r = setInterval(() => { const van = (Date.now() - de) / 1000; if (van >= SEGUNDOS) corta.current?.(); else if (vigente()) setFase({ t: "graba", van }); }, 200); corta.current = () => { clearInterval(r); corta.current = null; ok(); }; });
        const audio = oye.ultimos(SEGUNDOS); oye.cerrar(); e.current = null; if (!vigente()) return;
        setFase({ t: "aprende" });
        try {
            const r = await aprender(audio, salidas); if (!vigente()) return;
            if ("falla" in r) return mal(FALLAS[r.falla]);
            cambiar([...propios, { clave: `propio-${Date.now().toString(36)}`, nombre: limpio, que: "avisar", m: r.m }]); setNombre(""); setAbierto(false); setFase({ t: "listo", nombre: limpio, dudoso: r.dudoso });
        } catch { mal("No se pudo revisar la grabación. Vuelve a intentarlo."); }
    }
    const dejar = () => { turno.current++; corta.current?.(); e.current?.cerrar(); e.current = null; setAbierto(false); setFase({ t: "quieto" }); };
    return (
        <div className="oi-propios" role="group" aria-labelledby={`${id}-t`}>
            <h3 className="ia-subtitulo" id={`${id}-t`}>Un sonido tuyo</h3>
            <p className="ia-nota">La lavadora que termina, el portón, el clic de tu mouse. Se guarda cómo suena, no la grabación.</p>
            {propios.length > 0 && <div>
                {propios.map((p) => (
                    <div key={p.clave} className="oi-sonido oi-propio" role="radiogroup" aria-labelledby={`${id}-${p.clave}`}>
                        <span id={`${id}-${p.clave}`}>{p.nombre}</span>
                        {([["avisar", "Avisa"], ["anotar", "Anota"], ["no", "No"]] as const).map(([q, n]) => <label key={q}><input type="radio" name={`${id}-${p.clave}`} checked={p.que === q} onChange={() => cambiar(propios.map((x) => (x.clave === p.clave ? { ...x, que: q as Que | "no" } : x)))} /><span>{n}</span></label>)}
                        <button type="button" disabled={ocupado} onClick={() => cambiar(propios.filter((x) => x.clave !== p.clave))} aria-label={`Borrar ${p.nombre}`}>Borrar</button>
                    </div>
                ))}
            </div>}
            {abierto ? (
                <form className="oi-ensenar" onSubmit={(x) => { x.preventDefault(); if (limpio && !enCurso && !ocupado) void grabar(); }}>
                    <label className="oi-campo"><span>Cómo se llama</span><input type="text" value={nombre} maxLength={NOMBRE_MAX} required autoFocus autoComplete="off" readOnly={enCurso} onChange={(x) => setNombre(x.target.value)} /></label>
                    <p className="ia-nota">Al empezar, hazlo sonar tres veces con una pausa entre medio. Graba {SEGUNDOS} segundos.</p>
                    <div className="ia-acciones">
                        {/* Con llaves distintas: si React recicla el botón, el mismo clic en «Ya sonó» alcanza a enviar el formulario otra vez. */}
                        {fase.t === "graba" ? <button key="ya" type="button" className="boton lleno" onClick={() => corta.current?.()}>Ya sonó</button> : <button key="grabar" type="submit" className="boton lleno" disabled={ocupado || enCurso || !limpio}>Grabar</button>}
                        <button type="button" className="boton linea" onClick={dejar}>Cancelar</button>
                    </div>
                </form>
            ) : propios.length < PROPIOS_MAX ? <button type="button" className="boton linea" disabled={ocupado} onClick={() => { setAbierto(true); setFase({ t: "quieto" }); }}>Enseñarle un sonido</button> : <p className="ia-nota">Caben {PROPIOS_MAX}. Borra uno para enseñarle otro.</p>}
            <div className="ia-estado" role="status">
                {fase.t === "modelo" && (<><p>Bajando el modelo: {megas(fase.cargado)} de unos {pesoMB}&nbsp;MB</p><progress max={pesoMB * 1e6} value={Math.min(fase.cargado, pesoMB * 1e6)} aria-label="Descarga del modelo" /></>)}
                {fase.t === "graba" && (<><p>Grabando</p><progress max={SEGUNDOS} value={fase.van} aria-label="Tiempo grabado" /></>)}
                {fase.t === "aprende" && <p>Aprendiendo…</p>}
                {fase.t === "listo" && <p>Listo: avisará cuando suene {fase.nombre}.{fase.dudoso && " Se parece a lo que se oye de fondo y puede avisar de más: si pasa, bórralo y grábalo más cerca."}</p>}
                {fase.t === "error" && <p className="ia-error">{fase.mensaje}</p>}
            </div>
        </div>
    );
}
