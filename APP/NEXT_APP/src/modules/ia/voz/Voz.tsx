"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { RUTAS_IA } from "@/lib/ia";
import { bajarTexto, megas, reloj, useDocumentoPropio } from "../comun";
import { analizar, srt, type Analisis, type Palabra } from "./analisis";

/**
 * «Voz»: graba con el micrófono o toma un audio o video, lo transcribe con Whisper en un Worker (public/ia/voz.worker.js)
 * y muestra el texto, sincronizado con la reproducción, y lo que se mide (./analisis.ts). Nada sale del equipo.
 */
const HZ = 16_000;
const MAX_S = 180;
const PESO_MB = 107;

type Fase =
    | { t: "inicio" }
    | { t: "grabando"; desde: number }
    | { t: "leyendo" }
    | { t: "modelo"; cargado: number }
    | { t: "transcribiendo"; desde: number }
    | { t: "listo" }
    | { t: "error"; mensaje: string };

interface Resultado {
    url: string;
    video: boolean;
    nombre: string;
    texto: string;
    palabras: Palabra[];
    analisis: Analisis;
    recortado: boolean;
}

type Mensaje =
    | { tipo: "progreso"; archivo: string; cargado: number; total: number }
    | { tipo: "listo" }
    | { tipo: "resultado"; id: number; texto: string; palabras: Palabra[] }
    | { tipo: "error"; id?: number; mensaje: string };

/** El audio de un archivo (o de una grabación) en mono a 16 kHz. El navegador lo saca también de un video. */
async function audioDe(blob: Blob): Promise<Float32Array> {
    const ctx = new AudioContext({ sampleRate: HZ });
    try {
        const b = await ctx.decodeAudioData(await blob.arrayBuffer());
        const mono = new Float32Array(b.length);
        for (let c = 0; c < b.numberOfChannels; c++) {
            const canal = b.getChannelData(c);
            for (let i = 0; i < b.length; i++) mono[i] += canal[i] / b.numberOfChannels;
        }
        return mono;
    } finally {
        void ctx.close();
    }
}

const tipoGrabacion = () => ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"].find((t) => MediaRecorder.isTypeSupported(t)) ?? "";

export function Voz() {
    useDocumentoPropio("/ia/voz");
    const [fase, setFase] = useState<Fase>({ t: "inicio" });
    const [r, setR] = useState<Resultado | null>(null);
    const [actual, setActual] = useState(-1);
    const [ahora, setAhora] = useState(0);
    const worker = useRef<Worker | null>(null);
    const listo = useRef(false);
    const pedido = useRef(0);
    const grabadora = useRef<{ rec: MediaRecorder; stream: MediaStream; ctx: AudioContext; cuadro: number; tope: number } | null>(null);
    const medidor = useRef<HTMLSpanElement>(null);
    const medio = useRef<HTMLMediaElement | null>(null);
    const archivo = useRef<HTMLInputElement>(null);

    // Al salir: el Worker, el micrófono y la última grabación.
    useEffect(() => () => {
        worker.current?.terminate();
        const g = grabadora.current;
        if (g) { cancelAnimationFrame(g.cuadro); clearTimeout(g.tope); g.stream.getTracks().forEach((t) => t.stop()); void g.ctx.close(); }
    }, []);
    useEffect(() => () => { if (r) URL.revokeObjectURL(r.url); }, [r]);

    // El reloj de la grabación y de la transcripción.
    const corriendo = fase.t === "grabando" || fase.t === "transcribiendo";
    useEffect(() => {
        if (!corriendo) return;
        const id = setInterval(() => setAhora(performance.now()), 250);
        return () => clearInterval(id);
    }, [corriendo]);

    /** El Worker, creado al primer uso; las respuestas llegan a `alMensaje`. */
    const pedir = (m: object, alMensaje: (m: Mensaje) => void) => {
        if (!worker.current) {
            worker.current = new Worker(RUTAS_IA.workerVoz, { type: "module" });
            worker.current.addEventListener("error", () => {
                worker.current = null;
                listo.current = false;
                setFase({ t: "error", mensaje: "No se pudo cargar el modelo. Revisa la conexión y vuelve a intentarlo." });
            });
        }
        const w = worker.current;
        const oir = (e: MessageEvent<Mensaje>) => alMensaje(e.data);
        w.addEventListener("message", oir);
        w.postMessage(m);
        return () => w.removeEventListener("message", oir);
    };

    async function procesar(blob: Blob, nombre: string, video: boolean) {
        setR(null);
        setActual(-1);
        setFase({ t: "leyendo" });
        let audio: Float32Array;
        try {
            audio = await audioDe(blob);
        } catch {
            setFase({ t: "error", mensaje: "No se pudo leer el audio de ese archivo. Prueba con otro formato (MP3, M4A, WAV, MP4 o WebM)." });
            return;
        }
        const recortado = audio.length > MAX_S * HZ;
        if (recortado) audio = audio.slice(0, MAX_S * HZ);
        if (!audio.some((x) => Math.abs(x) > 0.01)) {
            setFase({ t: "error", mensaje: "No se oye nada en la grabación. Revisa el micrófono o el volumen del archivo." });
            return;
        }
        const id = ++pedido.current;
        const transcribir = () => {
            setFase({ t: "transcribiendo", desde: performance.now() });
            const soltar = pedir({ tipo: "transcribir", id, audio: audio.slice() }, (m) => {
                if ((m.tipo === "resultado" || m.tipo === "error") && m.id === id) soltar();
                if (pedido.current !== id) return;
                if (m.tipo === "error" && m.id === id) setFase({ t: "error", mensaje: "No se pudo transcribir. Vuelve a intentarlo." });
                if (m.tipo !== "resultado" || m.id !== id) return;
                if (!m.palabras.length) {
                    setFase({ t: "error", mensaje: "No se reconoció habla en la grabación." });
                    return;
                }
                setR({ url: URL.createObjectURL(blob), video, nombre, texto: m.texto, palabras: m.palabras, analisis: analizar(m.palabras, audio, HZ), recortado });
                setFase({ t: "listo" });
            });
        };
        if (listo.current) return transcribir();
        const cargados = new Map<string, number>();
        setFase({ t: "modelo", cargado: 0 });
        const soltar = pedir({ tipo: "cargar" }, (m) => {
            if (pedido.current !== id) return soltar();
            if (m.tipo === "progreso") {
                cargados.set(m.archivo, m.cargado);
                setFase({ t: "modelo", cargado: [...cargados.values()].reduce((s, x) => s + x, 0) });
            } else if (m.tipo === "listo") {
                soltar();
                listo.current = true;
                transcribir();
            } else if (m.tipo === "error" && m.id === undefined) {
                soltar();
                setFase({ t: "error", mensaje: "No se pudo cargar el modelo. Revisa la conexión y vuelve a intentarlo." });
            }
        });
    }

    async function grabar() {
        let stream: MediaStream;
        try {
            stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
        } catch (e) {
            const nombre = (e as DOMException)?.name;
            setFase({
                t: "error",
                mensaje: nombre === "NotFoundError" ? "No se encontró un micrófono." : "El navegador no dio permiso para usar el micrófono.",
            });
            return;
        }
        const tipo = tipoGrabacion();
        const rec = new MediaRecorder(stream, tipo ? { mimeType: tipo } : undefined);
        const partes: Blob[] = [];
        rec.ondataavailable = (e) => { if (e.data.size) partes.push(e.data); };
        rec.onstop = () => {
            const g = grabadora.current;
            grabadora.current = null;
            if (g) { cancelAnimationFrame(g.cuadro); clearTimeout(g.tope); void g.ctx.close(); }
            stream.getTracks().forEach((t) => t.stop());
            void procesar(new Blob(partes, { type: rec.mimeType || tipo }), "grabación", false);
        };
        // El nivel del micrófono, en una barra (sin volver a pintar React en cada cuadro).
        const ctx = new AudioContext();
        const analizador = ctx.createAnalyser();
        analizador.fftSize = 1024;
        ctx.createMediaStreamSource(stream).connect(analizador);
        const datos = new Float32Array(analizador.fftSize);
        const g = { rec, stream, ctx, cuadro: 0, tope: 0 };
        const pintar = () => {
            analizador.getFloatTimeDomainData(datos);
            let s = 0;
            for (const x of datos) s += x * x;
            const nivel = Math.min(1, Math.max(0, (20 * Math.log10(Math.sqrt(s / datos.length) || 1e-6) + 60) / 50));
            medidor.current?.style.setProperty("--nivel", nivel.toFixed(3));
            g.cuadro = requestAnimationFrame(pintar);
        };
        g.cuadro = requestAnimationFrame(pintar);
        g.tope = window.setTimeout(() => { if (rec.state === "recording") rec.stop(); }, MAX_S * 1000);
        grabadora.current = g;
        rec.start();
        setR(null);
        setFase({ t: "grabando", desde: performance.now() });
        setAhora(performance.now());
    }

    const detener = () => { if (grabadora.current?.rec.state === "recording") grabadora.current.rec.stop(); };

    const alElegir = (e: ChangeEvent<HTMLInputElement>) => {
        const f = e.target.files?.[0];
        e.target.value = "";
        if (!f) return;
        if (f.size > 500e6) {
            setFase({ t: "error", mensaje: "El archivo pesa más de 500 MB. Prueba con uno más chico." });
            return;
        }
        void procesar(f, f.name, f.type.startsWith("video/"));
    };

    // La palabra que suena se marca en el texto, cuadro a cuadro mientras se reproduce.
    useEffect(() => {
        const el = medio.current;
        if (!el || !r) return;
        let cuadro = 0;
        const buscar = () => {
            const t = el.currentTime, ps = r.palabras;
            let lo = 0, hi = ps.length - 1, i = -1;
            while (lo <= hi) {
                const m = (lo + hi) >> 1;
                if (ps[m].inicio <= t) { i = m; lo = m + 1; } else hi = m - 1;
            }
            setActual(i >= 0 && t <= ps[i].fin + 0.3 ? i : -1);
        };
        const seguir = () => { buscar(); cuadro = requestAnimationFrame(seguir); };
        const empezar = () => { cancelAnimationFrame(cuadro); cuadro = requestAnimationFrame(seguir); };
        const parar = () => { cancelAnimationFrame(cuadro); buscar(); };
        el.addEventListener("play", empezar);
        el.addEventListener("pause", parar);
        el.addEventListener("seeked", buscar);
        el.addEventListener("ended", parar);
        return () => {
            cancelAnimationFrame(cuadro);
            el.removeEventListener("play", empezar);
            el.removeEventListener("pause", parar);
            el.removeEventListener("seeked", buscar);
            el.removeEventListener("ended", parar);
        };
    }, [r]);

    const ir = (i: number) => {
        const el = medio.current;
        if (!el || !r) return;
        el.currentTime = r.palabras[i].inicio;
        void el.play().catch(() => {});
    };

    const ocupado = fase.t === "grabando" || fase.t === "leyendo" || fase.t === "modelo" || fase.t === "transcribiendo";
    const nombreBase = (r?.nombre ?? "voz").replace(/\.[^.]+$/, "");

    return (
        <div className="ia-caso ia-voz">
            <div className="ia-fuente">
                {fase.t === "grabando" ? (
                    <div className="ia-grabando">
                        <span className="ia-punto" aria-hidden="true" />
                        <span className="ia-reloj" role="timer" aria-live="off">{reloj((ahora - fase.desde) / 1000)}</span>
                        <span ref={medidor} className="ia-nivel" aria-hidden="true"><i /></span>
                        <button type="button" className="boton lleno" onClick={detener}>Detener y analizar</button>
                    </div>
                ) : (
                    <div className="ia-acciones">
                        <button type="button" className="boton lleno" onClick={() => void grabar()} disabled={ocupado}>Grabar con el micrófono</button>
                        <button type="button" className="boton linea" onClick={() => archivo.current?.click()} disabled={ocupado}>Elegir un audio o video</button>
                        <input ref={archivo} type="file" accept="audio/*,video/*" hidden onChange={alElegir} />
                    </div>
                )}
                <p className="ia-nota">
                    Hasta {MAX_S / 60} minutos. La primera vez baja el modelo (unos {PESO_MB} MB) y queda guardado. El audio no sale de tu equipo.
                </p>
            </div>

            <div className="ia-estado" role="status">
                {fase.t === "leyendo" && <p>Leyendo el audio…</p>}
                {fase.t === "modelo" && (
                    <>
                        <p>Bajando el modelo: {megas(fase.cargado)} de unos {PESO_MB} MB</p>
                        <progress max={PESO_MB * 1e6} value={Math.min(fase.cargado, PESO_MB * 1e6)} aria-label="Descarga del modelo" />
                    </>
                )}
                {fase.t === "transcribiendo" && (
                    <>
                        <p>Transcribiendo… {reloj((ahora - fase.desde) / 1000)}</p>
                        <progress aria-label="Transcripción en curso" />
                    </>
                )}
                {fase.t === "error" && <p className="ia-error">{fase.mensaje}</p>}
            </div>

            {r && fase.t === "listo" && (
                <div className="ia-resultado">
                    <div className="ia-medio">
                        {r.video
                            ? <video ref={(el) => { medio.current = el; }} src={r.url} controls playsInline preload="metadata" />
                            : <audio ref={(el) => { medio.current = el; }} src={r.url} controls preload="metadata" />}
                        <h3 className="ia-subtitulo">Transcripción</h3>
                        {r.recortado && <p className="ia-nota">Se analizaron los primeros {MAX_S / 60} minutos.</p>}
                        <p className="ia-texto" lang="es">
                            {r.palabras.map((p, i) => (
                                <span key={i}>
                                    <button type="button" className="ia-palabra" tabIndex={-1} data-actual={i === actual || undefined} onClick={() => ir(i)}>
                                        {p.texto}
                                    </button>{" "}
                                </span>
                            ))}
                        </p>
                        <div className="ia-acciones">
                            <button type="button" className="boton linea" onClick={() => void navigator.clipboard?.writeText(r.texto)}>Copiar el texto</button>
                            <button type="button" className="boton linea" onClick={() => bajarTexto(`${nombreBase}.txt`, r.texto)}>Bajar .txt</button>
                            <button type="button" className="boton linea" onClick={() => bajarTexto(`${nombreBase}.srt`, srt(r.palabras), "application/x-subrip")}>Bajar subtítulos (.srt)</button>
                        </div>
                    </div>
                    <Metricas a={r.analisis} />
                </div>
            )}
        </div>
    );
}

/** Con el signo menos tipográfico (−), no el guion: en cifras grandes el guion se ve corto y separado. */
const num = (x: number, d = 0) => x.toLocaleString("es-CL", { maximumFractionDigits: d }).replace("-", "\u2212");

function Metricas({ a }: { a: Analisis }) {
    const largas = a.pausas.map((p) => p.fin - p.inicio);
    const muletillas = a.muletillas.reduce((s, m) => s + m.veces, 0);
    const ritmo = a.ppm < 120 ? "Pausado, como una exposición lenta." : a.ppm <= 180 ? "Como una conversación." : "Rápido.";
    return (
        <dl className="ia-metricas">
            <div>
                <dt>Duración</dt>
                <dd><b>{reloj(a.duracion)}</b><span>{num(a.palabras)} palabras</span></dd>
            </div>
            <div>
                <dt>Ritmo</dt>
                <dd><b>{num(a.ppm)} <small>palabras por minuto</small></b><span>{ritmo} Sin contar las pausas largas.</span></dd>
            </div>
            <div>
                <dt>Pausas</dt>
                <dd>
                    <b>{num(a.pausas.length)} <small>{a.pausas.length === 1 ? "pausa larga" : "pausas largas"}</small></b>
                    <span>{largas.length ? `Silencios de 0,6 s o más; la más larga, ${num(Math.max(...largas), 1)} s.` : "Ningún silencio de 0,6 s o más."}</span>
                </dd>
            </div>
            <div>
                <dt>Muletillas</dt>
                <dd>
                    <b>{num(muletillas)}</b>
                    <span>{a.muletillas.length ? a.muletillas.map((m) => `«${m.forma}» × ${m.veces}`).join(", ") : "Ninguna quedó escrita."}</span>
                </dd>
            </div>
            <div>
                <dt>Tono</dt>
                <dd>
                    {a.tono
                        ? <><b>{num(a.tono.medianaHz)} <small>Hz</small></b><span>Varía {num(a.tono.rangoSemitonos, 1)} semitonos: {a.tono.rangoSemitonos < 4 ? "más bien parejo" : a.tono.rangoSemitonos < 9 ? "una variación natural" : "muy expresivo"}.</span></>
                        : <><b>—</b><span>No hubo tramos con voz clara para medirlo.</span></>}
                </dd>
            </div>
            <div>
                <dt>Volumen</dt>
                <dd>
                    {a.volumen
                        ? <><b>{num(a.volumen.medianaDb, 1)} <small>dBFS</small></b><span>{a.volumen.rangoDb < 8 ? "Parejo" : "Con cambios"}: {num(a.volumen.rangoDb, 1)} dB entre lo más bajo y lo más alto.</span></>
                        : <><b>—</b><span>Sin sonido para medirlo.</span></>}
                </dd>
            </div>
        </dl>
    );
}
