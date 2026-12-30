"use client";

import { useEffect, useMemo, useRef, useState, type ChangeEvent, type CSSProperties, type RefObject } from "react";
import { RUTAS_IA } from "@/lib/ia";
import { megas, reloj, useDocumentoPropio } from "../comun";
import { Despues, useLlegada } from "../guardado/Despues";
import { archivoMidi, aSegundos, desenvolver, HZ, monofonica, nombreNota, notasDe, tempo, tonalidad, unirSinPausa, ventanas, type Nota } from "./notas";

/**
 * «Tararea»: graba un tarareo (o toma un audio), lo pasa a notas con basic-pitch en un Worker (public/ia/tararea.worker.js)
 * y las muestra en un rollo de piano que se puede escuchar, comparar con la voz y bajar en MIDI. Nada sale del equipo.
 */
const MAX_S = 30;
const PESO_MB = 15;
/** Más largo que esto no se decodifica: decodeAudioData trabaja con el archivo entero (una hora serían ~1 GB en memoria). */
const MAX_ARCHIVO_S = 600;

type Fase =
    | { t: "inicio" }
    | { t: "grabando"; desde: number }
    | { t: "leyendo" }
    | { t: "modelo"; cargado: number }
    | { t: "analizando"; hechas: number; total: number }
    | { t: "listo" }
    | { t: "error"; mensaje: string };

type Mensaje =
    | { tipo: "progreso"; cargado: number; total: number }
    | { tipo: "listo" }
    | { tipo: "avance"; id: number; hechas: number; total: number }
    | { tipo: "resultado"; id: number; notas: Float32Array[]; inicios: Float32Array[] }
    | { tipo: "error"; id?: number; mensaje: string };

interface Resultado { url: string; nombre: string; notas: Nota[]; duracion: number; bpm: number | null; tono: string | null }

/** Mono a 22 050 Hz: el navegador remuestrea al decodificar (también el audio de un video). */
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

/** La duración que declara el archivo, sin decodificarlo (null si el navegador no la sabe). */
function duracionDe(blob: Blob): Promise<number | null> {
    return new Promise((resolver) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("audio");
        const fin = (d: number | null) => { URL.revokeObjectURL(url); a.removeAttribute("src"); resolver(d); };
        a.preload = "metadata";
        a.onloadedmetadata = () => fin(Number.isFinite(a.duration) ? a.duration : null);
        a.onerror = () => fin(null);
        setTimeout(() => fin(null), 5000);
        a.src = url;
    });
}

const tipoGrabacion = () => ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"].find((t) => MediaRecorder.isTypeSupported(t)) ?? "";
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
const esNegra = (midi: number) => [1, 3, 6, 8, 10].includes(midi % 12);

export function Tararea() {
    useDocumentoPropio("/ia/tararea");
    const [fase, setFase] = useState<Fase>({ t: "inicio" });
    const [r, setR] = useState<Resultado | null>(null);
    const [ahora, setAhora] = useState(0);
    const [sonando, setSonando] = useState<null | "notas" | "voz" | "juntas">(null);
    const worker = useRef<Worker | null>(null);
    const listo = useRef(false);
    const pedido = useRef(0);
    const grabadora = useRef<{ rec: MediaRecorder; stream: MediaStream; ctx: AudioContext; cuadro: number; tope: number } | null>(null);
    const medidor = useRef<HTMLSpanElement>(null);
    const archivo = useRef<HTMLInputElement>(null);
    const rollo = useRef<HTMLDivElement>(null);
    const reproduccion = useRef<{ ctx?: AudioContext; voz?: HTMLAudioElement; cuadro: number; fin: number } | null>(null);
    // Mientras el componente está montado; lo que termina después (un permiso, una lectura, una grabación) no sigue.
    const vivo = useRef(true);
    // El micrófono se pidió y todavía no responde: un segundo toque no pide otro.
    const pidiendo = useRef(false);

    const detenerSonido = () => {
        const p = reproduccion.current;
        reproduccion.current = null;
        if (p) {
            cancelAnimationFrame(p.cuadro);
            void p.ctx?.close();
            p.voz?.pause();
        }
        rollo.current?.style.setProperty("--avance", "0");
        rollo.current?.removeAttribute("data-sonando");
        rollo.current?.querySelectorAll("[data-sonando]").forEach((el) => el.removeAttribute("data-sonando"));
        setSonando(null);
    };

    useEffect(() => {
        vivo.current = true;
        return () => {
            vivo.current = false;
            worker.current?.terminate();
            worker.current = null;
            const g = grabadora.current;
            grabadora.current = null;
            if (g) { cancelAnimationFrame(g.cuadro); clearTimeout(g.tope); g.stream.getTracks().forEach((t) => t.stop()); void g.ctx.close(); }
            const p = reproduccion.current;
            if (p) { cancelAnimationFrame(p.cuadro); void p.ctx?.close(); p.voz?.pause(); }
        };
    }, []);
    useEffect(() => () => { if (r) URL.revokeObjectURL(r.url); }, [r]);

    const corriendo = fase.t === "grabando";
    useEffect(() => {
        if (!corriendo) return;
        const id = setInterval(() => setAhora(performance.now()), 250);
        return () => clearInterval(id);
    }, [corriendo]);

    const pedir = (m: object, alMensaje: (m: Mensaje) => void, transferir: Transferable[] = []) => {
        if (!vivo.current) return () => {};
        if (!worker.current) {
            worker.current = new Worker(RUTAS_IA.workerTararea, { type: "module" });
            worker.current.addEventListener("error", () => {
                worker.current = null;
                listo.current = false;
                setFase({ t: "error", mensaje: "No se pudo cargar el modelo. Revisa la conexión y vuelve a intentarlo." });
            });
        }
        const w = worker.current;
        const oir = (e: MessageEvent<Mensaje>) => alMensaje(e.data);
        w.addEventListener("message", oir);
        w.postMessage(m, transferir);
        return () => w.removeEventListener("message", oir);
    };

    async function procesar(blob: Blob, nombre: string) {
        detenerSonido();
        setR(null);
        setFase({ t: "leyendo" });
        // El número del pedido se toma ahora: si llega otro (o se sale de la página) mientras se lee, este se descarta.
        const id = ++pedido.current;
        const vigente = () => vivo.current && pedido.current === id;
        const largo = await duracionDe(blob);
        if (!vigente()) return;
        if (largo !== null && largo > MAX_ARCHIVO_S) {
            setFase({ t: "error", mensaje: `El audio dura más de ${MAX_ARCHIVO_S / 60} minutos. Recórtalo a la melodía (se analizan hasta ${MAX_S} segundos).` });
            return;
        }
        let audio: Float32Array;
        try {
            audio = await audioDe(blob);
        } catch {
            if (vigente()) setFase({ t: "error", mensaje: "No se pudo leer el audio de ese archivo. Prueba con otro formato (MP3, M4A, WAV, MP4 o WebM)." });
            return;
        }
        if (!vigente()) return;
        if (audio.length > MAX_S * HZ) audio = audio.slice(0, MAX_S * HZ);
        if (audio.length < HZ * 0.5 || !audio.some((x) => Math.abs(x) > 0.01)) {
            setFase({ t: "error", mensaje: "No se oye nada en la grabación. Revisa el micrófono o el volumen del archivo." });
            return;
        }
        const analizar = () => {
            const vs = ventanas(audio);
            setFase({ t: "analizando", hechas: 0, total: vs.length });
            const soltar = pedir({ tipo: "analizar", id, ventanas: vs }, (m) => {
                if ((m.tipo === "resultado" || m.tipo === "error") && m.id === id) soltar();
                if (pedido.current !== id) return;
                if (m.tipo === "avance" && m.id === id) setFase({ t: "analizando", hechas: m.hechas, total: m.total });
                if (m.tipo === "error" && m.id === id) setFase({ t: "error", mensaje: "No se pudo analizar el audio. Vuelve a intentarlo." });
                if (m.tipo !== "resultado" || m.id !== id) return;
                const c = desenvolver(m.notas, audio.length), o = desenvolver(m.inicios, audio.length);
                const notas = unirSinPausa(monofonica(aSegundos(notasDe(c, o, c.length / 88))), audio, HZ);
                if (!notas.length) {
                    setFase({ t: "error", mensaje: "No se encontró una melodía. Prueba tarareando más fuerte, más cerca del micrófono o sin música de fondo." });
                    return;
                }
                const t = tonalidad(notas);
                setR({ url: URL.createObjectURL(blob), nombre, notas, duracion: audio.length / HZ, bpm: tempo(notas), tono: t && t.correlacion > 0.5 ? t.nombre : null });
                setFase({ t: "listo" });
            }, vs.map((v) => v.buffer));
        };
        if (listo.current) return analizar();
        setFase({ t: "modelo", cargado: 0 });
        const soltar = pedir({ tipo: "cargar" }, (m) => {
            if (pedido.current !== id) return soltar();
            if (m.tipo === "progreso") setFase({ t: "modelo", cargado: m.cargado });
            else if (m.tipo === "listo") {
                soltar();
                listo.current = true;
                analizar();
            } else if (m.tipo === "error" && m.id === undefined) {
                soltar();
                setFase({ t: "error", mensaje: "No se pudo cargar el modelo. Revisa la conexión y vuelve a intentarlo." });
            }
        });
    }

    useLlegada("tararea", (l) => void procesar(l.archivo, l.nombre));

    async function grabar() {
        // Se marca antes del primer await: un segundo toque mientras el navegador pregunta no abre otra grabación.
        if (pidiendo.current || grabadora.current) return;
        pidiendo.current = true;
        detenerSonido();
        let stream: MediaStream;
        try {
            // Sin supresión de ruido: en algunos equipos borra las notas largas sostenidas, que parecen ruido estable.
            stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: true } });
        } catch (e) {
            pidiendo.current = false;
            const n = (e as DOMException)?.name;
            if (vivo.current) setFase({ t: "error", mensaje: n === "NotFoundError" ? "No se encontró un micrófono." : "El navegador no dio permiso para usar el micrófono." });
            return;
        }
        pidiendo.current = false;
        const soltarMicrofono = () => stream.getTracks().forEach((t) => t.stop());
        if (!vivo.current) return soltarMicrofono();
        const tipo = tipoGrabacion();
        let rec: MediaRecorder, ctx: AudioContext;
        try {
            rec = new MediaRecorder(stream, tipo ? { mimeType: tipo } : undefined);
            ctx = new AudioContext();
        } catch {
            soltarMicrofono();
            setFase({ t: "error", mensaje: "Este navegador no puede grabar audio. Prueba eligiendo un archivo." });
            return;
        }
        const partes: Blob[] = [];
        const analizador = ctx.createAnalyser();
        analizador.fftSize = 1024;
        ctx.createMediaStreamSource(stream).connect(analizador);
        const datos = new Float32Array(analizador.fftSize);
        const g = { rec, stream, ctx, cuadro: 0, tope: 0 };
        // Cada grabación suelta lo suyo; y si la página ya no está, no se analiza.
        rec.ondataavailable = (e) => { if (e.data.size) partes.push(e.data); };
        rec.onstop = () => {
            if (grabadora.current === g) grabadora.current = null;
            cancelAnimationFrame(g.cuadro);
            clearTimeout(g.tope);
            void ctx.close();
            soltarMicrofono();
            if (vivo.current) void procesar(new Blob(partes, { type: rec.mimeType || tipo }), "tarareo");
        };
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
        if (f.size > 100e6) {
            setFase({ t: "error", mensaje: "El archivo pesa más de 100 MB. Prueba con uno más chico." });
            return;
        }
        void procesar(f, f.name);
    };

    /** Las notas con un sintetizador suave, la voz grabada o las dos; el cabezal recorre el rollo. */
    function escuchar(que: "notas" | "voz" | "juntas") {
        if (!r) return;
        detenerSonido();
        const fin = Math.max(r.duracion, r.notas.at(-1)?.fin ?? 0);
        const p: { ctx?: AudioContext; voz?: HTMLAudioElement; cuadro: number; fin: number } = { cuadro: 0, fin };
        let reloj0: () => number;
        if (que !== "voz") {
            const ctx = new AudioContext();
            const t0 = ctx.currentTime + 0.08;
            const filtro = ctx.createBiquadFilter();
            filtro.type = "lowpass";
            filtro.frequency.value = 2600;
            const total = ctx.createGain();
            total.gain.value = que === "juntas" ? 0.5 : 0.8;
            filtro.connect(total).connect(ctx.destination);
            for (const n of r.notas) {
                const a = t0 + n.inicio, b = t0 + n.fin;
                const g = ctx.createGain();
                g.gain.setValueAtTime(0, a);
                g.gain.linearRampToValueAtTime(0.32 * (0.5 + n.fuerza / 2), a + 0.015);
                g.gain.setTargetAtTime(0.2 * (0.5 + n.fuerza / 2), a + 0.015, 0.12);
                g.gain.setTargetAtTime(0, b, 0.05);
                g.connect(filtro);
                for (const [tipo, mult, vol] of [["triangle", 1, 1], ["sine", 2, 0.25]] as const) {
                    const o = ctx.createOscillator();
                    o.type = tipo;
                    o.frequency.value = hz(n.midi) * mult;
                    const gv = ctx.createGain();
                    gv.gain.value = vol;
                    o.connect(gv).connect(g);
                    o.start(a);
                    o.stop(b + 0.4);
                }
            }
            p.ctx = ctx;
            reloj0 = () => ctx.currentTime - t0;
        } else reloj0 = () => p.voz?.currentTime ?? 0;
        if (que !== "notas") {
            const voz = new Audio(r.url);
            voz.volume = que === "juntas" ? 0.7 : 1;
            p.voz = voz;
            // Junto a las notas, la voz parte con el mismo pequeño retraso que el sintetizador.
            // Sola, la voz manda: al terminar (o si no se puede reproducir) se detiene todo. Junto a las notas manda el reloj de estas.
            const terminar = () => { if (reproduccion.current === p && que === "voz") detenerSonido(); };
            voz.addEventListener("ended", terminar);
            voz.addEventListener("error", terminar);
            setTimeout(() => { if (reproduccion.current === p) voz.play().catch(terminar); }, que === "juntas" ? 80 : 0);
            if (que === "voz") reloj0 = () => voz.currentTime;
        }
        reproduccion.current = p;
        setSonando(que);
        const caja = rollo.current;
        caja?.setAttribute("data-sonando", "");
        const notas = caja ? [...caja.querySelectorAll<HTMLElement>(".ia-nota-rollo")] : [];
        let anterior = -1;
        const seguir = () => {
            const t = reloj0();
            caja?.style.setProperty("--avance", String(Math.min(1, Math.max(0, t / fin))));
            const i = r.notas.findIndex((n) => t >= n.inicio && t < n.fin);
            if (i !== anterior) {
                notas[anterior]?.removeAttribute("data-sonando");
                notas[i]?.setAttribute("data-sonando", "");
                anterior = i;
            }
            if (t >= fin + 0.2) { detenerSonido(); return; }
            p.cuadro = requestAnimationFrame(seguir);
        };
        p.cuadro = requestAnimationFrame(seguir);
    }

    const base = (r?.nombre ?? "").replace(/\.[^.]+$/, "") || "tarareo", midi = (x: Resultado) => new Blob([archivoMidi(x.notas, x.bpm ?? 120)], { type: "audio/midi" });
    const bajarMidi = () => {
        if (!r) return;
        const url = URL.createObjectURL(midi(r));
        const a = Object.assign(document.createElement("a"), { href: url, download: `${base}.mid` });
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    };

    const ocupado = fase.t === "grabando" || fase.t === "leyendo" || fase.t === "modelo" || fase.t === "analizando";

    return (
        <div className="ia-caso ia-tararea">
            <div className="ia-fuente">
                {fase.t === "grabando" ? (
                    <div className="ia-grabando">
                        <span className="ia-punto" aria-hidden="true" />
                        <span className="ia-reloj" role="timer" aria-live="off">{reloj((ahora - fase.desde) / 1000)}</span>
                        <span ref={medidor} className="ia-nivel" aria-hidden="true"><i /></span>
                        <button type="button" className="boton lleno" onClick={detener}>Detener y pasar a notas</button>
                    </div>
                ) : (
                    <div className="ia-acciones">
                        <button type="button" className="boton lleno" onClick={() => void grabar()} disabled={ocupado}>Tararear con el micrófono</button>
                        <button type="button" className="boton linea" onClick={() => archivo.current?.click()} disabled={ocupado}>Elegir un audio</button>
                        <input ref={archivo} type="file" accept="audio/*,video/*" hidden onChange={alElegir} />
                    </div>
                )}
                <p className="ia-nota">
                    Hasta {MAX_S} segundos de una melodía sola, tarareada, silbada o cantada. La primera vez baja el modelo (unos {PESO_MB}&nbsp;MB)
                    y queda guardado. El audio no sale de tu equipo.
                </p>
            </div>

            <div className="ia-estado" role="status">
                {fase.t === "leyendo" && <p>Leyendo el audio…</p>}
                {fase.t === "modelo" && (
                    <>
                        <p>Bajando el modelo: {megas(fase.cargado)} de unos {PESO_MB}&nbsp;MB</p>
                        <progress max={PESO_MB * 1e6} value={Math.min(fase.cargado, PESO_MB * 1e6)} aria-label="Descarga del modelo" />
                    </>
                )}
                {fase.t === "analizando" && (
                    <>
                        <p>Buscando las notas…</p>
                        <progress max={fase.total} value={fase.hechas} aria-label="Análisis en curso" />
                    </>
                )}
                {fase.t === "error" && <p className="ia-error">{fase.mensaje}</p>}
            </div>

            {r && fase.t === "listo" && (
                <div className="ia-resultado ia-resultado-tararea">
                    <div className="ia-medio">
                        <Rollo r={r} refCaja={rollo} />
                        <div className="ia-acciones">
                            {sonando
                                ? <button type="button" className="boton lleno" onClick={detenerSonido}>Detener</button>
                                : <button type="button" className="boton lleno" onClick={() => escuchar("notas")}>Escuchar las notas</button>}
                            <button type="button" className="boton linea" onClick={() => escuchar("voz")} disabled={!!sonando}>Escuchar tu voz</button>
                            <button type="button" className="boton linea" onClick={() => escuchar("juntas")} disabled={!!sonando}>Las dos juntas</button>
                            <button type="button" className="boton linea" onClick={bajarMidi}>Bajar MIDI</button>
                        </div>
                        <h3 className="ia-subtitulo">Las notas</h3>
                        <p className="ia-lista-notas">{r.notas.map((n) => nombreNota(n.midi)).join(" ")}</p>
                        <Despues caso="tararea" resultado={r} pieza={() => ({ titulo: `Melodía de ${base}`, nombre: `${base}.mid`, archivo: midi(r), texto: `${r.tono ? `${r.tono}. ` : ""}${r.notas.map((n) => nombreNota(n.midi)).join(" ")}` })} />
                    </div>
                    <Resumen r={r} />
                </div>
            )}
        </div>
    );
}

/** El rollo de piano: una fila por nota del registro usado, una barra por nota, y el cabezal (--avance) al escuchar. */
function Rollo({ r, refCaja }: { r: Resultado; refCaja: RefObject<HTMLDivElement | null> }) {
    const { bajo, alto, fin } = useMemo(() => {
        const ms = r.notas.map((n) => n.midi);
        return { bajo: Math.min(...ms) - 2, alto: Math.max(...ms) + 2, fin: Math.max(r.duracion, r.notas.at(-1)?.fin ?? 0) };
    }, [r]);
    const filas = Array.from({ length: alto - bajo + 1 }, (_, k) => alto - k);
    return (
        <figure className="ia-rollo" aria-label={`Rollo de piano con ${r.notas.length} notas`}>
            <div className="ia-rollo-teclas" aria-hidden="true">
                {filas.map((m) => <span key={m} data-negra={esNegra(m) || undefined}>{m % 12 === 0 || m === alto || m === bajo ? nombreNota(m) : ""}</span>)}
            </div>
            <div ref={refCaja} className="ia-rollo-pista" style={{ "--filas": filas.length } as CSSProperties}>
                {filas.map((m) => <i key={m} className="ia-rollo-fila" data-negra={esNegra(m) || undefined} aria-hidden="true" />)}
                {r.notas.map((n, k) => (
                    <span
                        key={k}
                        className="ia-nota-rollo"
                        style={{ left: `${(n.inicio / fin) * 100}%`, width: `${((n.fin - n.inicio) / fin) * 100}%`, top: `calc(${alto - n.midi} * var(--alto-fila))`, "--fuerza": n.fuerza.toFixed(2) } as CSSProperties}
                        title={`${nombreNota(n.midi)}, ${n.inicio.toFixed(2).replace(".", ",")} s`}
                    >
                        {nombreNota(n.midi)}
                    </span>
                ))}
                <i className="ia-rollo-cabezal" aria-hidden="true" />
            </div>
        </figure>
    );
}

function Resumen({ r }: { r: Resultado }) {
    const ms = r.notas.map((n) => n.midi);
    const bajo = Math.min(...ms), alto = Math.max(...ms);
    const semitonos = alto - bajo;
    return (
        <dl className="ia-metricas">
            <div>
                <dt>Notas</dt>
                <dd><b>{r.notas.length}</b><span>En {r.duracion.toLocaleString("es-CL", { maximumFractionDigits: 1 })} segundos de audio.</span></dd>
            </div>
            <div>
                <dt>Tonalidad probable</dt>
                <dd>{r.tono ? <><b>{r.tono}</b><span>La que mejor calza con cuánto suena cada nota.</span></> : <><b>—</b><span>Hacen falta más notas distintas para estimarla.</span></>}</dd>
            </div>
            <div>
                <dt>Tempo</dt>
                <dd>{r.bpm ? <><b>{r.bpm} <small>negras por minuto</small></b><span>El que usa el MIDI que bajas.</span></> : <><b>—</b><span>Con tan pocas notas se usan 120.</span></>}</dd>
            </div>
            <div>
                <dt>Registro</dt>
                <dd><b>{nombreNota(bajo)} a {nombreNota(alto)}</b><span>{semitonos === 0 ? "Una sola nota." : `${semitonos} semitonos entre la más grave y la más aguda.`}</span></dd>
            </div>
        </dl>
    );
}
