"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { RUTAS_IA } from "@/lib/ia";
import { megas, useDocumentoPropio } from "../comun";
import { a16k, ahora as queSuena, GRUPOS, MUESTRAS, Vigia, type Aviso } from "./oido";

/**
 * «Oído»: escucha con el micrófono y avisa en la pantalla, con vibración en el teléfono, cuando suena algo que se eligió
 * vigilar (timbre, llanto, alarma...). YAMNet corre en public/ia/oido.worker.js; el audio no se graba ni sale del equipo.
 */
const PESO_MB = 22;
const POR_SEGUNDO = 2;

type Estado = { t: "quieto" } | { t: "modelo"; cargado: number } | { t: "oyendo"; prueba: boolean } | { t: "error"; mensaje: string };
type Mensaje = { tipo: "progreso"; cargado: number } | { tipo: "listo" } | { tipo: "puntajes"; id: number; p: Float32Array } | { tipo: "error"; id?: number; mensaje: string };
interface Escucha { ctx: AudioContext; stream: MediaStream | null; analizador: AnalyserNode; reloj: number; candado: WakeLockSentinel | null }

const hora = (t: number) => new Date(t).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

/** Grabaciones de dominio público (Wikimedia Commons) para probar sin esperar a que suene algo de verdad. */
const EJEMPLOS = [
    { clave: "timbre", boton: "Probar con un timbre", archivo: "/ia/oido-timbre.mp3", volumen: 0.8 },
    { clave: "alarma", boton: "Probar con una alarma de humo", archivo: "/ia/oido-alarma.mp3", volumen: 0.35 },
] as const;

export function Oido() {
    useDocumentoPropio("/ia/oido");
    const [estado, setEstado] = useState<Estado>({ t: "quieto" });
    const [vigila, setVigila] = useState(() => new Set(GRUPOS.filter((g) => g.base).map((g) => g.clave)));
    const [aviso, setAviso] = useState<Aviso | null>(null);
    const [historia, setHistoria] = useState<Aviso[]>([]);
    const [suena, setSuena] = useState<ReturnType<typeof queSuena>>([]);
    const worker = useRef<Worker | null>(null);
    const listo = useRef(false);
    const escucha = useRef<Escucha | null>(null);
    const vigia = useRef(new Vigia(vigila));
    const titulo = useRef("");
    vigia.current.vigila = vigila;

    const parar = () => {
        const e = escucha.current; escucha.current = null;
        if (!e) return;
        clearInterval(e.reloj); e.stream?.getTracks().forEach((t) => t.stop()); void e.ctx.close(); void e.candado?.release();
        setSuena([]);
    };
    useEffect(() => () => { parar(); worker.current?.terminate(); worker.current = null; if (titulo.current) document.title = titulo.current; }, []);
    // Con un aviso sin ver, el título de la pestaña también lo dice.
    useEffect(() => {
        if (!titulo.current) titulo.current = document.title;
        document.title = aviso ? `${aviso.nombre}: ${titulo.current}` : titulo.current;
    }, [aviso]);

    const pedir = (m: object, alMensaje: (m: Mensaje) => void, transferir: Transferable[] = []) => {
        if (!worker.current) {
            worker.current = new Worker(RUTAS_IA.workerOido, { type: "module" });
            worker.current.addEventListener("error", () => { worker.current = null; listo.current = false; parar(); setEstado({ t: "error", mensaje: "No se pudo cargar el modelo. Revisa la conexión y vuelve a intentarlo." }); });
        }
        const w = worker.current, oir = (e: MessageEvent<Mensaje>) => alMensaje(e.data);
        w.addEventListener("message", oir); w.postMessage(m, transferir);
        return () => w.removeEventListener("message", oir);
    };
    const cargar = () => new Promise<void>((ok, mal) => {
        if (listo.current) return ok();
        setEstado({ t: "modelo", cargado: 0 });
        const soltar = pedir({ tipo: "cargar" }, (m) => {
            if (m.tipo === "progreso") setEstado({ t: "modelo", cargado: m.cargado });
            else if (m.tipo === "listo") { soltar(); listo.current = true; ok(); }
            else if (m.tipo === "error" && m.id === undefined) { soltar(); mal(new Error(m.mensaje)); }
        });
    });

    /** Lee lo nuevo del analizador cada cuarto de segundo y, dos veces por segundo, le pasa el último segundo a YAMNet. */
    function escuchar(ctx: AudioContext, analizador: AnalyserNode, stream: MediaStream | null, prueba: boolean) {
        const hz = ctx.sampleRate, tramo = new Float32Array(analizador.fftSize), largo = Math.ceil((MUESTRAS / 16000) * hz) + 8, buffer = new Float32Array(largo);
        let lleno = 0, antes = ctx.currentTime, enviado = 0, id = 0, ocupado = false;
        const reloj = window.setInterval(() => {
            const t = ctx.currentTime, nuevas = Math.min(tramo.length, Math.round((t - antes) * hz)); antes = t;
            if (nuevas <= 0) return;
            analizador.getFloatTimeDomainData(tramo);
            buffer.copyWithin(0, nuevas); buffer.set(tramo.subarray(tramo.length - nuevas), largo - nuevas); lleno = Math.min(largo, lleno + nuevas);
            if (lleno < largo || ocupado || t - enviado < 1 / POR_SEGUNDO) return;
            enviado = t; ocupado = true;
            const audio = a16k(buffer, hz).slice(-MUESTRAS), mio = ++id;
            if (audio.length < MUESTRAS) { ocupado = false; return; }
            const soltar = pedir({ tipo: "oir", id: mio, audio }, (m) => {
                if ((m.tipo !== "puntajes" && m.tipo !== "error") || m.id !== mio) return;
                soltar(); ocupado = false;
                if (m.tipo !== "puntajes" || !escucha.current) return;
                setSuena(queSuena(m.p));
                const nuevos = vigia.current.oir(m.p, Date.now());
                if (!nuevos.length) return;
                const a = nuevos.sort((x, y) => y.puntaje - x.puntaje)[0];
                setAviso(a); setHistoria((h) => [...nuevos, ...h].slice(0, 30));
                navigator.vibrate?.([300, 120, 300, 120, 300]);
            }, [audio.buffer]);
        }, 250);
        escucha.current = { ctx, stream, analizador, reloj, candado: null };
        // Que la pantalla no se apague mientras escucha.
        if ("wakeLock" in navigator) navigator.wakeLock.request("screen").then((c) => { if (escucha.current) escucha.current.candado = c; else void c.release(); }, () => {});
        setEstado({ t: "oyendo", prueba });
    }

    async function empezar() {
        parar();
        let stream: MediaStream;
        try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } }); }
        catch (e) { setEstado({ t: "error", mensaje: (e as DOMException)?.name === "NotFoundError" ? "No se encontró un micrófono." : "El navegador no dio permiso para usar el micrófono." }); return; }
        try { await cargar(); } catch { stream.getTracks().forEach((t) => t.stop()); setEstado({ t: "error", mensaje: "No se pudo cargar el modelo. Revisa la conexión y vuelve a intentarlo." }); return; }
        const ctx = new AudioContext(), analizador = ctx.createAnalyser(); analizador.fftSize = 32768;
        ctx.createMediaStreamSource(stream).connect(analizador);
        escuchar(ctx, analizador, stream, false);
    }
    async function probar(ejemplo: (typeof EJEMPLOS)[number]) {
        parar();
        // El contexto nace con el clic: Safari no deja sonar uno creado después de esperar la descarga del modelo.
        const ctx = new AudioContext(); void ctx.resume();
        let datos: ArrayBuffer;
        try { [datos] = await Promise.all([fetch(ejemplo.archivo).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); }), cargar()]); }
        catch { void ctx.close(); setEstado({ t: "error", mensaje: "No se pudo cargar el modelo o la prueba. Revisa la conexión y vuelve a intentarlo." }); return; }
        const analizador = ctx.createAnalyser(); analizador.fftSize = 32768;
        let audio: AudioBuffer;
        try { audio = await ctx.decodeAudioData(datos); } catch { void ctx.close(); setEstado({ t: "error", mensaje: "Este navegador no pudo leer la grabación de prueba." }); return; }
        // Pasa por el mismo analizador que el micrófono, y además se oye por los parlantes.
        const salida = ctx.createGain(); salida.gain.value = ejemplo.volumen; salida.connect(analizador); salida.connect(ctx.destination);
        setVigila((v) => v.has(ejemplo.clave) ? v : new Set(v).add(ejemplo.clave));
        escuchar(ctx, analizador, null, true);
        const fuente = ctx.createBufferSource(); fuente.buffer = audio; fuente.connect(salida);
        // Antes de sonar, un segundo de silencio llena lo que escucha el modelo.
        fuente.start(ctx.currentTime + 1.1);
        fuente.onended = () => setTimeout(() => { if (escucha.current?.ctx === ctx) { parar(); setEstado({ t: "quieto" }); } }, 1500);
    }
    const alternar = (clave: string) => setVigila((v) => { const n = new Set(v); if (n.has(clave)) n.delete(clave); else n.add(clave); return n; });

    const oyendo = estado.t === "oyendo";
    return (
        <div className="ia-caso oi-caso">
            <div className="oi-aviso" data-hay={aviso ? "" : undefined} role="alert" aria-live="assertive">
                {aviso ? (
                    <>
                        <p className="oi-que">{aviso.nombre}</p>
                        <p className="oi-cuando">A las {hora(aviso.t)}</p>
                        <button type="button" className="boton lleno" onClick={() => setAviso(null)}>Listo, ya lo vi</button>
                    </>
                ) : (
                    <p className="oi-calma">{oyendo ? (estado.prueba ? "Escuchando la prueba: en un segundo suena." : "Escuchando. Aquí aparece lo que suene.") : "Sin escuchar."}</p>
                )}
            </div>

            <div className="ia-acciones">
                {oyendo && !estado.prueba
                    ? <button type="button" className="boton linea" onClick={() => { parar(); setEstado({ t: "quieto" }); }}>Dejar de escuchar</button>
                    : <button type="button" className="boton lleno" onClick={() => void empezar()} disabled={estado.t === "modelo"}>Escuchar con el micrófono</button>}
                {EJEMPLOS.map((e) => (
                    <button key={e.clave} type="button" className="boton linea" onClick={() => void probar(e)} disabled={estado.t === "modelo" || oyendo}>{e.boton}</button>
                ))}
            </div>
            <div className="ia-estado" role="status">
                {estado.t === "modelo" && (<><p>Bajando el modelo: {megas(estado.cargado)} de unos {PESO_MB} MB</p><progress max={PESO_MB * 1e6} value={Math.min(estado.cargado, PESO_MB * 1e6)} aria-label="Descarga del modelo" /></>)}
                {estado.t === "error" && <p className="ia-error">{estado.mensaje}</p>}
            </div>

            <div className="oi-mesa">
                <fieldset className="oi-vigila">
                    <legend>Avisar cuando suene</legend>
                    <div className="oi-grupos">
                        {GRUPOS.map((g) => (
                            <label key={g.clave}><input type="checkbox" checked={vigila.has(g.clave)} onChange={() => alternar(g.clave)} /><span>{g.nombre}</span></label>
                        ))}
                    </div>
                </fieldset>
                <div className="oi-lado">
                    <h3 className="ia-subtitulo">Lo que oye ahora</h3>
                    <ol className="oi-ahora" aria-label="Los tres sonidos más altos ahora">
                        {(suena.length ? suena : GRUPOS.slice(0, 3).map((g) => ({ clave: g.clave, nombre: g.nombre, puntaje: 0 }))).map((s) => (
                            <li key={s.clave} style={{ "--p": Math.min(1, s.puntaje) } as CSSProperties}><span>{s.nombre}</span><b>{Math.round(s.puntaje * 100)}</b></li>
                        ))}
                    </ol>
                    <h3 className="ia-subtitulo">Avisos de esta sesión</h3>
                    {historia.length
                        ? <ol className="oi-historia">{historia.map((a, k) => <li key={`${a.t}-${a.clave}-${k}`}><time dateTime={new Date(a.t).toISOString()}>{hora(a.t)}</time> {a.nombre}</li>)}</ol>
                        : <p className="ia-nota">Todavía nada.</p>}
                </div>
            </div>
            <p className="ia-nota">
                Deja el teléfono o el computador cerca, con esta página abierta: la pantalla no se apaga mientras escucha. La primera vez baja el modelo (unos {PESO_MB} MB).
                Nada se graba ni sale de tu equipo. No reemplaza un detector de humo ni una alarma con luz certificada.
            </p>
            <p className="ia-nota">Las grabaciones de prueba son de dominio público, de Wikimedia Commons: <a href="https://commons.wikimedia.org/wiki/File:Doorbell-cheap-dingdong.ogg" rel="noopener" target="_blank">el timbre</a> y <a href="https://commons.wikimedia.org/wiki/File:Smoke_alarm.ogg" rel="noopener" target="_blank">la alarma</a>, recortada.</p>
        </div>
    );
}
