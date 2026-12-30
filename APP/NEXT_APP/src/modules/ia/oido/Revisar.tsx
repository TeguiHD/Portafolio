"use client";

import { useEffect, useMemo, useRef, useState, type ChangeEvent, type CSSProperties, type DragEvent } from "react";
import { bajarTexto, megas, reloj } from "../comun";
import { leerAudio, revisar, type Modelo } from "./escucha";
import { aPlanilla, type Ajustes } from "./guardado";
import { cuenta, dura, HZ, PASO_S, sonido, sucesosDe } from "./oido";
import { Elegir } from "./Partes";

const MAX_MIN = 60, MAX_MB = 300;
type Fase = { t: "nada" } | { t: "leyendo" } | { t: "modelo"; cargado: number } | { t: "oyendo"; hecho: number } | { t: "listo" } | { t: "error"; mensaje: string };
interface Oido { url: string; nombre: string; video: boolean; segundos: number; p: Float32Array }

function duracionDe(f: File): Promise<number | null> {
    return new Promise((ok) => {
        const u = URL.createObjectURL(f), a = document.createElement("video"), fin = (d: number | null) => { URL.revokeObjectURL(u); a.removeAttribute("src"); ok(d); };
        a.preload = "metadata"; a.onloadedmetadata = () => fin(Number.isFinite(a.duration) ? a.duration : null); a.onerror = () => fin(null); setTimeout(() => fin(null), 6000); a.src = u;
    });
}

/** Un audio ya grabado, o el sonido de un video: qué suena, cuándo empieza y cuánto dura. Cambiar el modo vuelve a leer lo mismo sin pasar otra vez por el modelo. */
export function Revisar({ ajustes, cambiar, cargar, modelo, pesoMB }: { ajustes: Ajustes; cambiar: (n: Partial<Ajustes>) => void; cargar: (alAvanzar: (b: number) => void) => Promise<void>; modelo: Modelo; pesoMB: number }) {
    const [fase, setFase] = useState<Fase>({ t: "nada" }), [r, setR] = useState<Oido | null>(null), [encima, setEncima] = useState(false);
    const elegir = useRef<HTMLInputElement>(null), medio = useRef<HTMLVideoElement>(null), turno = useRef(0);
    useEffect(() => () => { turno.current++; }, []);
    useEffect(() => () => { if (r) URL.revokeObjectURL(r.url); }, [r]);
    const l = useMemo(() => (r ? sucesosDe(r.p, ajustes.sonidos, ajustes.fineza) : []), [r, ajustes.sonidos, ajustes.fineza]), resumen = useMemo(() => cuenta(l), [l]);

    async function abrir(f: File) {
        const mio = ++turno.current, vigente = () => turno.current === mio, mal = (mensaje: string) => { if (vigente()) setFase({ t: "error", mensaje }); };
        setR(null); setFase({ t: "leyendo" });
        if (f.size > MAX_MB * 1e6) return mal(`El archivo pesa más de ${MAX_MB} MB. Prueba con uno más corto.`);
        const largo = await duracionDe(f); if (!vigente()) return;
        if (largo && largo > MAX_MIN * 60 + 1) return mal(`Dura más de ${MAX_MIN} minutos. Córtalo en partes y revisa una a la vez.`);
        let audio: Float32Array;
        try { audio = await leerAudio(f); } catch { return mal("No se pudo leer ese archivo. Prueba con MP3, M4A, WAV, OGG, WebM o MP4."); }
        if (!vigente()) return;
        if (audio.length < HZ / 4) return mal("El audio es demasiado corto.");
        try { await cargar((cargado) => { if (vigente()) setFase({ t: "modelo", cargado }); }); } catch { return mal("No se pudo cargar el modelo. Revisa la conexión y vuelve a intentarlo."); }
        if (!vigente()) return;
        setFase({ t: "oyendo", hecho: 0 });
        try {
            const p = await revisar(audio, modelo, (hecho) => { if (vigente()) setFase({ t: "oyendo", hecho }); }, vigente); if (!p) return;
            setR({ url: URL.createObjectURL(f), nombre: f.name, video: f.type.startsWith("video/"), segundos: audio.length / HZ, p }); setFase({ t: "listo" });
        } catch { mal("No se pudo revisar el audio. Vuelve a intentarlo."); }
    }
    const alElegir = (e: ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void abrir(f); };
    const alSoltar = (e: DragEvent) => { e.preventDefault(); setEncima(false); const f = e.dataTransfer.files[0]; if (f) void abrir(f); };
    const ir = (s: number) => { const m = medio.current; if (!m) return; m.currentTime = Math.max(0, s - 1); void m.play().catch(() => {}); };
    const bajar = () => bajarTexto(`${r!.nombre.replace(/\.[^.]+$/, "")}-sonidos.csv`, aPlanilla(["Desde", "Hasta", "Sonido", "Segundos"], l.map((s) => [reloj(s.de), reloj(s.a), sonido(s.clave)!.nombre, String(Math.round(s.a - s.de))])), "text/csv");
    const ocupado = fase.t === "leyendo" || fase.t === "modelo" || fase.t === "oyendo";
    return (
        <>
            <div className="oi-soltar" data-encima={encima || undefined} onDragOver={(e) => { e.preventDefault(); setEncima(true); }} onDragLeave={() => setEncima(false)} onDrop={alSoltar}>
                <button type="button" className="boton lleno" disabled={ocupado} onClick={() => elegir.current?.click()}>{r ? "Elegir otro" : "Elegir un audio o un video"}</button>
                <p className="ia-nota">O arrástralo aquí. Hasta {MAX_MIN} minutos. Se revisa en tu equipo, no se sube a ninguna parte.</p>
                <input ref={elegir} type="file" accept="audio/*,video/*" hidden onChange={alElegir} />
            </div>
            <div className="ia-estado" role="status">
                {fase.t === "leyendo" && <p>Leyendo el audio…</p>}
                {fase.t === "modelo" && (<><p>Bajando el modelo: {megas(fase.cargado)} de unos {pesoMB}&nbsp;MB</p><progress max={pesoMB * 1e6} value={Math.min(fase.cargado, pesoMB * 1e6)} aria-label="Descarga del modelo" /></>)}
                {fase.t === "oyendo" && (<><p>Escuchando: {Math.round(fase.hecho * 100)}&nbsp;%</p><progress max={1} value={fase.hecho} aria-label="Avance" /></>)}
                {fase.t === "error" && <p className="ia-error">{fase.mensaje}</p>}
            </div>
            <Elegir ajustes={ajustes} cambiar={cambiar} />
            {r && (
                <div className="oi-hallado" role="group" aria-label={`Lo que suena en ${r.nombre}`}>
                    <h3 className="ia-subtitulo">{l.length ? `${l.length === 1 ? "Un sonido" : `${l.length} sonidos`} en ${dura(r.segundos)}` : `Nada de lo elegido en ${dura(r.segundos)}`}</h3>
                    <video ref={medio} src={r.url} controls playsInline preload="metadata" data-audio={!r.video || undefined}><track kind="captions" /></video>
                    {resumen.length > 0 && (
                        <ul className="oi-pistas">
                            {resumen.map((x) => (
                                <li key={x.clave}>
                                    <span>{x.nombre} <small>{x.n === 1 ? "una vez" : `${x.n} veces`}</small></span>
                                    <div aria-hidden="true">{l.filter((s) => s.clave === x.clave).map((s) => <i key={s.de} style={{ "--de": s.de / r.segundos, "--a": Math.min(1, s.a / r.segundos) } as CSSProperties} onClick={() => ir(s.de)} />)}</div>
                                </li>
                            ))}
                        </ul>
                    )}
                    {l.length > 0 && (
                        <>
                            <ol className="oi-historia">{l.map((s) => <li key={`${s.de}-${s.clave}`}><button type="button" onClick={() => ir(s.de)} aria-label={`Oír desde ${reloj(s.de)}: ${sonido(s.clave)!.nombre}`}>{reloj(s.de)}</button> <span>{sonido(s.clave)!.nombre}{s.a - s.de > PASO_S * 3 && <small> {dura(s.a - s.de)}</small>}</span></li>)}</ol>
                            <div className="oi-hacer"><button type="button" onClick={bajar}>Bajar como planilla</button></div>
                        </>
                    )}
                    {!l.length && <p className="ia-nota">Prueba con más sonidos o con «Todo lo que parezca».</p>}
                </div>
            )}
        </>
    );
}
