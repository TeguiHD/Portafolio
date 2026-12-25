"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { RUTAS_IA } from "@/lib/ia";
import { bajarTexto, megas, reloj, useDocumentoPropio } from "../comun";
import { Despues, useLlegada } from "../guardado/Despues";
import type { Llegada } from "../guardado/base";
import type { Pieza } from "../guardado/pieza";
import { analizar, srt, textoPorTurnos, trozos, type Analisis, type Palabra } from "./analisis";
import { Palabras, QuienesHablan, Turnos, type Personas } from "./Conversacion";
import { cuantoHablo, deQuien, HZ, repartir, turnosDe, type Pedazo, type Turno } from "./quienes";
import { escucharVoces } from "./usar-quienes";

/**
 * «Voz»: graba con el micrófono o toma un audio o video, lo transcribe por trozos con Whisper en un Worker (public/ia/voz.worker.js) y muestra el
 * texto a medida que sale, sincronizado con la reproducción, y lo que se mide (./analisis.ts). Si se pide, separa quién habla (./quienes.ts).
 * Nada sale del equipo.
 */
const MAX_S = 900;
const PESO_MB = 107;
const PESO_VOCES_MB = 23;

type Fase =
    | { t: "inicio" }
    | { t: "grabando"; desde: number }
    | { t: "leyendo" }
    | { t: "modelo"; cargado: number }
    | { t: "transcribiendo"; desde: number; hecho: number; total: number }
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
    /** El audio completo, y el mismo a 16 kHz para separar las voces (no está cuando se abre una transcripción guardada). */
    fuente: Blob;
    audio?: Float32Array;
    /** De qué ficha guardada viene, si viene de una. */
    ficha?: string;
}
type FaseVoces = { t: "nada" } | { t: "modelo"; cargado: number } | { t: "escuchando"; va: number } | { t: "error" } | { t: "una" };

/** Lo que se guarda para volver a abrir una transcripción tal como estaba. */
interface Guardada { palabras: Palabra[]; analisis: Analisis; recortado: boolean; personas: Personas | null; pedazos: Pedazo[] | null }
const esGuardada = (d: unknown): d is Guardada => !!d && Array.isArray((d as Guardada).palabras) && !!(d as Guardada).analisis;
const sinNombre = (n: number) => Array.from({ length: n }, (_, k) => `Persona ${k + 1}`);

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
    const [parcial, setParcial] = useState("");
    const bastante = useRef(false);
    const [voces, setVoces] = useState<FaseVoces>({ t: "nada" });
    const [personas, setPersonas] = useState<Personas | null>(null);
    const pedazos = useRef<Pedazo[] | null>(null);
    const corteVoces = useRef<AbortController | null>(null);
    const [aviso, setAviso] = useState("");

    // Al salir: el Worker, el micrófono y la última grabación.
    useEffect(() => () => {
        worker.current?.terminate(); corteVoces.current?.abort(); pedido.current++;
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

    /** Una pregunta al Worker con su respuesta; `alProgreso` recibe lo bajado mientras carga el modelo. */
    const preguntar = (m: { tipo: string; id?: number }, alProgreso?: (x: Extract<Mensaje, { tipo: "progreso" }>) => void) => new Promise<Mensaje>((ok, mal) => {
        const soltar = pedir(m, (r) => {
            if (r.tipo === "progreso") return alProgreso?.(r);
            if ("id" in r && r.id !== undefined && r.id !== m.id) return;
            soltar();
            if (r.tipo === "error") mal(new Error(r.mensaje)); else ok(r);
        });
    });
    const limpiarVoces = () => { corteVoces.current?.abort(); corteVoces.current = null; pedazos.current = null; setPersonas(null); setVoces({ t: "nada" }); setAviso(""); };

    async function procesar(blob: Blob, nombre: string, video: boolean) {
        const turno = ++pedido.current, vigente = () => pedido.current === turno;
        bastante.current = false;
        setR(null); setActual(-1); setParcial(""); limpiarVoces();
        setFase({ t: "leyendo" });
        const falla = (mensaje: string) => { if (vigente()) setFase({ t: "error", mensaje }); };
        let audio: Float32Array;
        try { audio = await audioDe(blob); } catch { return falla("No se pudo leer el audio de ese archivo. Prueba con otro formato (MP3, M4A, WAV, MP4 o WebM)."); }
        if (!vigente()) return;
        const recortado = audio.length > MAX_S * HZ;
        if (recortado) audio = audio.slice(0, MAX_S * HZ);
        if (!audio.some((x) => Math.abs(x) > 0.01)) return falla("No se oye nada en la grabación. Revisa el micrófono o el volumen del archivo.");
        if (!listo.current) {
            const cargados = new Map<string, number>();
            setFase({ t: "modelo", cargado: 0 });
            try {
                await preguntar({ tipo: "cargar" }, (m) => { cargados.set(m.archivo, m.cargado); if (vigente()) setFase({ t: "modelo", cargado: [...cargados.values()].reduce((s, x) => s + x, 0) }); });
            } catch { return falla("No se pudo cargar el modelo. Revisa la conexión y vuelve a intentarlo."); }
            if (!vigente()) return;
            listo.current = true;
        }
        // Trozo por trozo, así el texto aparece mientras avanza y se puede cortar cuando ya es suficiente.
        const partes = trozos(audio, HZ), palabras: Palabra[] = [], desde = performance.now();
        let hasta = 0;
        for (const [a, b] of partes) {
            if (bastante.current) break;
            setFase({ t: "transcribiendo", desde, hecho: a / HZ, total: audio.length / HZ });
            const trozo = audio.slice(a, b);
            if (trozo.some((x) => Math.abs(x) > 0.01)) {
                let m: Mensaje;
                try { m = await preguntar({ tipo: "transcribir", id: a, audio: trozo } as { tipo: string; id: number }); } catch { return falla("No se pudo transcribir. Vuelve a intentarlo."); }
                if (!vigente()) return;
                // Whisper a veces da un final más allá del trozo: se recorta para que no pise al siguiente.
                if (m.tipo === "resultado") for (const p of m.palabras) palabras.push({ texto: p.texto, inicio: Math.min(p.inicio, (b - a) / HZ) + a / HZ, fin: Math.min(p.fin, (b - a) / HZ) + a / HZ });
                setParcial(palabras.map((p) => p.texto).join(" "));
            }
            hasta = b;
        }
        if (!vigente()) return;
        if (!palabras.length) return falla("No se reconoció habla en la grabación.");
        const oido = hasta < audio.length ? audio.slice(0, hasta) : audio;
        setR({ url: URL.createObjectURL(blob), video, nombre, texto: palabras.map((p) => p.texto).join(" "), palabras, analisis: analizar(palabras, oido, HZ), recortado: recortado || hasta < audio.length, fuente: blob, audio: oido });
        setParcial("");
        setFase({ t: "listo" });
    }

    const contar = (ps: Pedazo[], palabras: Palabra[], cuantas?: number) => {
        const tramos = repartir(ps, cuantas), n = tramos.reduce((m, t) => Math.max(m, t.quien + 1), 0);
        setPersonas((antes) => ({ tramos, quien: deQuien(palabras, tramos), nombres: sinNombre(n).map((x, k) => antes?.nombres[k] ?? x), cuantas }));
        return n;
    };
    async function separar() {
        if (!r?.audio) return;
        const corte = (corteVoces.current = new AbortController());
        setVoces({ t: "modelo", cargado: 0 });
        try {
            const ps = await escucharVoces(r.audio, corte.signal, (b) => { if (!corte.signal.aborted) setVoces({ t: "modelo", cargado: b }); }, (va) => { if (!corte.signal.aborted) setVoces({ t: "escuchando", va }); });
            if (corte.signal.aborted) return;
            pedazos.current = ps;
            setVoces({ t: contar(ps, r.palabras) === 1 ? "una" : "nada" });
        } catch { if (!corte.signal.aborted) setVoces({ t: "error" }); }
    }

    useLlegada("voz", (l: Llegada) => {
        if (!esGuardada(l.datos)) return void procesar(l.archivo, l.nombre, l.archivo.type.startsWith("video/"));
        const d = l.datos;
        setR({ url: URL.createObjectURL(l.archivo), video: l.archivo.type.startsWith("video/"), nombre: l.nombre, texto: d.palabras.map((p) => p.texto).join(" "), palabras: d.palabras, analisis: d.analisis, recortado: d.recortado, fuente: l.archivo, ficha: l.ficha });
        pedazos.current = d.pedazos; setPersonas(d.personas); setFase({ t: "listo" });
    });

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
        setR(null); limpiarVoces();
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

    const ir = (s: number) => {
        const el = medio.current;
        if (!el) return;
        el.currentTime = s;
        void el.play().catch(() => {});
    };

    const ocupado = fase.t === "grabando" || fase.t === "leyendo" || fase.t === "modelo" || fase.t === "transcribiendo";
    const nombreBase = (r?.nombre ?? "voz").replace(/\.[^.]+$/, "");
    const turnos: Turno[] = r && personas ? turnosDe(r.palabras, personas.quien) : [];
    const nombres = personas ? personas.nombres.map((n, k) => n.trim() || `Persona ${k + 1}`) : [];
    const conNombres = !!personas && nombres.length > 1;
    const texto = r ? (conNombres ? textoPorTurnos(r.palabras, turnos, nombres) : r.texto) : "";
    const copiar = async () => { try { await navigator.clipboard.writeText(texto); setAviso("Copiado."); } catch { setAviso("El navegador no dejó copiar. Baja el .txt."); } };
    const pieza = (): Pieza | null => r && {
        titulo: r.nombre === "grabación" ? `Grabación del ${new Date().toLocaleDateString("es-CL", { day: "numeric", month: "long" })}` : nombreBase, texto, archivo: r.fuente, nombre: r.nombre === "grabación" ? "" : r.nombre,
        datos: { palabras: r.palabras, analisis: r.analisis, recortado: r.recortado, personas, pedazos: pedazos.current } satisfies Guardada,
    };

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
                    Hasta {MAX_S / 60} minutos. El texto va apareciendo mientras avanza. La primera vez baja el modelo (unos {PESO_MB} MB) y queda guardado. El audio no sale de tu equipo.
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
                        <p>Transcribiendo: {reloj(fase.hecho)} de {reloj(fase.total)}</p>
                        {fase.hecho > 0 ? <progress max={fase.total} value={fase.hecho} aria-label="Transcripción en curso" /> : <progress aria-label="Transcripción en curso" />}
                    </>
                )}
                {fase.t === "error" && <p className="ia-error">{fase.mensaje}</p>}
            </div>

            {fase.t === "transcribiendo" && (parcial || fase.hecho > 0) && (
                <div className="vo-parcial">
                    <p lang="es">{parcial || "Todavía no se oye a nadie."}</p>
                    <button type="button" className="boton linea chico" onClick={(e) => { bastante.current = true; e.currentTarget.disabled = true; }}>Dejarlo hasta aquí</button>
                </div>
            )}

            {r && fase.t === "listo" && (
                <div className="ia-resultado">
                    <div className="ia-medio">
                        {r.video
                            ? <video ref={(el) => { medio.current = el; }} src={r.url} controls playsInline preload="metadata" />
                            : <audio ref={(el) => { medio.current = el; }} src={r.url} controls preload="metadata" />}
                        {conNombres && (
                            <QuienesHablan p={personas} duracion={r.analisis.duracion} segundos={cuantoHablo(personas.tramos)} ir={ir}
                                alNombrar={(k, n) => setPersonas((p) => p && { ...p, nombres: p.nombres.map((x, i) => (i === k ? n : x)) })}
                                alContar={pedazos.current ? (n) => { contar(pedazos.current!, r.palabras, n); } : undefined} />
                        )}
                        <h3 className="ia-subtitulo">Transcripción</h3>
                        {r.recortado && <p className="ia-nota">Va hasta el minuto {reloj(r.analisis.duracion)} de la grabación.</p>}
                        {conNombres
                            ? <Turnos palabras={r.palabras} turnos={turnos} nombres={personas.nombres} actual={actual} ir={ir}
                                alCambiar={(t, q) => setPersonas((p) => p && { ...p, quien: p.quien.map((x, i) => (i >= t.desde && i < t.hasta ? q : x)) })} />
                            : <p className="ia-texto" lang="es"><Palabras palabras={r.palabras} actual={actual} ir={ir} /></p>}
                        {!conNombres && (
                            <div className="vo-separar" role="status">
                                {voces.t === "nada" && r.audio && <>
                                    <button type="button" className="boton linea chico" onClick={() => void separar()}>Separar por persona</button>
                                    <p className="ia-nota">Para entrevistas y reuniones. Baja unos {PESO_VOCES_MB} MB la primera vez.</p>
                                </>}
                                {voces.t === "modelo" && <><p>Bajando los modelos: {megas(voces.cargado)}</p><progress max={PESO_VOCES_MB * 1e6} value={Math.min(voces.cargado, PESO_VOCES_MB * 1e6)} aria-label="Descarga de los modelos de voces" /></>}
                                {voces.t === "escuchando" && <><p>Distinguiendo las voces: {Math.round(voces.va * 100)} %</p><progress max={1} value={voces.va} aria-label="Separación de las voces" /></>}
                                {voces.t === "una" && <p className="ia-nota">Se oye a una sola persona. <button type="button" className="vo-enlace" onClick={() => { contar(pedazos.current!, r.palabras, 2); setVoces({ t: "nada" }); }}>Son dos</button></p>}
                                {voces.t === "error" && <p className="ia-error">No se pudieron separar las voces. <button type="button" className="vo-enlace" onClick={() => void separar()}>Reintentar</button></p>}
                            </div>
                        )}
                        <div className="ia-acciones">
                            <button type="button" className="boton linea" onClick={() => void copiar()}>Copiar el texto</button>
                            <button type="button" className="boton linea" onClick={() => bajarTexto(`${nombreBase}.txt`, texto)}>Bajar .txt</button>
                            <button type="button" className="boton linea" onClick={() => bajarTexto(`${nombreBase}.srt`, srt(r.palabras, conNombres ? { quien: personas.quien, nombres } : undefined), "application/x-subrip")}>Bajar subtítulos (.srt)</button>
                        </div>
                        <p className="ia-nota" role="status">{aviso}</p>
                        <Despues caso="voz" pieza={pieza} tipo={r.fuente.type || "audio/webm"} resultado={r} version={personas ?? r} ficha={r.ficha} />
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
