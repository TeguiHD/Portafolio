"use client";

import { useEffect, useRef, useState, type ChangeEvent, type CSSProperties, type RefObject } from "react";
import { RUTAS_IA } from "@/lib/ia";
import { megas, reloj, useDocumentoPropio } from "../comun";
import { Despues, useLlegada } from "../guardado/Despues";
import { espectrograma, pintar, type Espectro } from "../espectro";
import { confianza, HZ, leer, MAX_S, ventanas, type DatosAves, type Lectura } from "./trino";

/**
 * «Trino»: graba o toma un audio, lo corta en ventanas de 5 segundos y Perch v2 (en public/ia/trino.worker.js) dice qué
 * ave o anfibio de Chile se oye en cada una. Con la región se prefiere lo que de verdad anda por ahí. Nada sale del equipo.
 */
const PESO_MB = 46;
const MAX_ARCHIVO_S = 900;

type Fase =
    | { t: "inicio" }
    | { t: "grabando"; desde: number }
    | { t: "leyendo" }
    | { t: "modelo"; cargado: number }
    | { t: "escuchando"; hechas: number; total: number }
    | { t: "listo" }
    | { t: "error"; mensaje: string };

type Mensaje =
    | { tipo: "progreso"; cargado: number; total: number }
    | { tipo: "listo" }
    | { tipo: "avance"; id: number; hechas: number; total: number }
    | { tipo: "resultado"; id: number; logits: Float32Array[] }
    | { tipo: "error"; id?: number; mensaje: string };

interface Resultado { lectura: Lectura; espectro: Espectro; url: string; nombre: string; duracion: number; logits: Float32Array[]; desdes: number[] }

export const EJEMPLOS = [
    { archivo: "/ia/trino-chuncho.mp3", nombre: "un chuncho", credito: "Ignacio Vargas, en Cordillera (Región Metropolitana)", obs: "https://www.inaturalist.org/observations/408465555" },
    { archivo: "/ia/trino-gorrion.mp3", nombre: "un gorrión", credito: "David, en Niebla (Los Ríos)", obs: "https://www.inaturalist.org/observations/421523165" },
] as const;

async function audioDe(blob: Blob): Promise<Float32Array> {
    const ctx = new AudioContext({ sampleRate: HZ });
    try {
        const b = await ctx.decodeAudioData(await blob.arrayBuffer());
        const mono = new Float32Array(b.length);
        for (let c = 0; c < b.numberOfChannels; c++) { const canal = b.getChannelData(c); for (let i = 0; i < b.length; i++) mono[i] += canal[i] / b.numberOfChannels; }
        return mono;
    } finally { void ctx.close(); }
}
function duracionDe(blob: Blob): Promise<number | null> {
    return new Promise((ok) => {
        const url = URL.createObjectURL(blob), a = document.createElement("audio");
        const fin = (d: number | null) => { URL.revokeObjectURL(url); a.removeAttribute("src"); ok(d); };
        a.preload = "metadata"; a.onloadedmetadata = () => fin(Number.isFinite(a.duration) ? a.duration : null); a.onerror = () => fin(null);
        setTimeout(() => fin(null), 5000); a.src = url;
    });
}
const tipoGrabacion = () => ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"].find((t) => MediaRecorder.isTypeSupported(t)) ?? "";
const porcentaje = (p: number) => `${Math.round(p * 100)} %`;

export function Trino() {
    useDocumentoPropio("/ia/trino");
    const [fase, setFase] = useState<Fase>({ t: "inicio" });
    const [r, setR] = useState<Resultado | null>(null);
    const [datos, setDatos] = useState<DatosAves | null>(null);
    const [region, setRegion] = useState<number | null>(null);
    const [ahora, setAhora] = useState(0);
    const worker = useRef<Worker | null>(null);
    const listo = useRef(false);
    const pedido = useRef(0);
    const vivo = useRef(true);
    const pidiendo = useRef(false);
    const grabadora = useRef<{ rec: MediaRecorder; stream: MediaStream; ctx: AudioContext; cuadro: number; tope: number } | null>(null);
    const medidor = useRef<HTMLSpanElement>(null);
    const archivo = useRef<HTMLInputElement>(null);
    const lienzo = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        vivo.current = true;
        return () => {
            vivo.current = false;
            worker.current?.terminate(); worker.current = null;
            const g = grabadora.current; grabadora.current = null;
            if (g) { cancelAnimationFrame(g.cuadro); clearTimeout(g.tope); g.stream.getTracks().forEach((t) => t.stop()); void g.ctx.close(); }
        };
    }, []);
    useEffect(() => () => { if (r) URL.revokeObjectURL(r.url); }, [r]);
    const corriendo = fase.t === "grabando";
    useEffect(() => {
        if (!corriendo) return;
        const id = setInterval(() => setAhora(performance.now()), 250);
        return () => clearInterval(id);
    }, [corriendo]);
    // El espectrograma se repinta con el tema: claro u oscuro.
    useEffect(() => {
        const c = lienzo.current; if (!c || !r) return;
        const dibujar = () => { const s = getComputedStyle(c); pintar(c, r.espectro, s.getPropertyValue("--fondo-espectro").trim() || "#fff", s.getPropertyValue("--tinta-espectro").trim() || "#000"); };
        dibujar();
        const obs = new MutationObserver(dibujar); obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-tema", "style"] });
        return () => obs.disconnect();
    }, [r]);
    // Cambiar la región vuelve a ordenar lo ya escuchado, sin pasar el audio otra vez por el modelo.
    useEffect(() => {
        if (!datos) return;
        setR((x) => (x ? { ...x, lectura: leer(x.logits, datos, region, x.desdes) } : x));
    }, [region, datos]);

    const pedir = (m: object, alMensaje: (m: Mensaje) => void, transferir: Transferable[] = []) => {
        if (!vivo.current) return () => {};
        if (!worker.current) {
            worker.current = new Worker(RUTAS_IA.workerTrino, { type: "module" });
            worker.current.addEventListener("error", () => { worker.current = null; listo.current = false; setFase({ t: "error", mensaje: "No se pudo cargar el modelo. Revisa la conexión y vuelve a intentarlo." }); });
        }
        const w = worker.current, oir = (e: MessageEvent<Mensaje>) => alMensaje(e.data);
        w.addEventListener("message", oir); w.postMessage(m, transferir);
        return () => w.removeEventListener("message", oir);
    };

    async function cargarDatos(): Promise<DatosAves> {
        if (datos) return datos;
        const res = await fetch(RUTAS_IA.trinoDatos);
        if (!res.ok) throw new Error("datos");
        const d = (await res.json()) as DatosAves;
        setDatos(d);
        return d;
    }

    async function procesar(blob: Blob, nombre: string) {
        setR(null);
        setFase({ t: "leyendo" });
        const id = ++pedido.current, vigente = () => vivo.current && pedido.current === id;
        const largo = await duracionDe(blob);
        if (!vigente()) return;
        if (largo !== null && largo > MAX_ARCHIVO_S) return setFase({ t: "error", mensaje: `El audio dura más de ${MAX_ARCHIVO_S / 60} minutos. Recórtalo al canto (se escuchan los primeros ${MAX_S} segundos).` });
        let audio: Float32Array, d: DatosAves;
        try { [audio, d] = await Promise.all([audioDe(blob), cargarDatos()]); }
        catch { if (vigente()) setFase({ t: "error", mensaje: "No se pudo leer ese audio. Prueba con otro formato (MP3, M4A, WAV, OGG o WebM)." }); return; }
        if (!vigente()) return;
        if (audio.length > MAX_S * HZ) audio = audio.slice(0, MAX_S * HZ);
        const vs = ventanas(audio);
        if (!vs.length) return setFase({ t: "error", mensaje: "No se oye nada en la grabación. Revisa el micrófono o el volumen del archivo." });
        const escuchar = () => {
            setFase({ t: "escuchando", hechas: 0, total: vs.length });
            const desdes = vs.map((v) => v.desde);
            const soltar = pedir({ tipo: "escuchar", id, ventanas: vs.map((v) => v.datos) }, (m) => {
                if ((m.tipo === "resultado" || m.tipo === "error") && m.id === id) soltar();
                if (pedido.current !== id) return;
                if (m.tipo === "avance" && m.id === id) setFase({ t: "escuchando", hechas: m.hechas, total: m.total });
                if (m.tipo === "error" && m.id === id) setFase({ t: "error", mensaje: "No se pudo escuchar el audio. Vuelve a intentarlo." });
                if (m.tipo !== "resultado" || m.id !== id) return;
                setR({ lectura: leer(m.logits, d, region, desdes), espectro: espectrograma(audio, HZ), url: URL.createObjectURL(blob), nombre, duracion: audio.length / HZ, logits: m.logits, desdes });
                setFase({ t: "listo" });
            }, vs.map((v) => v.datos.buffer));
        };
        if (listo.current) return escuchar();
        setFase({ t: "modelo", cargado: 0 });
        const soltar = pedir({ tipo: "cargar" }, (m) => {
            if (pedido.current !== id) return soltar();
            if (m.tipo === "progreso") setFase({ t: "modelo", cargado: m.cargado });
            else if (m.tipo === "listo") { soltar(); listo.current = true; escuchar(); }
            else if (m.tipo === "error" && m.id === undefined) { soltar(); setFase({ t: "error", mensaje: "No se pudo cargar el modelo. Revisa la conexión y vuelve a intentarlo." }); }
        });
    }

    useLlegada("trino", (l) => void procesar(l.archivo, l.nombre));

    async function grabar() {
        if (pidiendo.current || grabadora.current) return;
        pidiendo.current = true;
        let stream: MediaStream;
        try {
            // Sin supresión de ruido ni de eco: las dos borran cantos agudos y largos, que confunden con ruido.
            stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } });
        } catch (e) {
            pidiendo.current = false;
            if (vivo.current) setFase({ t: "error", mensaje: (e as DOMException)?.name === "NotFoundError" ? "No se encontró un micrófono." : "El navegador no dio permiso para usar el micrófono." });
            return;
        }
        pidiendo.current = false;
        const soltarMicrofono = () => stream.getTracks().forEach((t) => t.stop());
        if (!vivo.current) return soltarMicrofono();
        const tipo = tipoGrabacion();
        let rec: MediaRecorder, ctx: AudioContext;
        try { rec = new MediaRecorder(stream, tipo ? { mimeType: tipo } : undefined); ctx = new AudioContext(); }
        catch { soltarMicrofono(); setFase({ t: "error", mensaje: "Este navegador no puede grabar audio. Prueba eligiendo un archivo." }); return; }
        const partes: Blob[] = [], analizador = ctx.createAnalyser(); analizador.fftSize = 1024;
        ctx.createMediaStreamSource(stream).connect(analizador);
        const muestras = new Float32Array(analizador.fftSize), g = { rec, stream, ctx, cuadro: 0, tope: 0 };
        rec.ondataavailable = (e) => { if (e.data.size) partes.push(e.data); };
        rec.onstop = () => {
            if (grabadora.current === g) grabadora.current = null;
            cancelAnimationFrame(g.cuadro); clearTimeout(g.tope); void ctx.close(); soltarMicrofono();
            if (vivo.current) void procesar(new Blob(partes, { type: rec.mimeType || tipo }), "grabación");
        };
        const medir = () => {
            analizador.getFloatTimeDomainData(muestras); let s = 0; for (const x of muestras) s += x * x;
            medidor.current?.style.setProperty("--nivel", Math.min(1, Math.max(0, (20 * Math.log10(Math.sqrt(s / muestras.length) || 1e-6) + 60) / 50)).toFixed(3));
            g.cuadro = requestAnimationFrame(medir);
        };
        g.cuadro = requestAnimationFrame(medir);
        g.tope = window.setTimeout(() => { if (rec.state === "recording") rec.stop(); }, MAX_S * 1000);
        grabadora.current = g; rec.start(); setR(null);
        setFase({ t: "grabando", desde: performance.now() }); setAhora(performance.now());
    }
    const detener = () => { if (grabadora.current?.rec.state === "recording") grabadora.current.rec.stop(); };
    const alElegir = (e: ChangeEvent<HTMLInputElement>) => {
        const f = e.target.files?.[0]; e.target.value = "";
        if (!f) return;
        if (f.size > 100e6) return setFase({ t: "error", mensaje: "El archivo pesa más de 100 MB. Prueba con uno más chico." });
        void procesar(f, f.name);
    };
    async function ejemplo(k: number) {
        const e = EJEMPLOS[k];
        setFase({ t: "leyendo" });
        try { const res = await fetch(e.archivo); if (!res.ok) throw new Error(); await procesar(await res.blob(), e.nombre); }
        catch { if (vivo.current) setFase({ t: "error", mensaje: "No se pudo bajar el ejemplo. Revisa la conexión." }); }
    }

    const ocupado = fase.t === "grabando" || fase.t === "leyendo" || fase.t === "modelo" || fase.t === "escuchando";
    const regiones = datos?.regiones ?? REGIONES;

    return (
        <div className="ia-caso tr-caso">
            <div className="ia-fuente">
                {fase.t === "grabando" ? (
                    <div className="ia-grabando">
                        <span className="ia-punto" aria-hidden="true" />
                        <span className="ia-reloj" role="timer" aria-live="off">{reloj((ahora - fase.desde) / 1000)}</span>
                        <span ref={medidor} className="ia-nivel" aria-hidden="true"><i /></span>
                        <button type="button" className="boton lleno" onClick={detener}>Detener y reconocer</button>
                    </div>
                ) : (
                    <div className="ia-acciones">
                        <button type="button" className="boton lleno" onClick={() => void grabar()} disabled={ocupado}>Escuchar con el micrófono</button>
                        <button type="button" className="boton linea" onClick={() => archivo.current?.click()} disabled={ocupado}>Elegir un audio</button>
                        <input ref={archivo} type="file" accept="audio/*,video/*" hidden onChange={alElegir} />
                    </div>
                )}
                <div className="tr-fila">
                    <label className="tr-region">
                        <span>Dónde se grabó</span>
                        <select value={region ?? ""} onChange={(e) => setRegion(e.target.value === "" ? null : Number(e.target.value))}>
                            <option value="">En cualquier parte de Chile</option>
                            {regiones.map((n, i) => ({ n, i })).sort((a, b) => a.n.localeCompare(b.n, "es")).map(({ n, i }) => <option key={n} value={i}>{n}</option>)}
                        </select>
                    </label>
                    <p className="tr-ejemplos">
                        <span>O prueba con</span>
                        {EJEMPLOS.map((e, k) => <button key={e.archivo} type="button" className="boton linea chico" onClick={() => void ejemplo(k)} disabled={ocupado}>{e.nombre}</button>)}
                    </p>
                </div>
                <p className="ia-nota">
                    Graba cerca del canto, sin hablar encima, hasta {MAX_S} segundos. Conoce 486 aves y 13 anfibios de Chile. La primera vez baja el modelo
                    (unos {PESO_MB} MB) y queda guardado. El audio no sale de tu equipo.
                </p>
            </div>

            <div className="ia-estado" role="status">
                {fase.t === "leyendo" && <p>Leyendo el audio…</p>}
                {fase.t === "modelo" && (<><p>Bajando el modelo: {megas(fase.cargado)} de unos {PESO_MB} MB</p><progress max={PESO_MB * 1e6} value={Math.min(fase.cargado, PESO_MB * 1e6)} aria-label="Descarga del modelo" /></>)}
                {fase.t === "escuchando" && (<><p>Escuchando de a 5 segundos…</p><progress max={fase.total} value={fase.hechas} aria-label="Análisis en curso" /></>)}
                {fase.t === "error" && <p className="ia-error">{fase.mensaje}</p>}
            </div>

            {r && fase.t === "listo" && <Resultado r={r} lienzo={lienzo} />}
        </div>
    );
}

function Resultado({ r, lienzo }: { r: Resultado; lienzo: RefObject<HTMLCanvasElement | null> }) {
    const l = r.lectura, [primera, ...otras] = l.especies;
    return (
        <div className="ia-resultado tr-resultado">
            <div className="ia-medio">
                <div className="tr-veredicto" data-claro={l.claro || undefined}>
                    {l.claro ? (
                        <>
                            <p className="tr-seguro">{confianza(primera.p)}, {porcentaje(primera.p)}</p>
                            <h3 className="tr-nombre">{primera.nombre}</h3>
                            <p className="tr-cientifico"><i>{primera.cientifico}</i>{primera.anfibio ? ", un anfibio" : ""}</p>
                        </>
                    ) : (
                        <>
                            <h3 className="tr-nombre tr-nombre-dudoso">No se oye un ave con claridad</h3>
                            <p className="tr-cientifico">{l.sonido ? `Se oye más bien ${l.sonido}. ` : ""}Si hay un canto de fondo, lo más parecido es {primera.nombre.toLowerCase()}.</p>
                        </>
                    )}
                </div>
                <figure className="tr-espectro" aria-labelledby="tr-espectro-pie">
                    <div className="tr-lienzo">
                        <canvas ref={lienzo} aria-hidden="true" />
                        {l.momentos.map((m, k) => (
                            <span key={k} className="tr-tramo" style={{ "--de": m.desde / r.duracion, "--a": Math.min(1, m.hasta / r.duracion) } as CSSProperties}>{m.nombre}</span>
                        ))}
                    </div>
                    <figcaption id="tr-espectro-pie">
                        {reloj(r.duracion)} de audio. Abajo los sonidos graves y arriba los agudos, hasta 12 kHz{l.momentos.length ? "; las franjas marcan dónde canta cada especie." : "."}
                    </figcaption>
                </figure>
                <audio controls src={r.url} preload="metadata"><track kind="captions" /></audio>
                <Despues caso="trino" resultado={r.url} version={r} pieza={async () => ({
                    titulo: l.claro ? primera.nombre : "Canto sin reconocer", nombre: /\.[a-z0-9]{2,5}$/i.test(r.nombre) ? r.nombre : "", archivo: await (await fetch(r.url)).blob(),
                    texto: l.especies.map((e) => `${e.nombre} (${e.cientifico}), ${porcentaje(e.p)}`).join("\n"),
                })} />
            </div>
            <div>
                <h3 className="ia-subtitulo">{l.claro ? "Lo que también podría ser" : "Lo más parecido"}</h3>
                <ol className="tr-lista">
                    {(l.claro ? otras : l.especies).map((e) => (
                        <li key={e.i} style={{ "--p": e.p } as CSSProperties}>
                            <span className="tr-lista-nombre">{e.nombre} <i>{e.cientifico}</i></span>
                            <b>{porcentaje(e.p)}</b>
                            <a href={`https://www.inaturalist.org/taxa/search?q=${encodeURIComponent(e.cientifico)}`} target="_blank" rel="noopener noreferrer">Ver fotos y cantos<span className="ia-oculto"> de {e.nombre}, en iNaturalist (se abre en otra pestaña)</span></a>
                        </li>
                    ))}
                </ol>
                <p className="ia-nota">
                    En 194 grabaciones de Chile que el modelo nunca había oído, acertó a la primera tres de cada cuatro veces y dejó la especie correcta entre las
                    tres primeras casi nueve de cada diez. Cuando dice «casi seguro» acierta nueve de cada diez.
                </p>
            </div>
        </div>
    );
}

const REGIONES = ["Aysén", "Antofagasta", "La Araucanía", "Arica y Parinacota", "Atacama", "Biobío", "Coquimbo", "O'Higgins", "Los Lagos", "Los Ríos", "Magallanes", "Maule", "Ñuble", "Metropolitana", "Tarapacá", "Valparaíso"];
