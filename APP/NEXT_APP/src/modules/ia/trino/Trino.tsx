"use client";

import { useEffect, useRef, useState, type ChangeEvent, type CSSProperties, type RefObject } from "react";
import { RUTAS_IA } from "@/lib/ia";
import { bajarTexto, megas, reloj, useDocumentoPropio } from "../comun";
import { Despues, useLlegada } from "../guardado/Despues";
import { espectrograma, pintar, type Espectro } from "../espectro";
import { ANFIBIOS, AVES } from "./cuantas";
import { aLista, confianza, HZ, leer, MAX_S, ventanas, type DatosAves, type Especie, type Lectura } from "./trino";

/**
 * «Trino»: graba o toma un audio de hasta diez minutos y BirdNET+ V3 (en public/ia/trino.worker.js) dice, de a 3 segundos, qué aves o
 * anfibios de Chile se oyen, en qué momentos y con cuánta seguridad. Nada sale del equipo.
 */
const PESO_MB = 42;
/** Con el micrófono, hasta tres minutos. */
const GRABA_S = 180;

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
    | { tipo: "resultado"; id: number; puntajes: Float32Array[] }
    | { tipo: "error"; id?: number; mensaje: string };

interface Resultado { lectura: Lectura; espectro: Espectro; url: string; nombre: string; duracion: number; puntajes: Float32Array[]; desdes: number[] }

export const EJEMPLOS = [
    { archivo: "/ia/trino-chuncho.mp3", nombre: "un chuncho", credito: "Ignacio Vargas, en Cordillera (Región Metropolitana)", obs: "https://www.inaturalist.org/observations/408465555" },
    { archivo: "/ia/trino-gorrion.mp3", nombre: "un gorrión", credito: "David, en Niebla (Los Ríos)", obs: "https://www.inaturalist.org/observations/421523165" },
] as const;

async function audioDe(blob: Blob): Promise<Float32Array> {
    const b = await new OfflineAudioContext(1, 1, HZ).decodeAudioData(await blob.arrayBuffer()), c = b.numberOfChannels;
    if (c === 1) return b.getChannelData(0);
    const mono = new Float32Array(b.length);
    for (let k = 0; k < c; k++) { const canal = b.getChannelData(k); for (let i = 0; i < b.length; i++) mono[i] += canal[i] / c; }
    return mono;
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
    // La región puede cambiar mientras el modelo escucha: se usa la que esté al terminar.
    const zona = useRef<number | null>(null);
    const elegirZona = (n: number | null) => { zona.current = n; setRegion(n); };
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
    // Por dirección y no por resultado: cambiar la región hace un resultado nuevo con el mismo audio.
    const url = r?.url;
    useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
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
        setR((x) => (x ? { ...x, lectura: leer(x.puntajes, datos, region, x.desdes) } : x));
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
        if (largo !== null && largo > MAX_S + 1) return setFase({ t: "error", mensaje: `El audio dura más de ${MAX_S / 60} minutos. Córtalo en partes y revisa una a la vez.` });
        let audio: Float32Array, d: DatosAves;
        try { [audio, d] = await Promise.all([audioDe(blob), cargarDatos()]); }
        catch { if (vigente()) setFase({ t: "error", mensaje: "No se pudo leer ese audio. Prueba con otro formato (MP3, M4A, WAV, OGG o WebM)." }); return; }
        if (!vigente()) return;
        if (audio.length > MAX_S * HZ) audio = audio.slice(0, MAX_S * HZ);
        const desdes = ventanas(audio);
        if (!desdes.length) return setFase({ t: "error", mensaje: "No se oye nada en la grabación. Revisa el micrófono o el volumen del archivo." });
        const escuchar = () => {
            setFase({ t: "escuchando", hechas: 0, total: desdes.length });
            const espectro = espectrograma(audio, HZ, 800, 512, 12000, Math.min(12, Math.ceil(audio.length / HZ / 15)));
            const duracion = audio.length / HZ, soltar = pedir({ tipo: "escuchar", id, audio, desdes }, (m) => {
                if ((m.tipo === "resultado" || m.tipo === "error") && m.id === id) soltar();
                if (pedido.current !== id) return;
                if (m.tipo === "avance" && m.id === id) setFase({ t: "escuchando", hechas: m.hechas, total: m.total });
                if (m.tipo === "error" && m.id === id) setFase({ t: "error", mensaje: "No se pudo escuchar el audio. Vuelve a intentarlo." });
                if (m.tipo !== "resultado" || m.id !== id) return;
                setR({ lectura: leer(m.puntajes, d, zona.current, desdes), espectro, url: URL.createObjectURL(blob), nombre, duracion, puntajes: m.puntajes, desdes });
                setFase({ t: "listo" });
            }, audio.byteOffset === 0 && audio.byteLength === audio.buffer.byteLength ? [audio.buffer] : []);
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
        g.tope = window.setTimeout(() => { if (rec.state === "recording") rec.stop(); }, GRABA_S * 1000);
        grabadora.current = g; rec.start(); setR(null);
        setFase({ t: "grabando", desde: performance.now() }); setAhora(performance.now());
    }
    const dejar = () => { worker.current?.postMessage({ tipo: "dejar" }); pedido.current++; setFase({ t: "inicio" }); };
    const detener = () => { if (grabadora.current?.rec.state === "recording") grabadora.current.rec.stop(); };
    const alElegir = (e: ChangeEvent<HTMLInputElement>) => {
        const f = e.target.files?.[0]; e.target.value = "";
        if (!f) return;
        if (f.size > 200e6) return setFase({ t: "error", mensaje: "El archivo pesa más de 200 MB. Prueba con uno más chico." });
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
                        <select value={region ?? ""} onChange={(e) => elegirZona(e.target.value === "" ? null : Number(e.target.value))}>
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
                    Graba cerca del canto, sin hablar encima, hasta {GRABA_S / 60} minutos, o elige un audio de hasta {MAX_S / 60}. Conoce {AVES} aves y {ANFIBIOS} anfibios de Chile.
                    La primera vez baja el modelo (unos {PESO_MB}&nbsp;MB) y queda guardado. El audio no sale de tu equipo.
                </p>
            </div>

            <div className="ia-estado" role="status">
                {fase.t === "leyendo" && <p>Leyendo el audio…</p>}
                {fase.t === "modelo" && (<><p>Bajando el modelo: {megas(fase.cargado)} de unos {PESO_MB}&nbsp;MB</p><progress max={PESO_MB * 1e6} value={Math.min(fase.cargado, PESO_MB * 1e6)} aria-label="Descarga del modelo" /></>)}
                {fase.t === "escuchando" && (<><p>Escuchando: {Math.round((fase.hechas / fase.total) * 100)}&nbsp;%</p><progress max={fase.total} value={fase.hechas} aria-label="Análisis en curso" />{fase.total > 40 && <button type="button" className="boton linea chico" onClick={dejar}>Dejarlo</button>}</>)}
                {fase.t === "error" && <p className="ia-error">{fase.mensaje}</p>}
            </div>

            {r && fase.t === "listo" && <Resultado r={r} lienzo={lienzo} region={region === null ? null : regiones[region]} />}
        </div>
    );
}

const lista = new Intl.ListFormat("es", { type: "conjunction" });
function Resultado({ r, lienzo, region }: { r: Resultado; lienzo: RefObject<HTMLCanvasElement | null>; region: string | null }) {
    const l = r.lectura, [primera, ...mas] = l.oidas, audio = useRef<HTMLAudioElement>(null), [va, setVa] = useState(0);
    const ir = (s: number) => { const a = audio.current; if (!a) return; a.currentTime = Math.max(0, Math.min(r.duracion - 0.1, s)); void a.play().catch(() => {}); };
    const base = r.nombre.replace(/\.[a-z0-9]{2,5}$/i, "") || "trino";
    return (
        <div className="ia-resultado tr-resultado">
            <div className="ia-medio">
                <div className="tr-veredicto" data-claro={primera ? "" : undefined}>
                    {primera ? (
                        <>
                            <p className="tr-seguro">{mas.length ? `Se oyen ${l.oidas.length} especies` : `${confianza(primera.p)}, ${porcentaje(primera.p)}`}</p>
                            <h3 className={mas.length ? "tr-nombre tr-nombre-varias" : "tr-nombre"}>{lista.format(l.oidas.slice(0, 4).map((e, k) => (k ? e.nombre.toLowerCase() : e.nombre)).concat(l.oidas.length > 4 ? [`${l.oidas.length - 4} más`] : []))}</h3>
                            {!mas.length && <p className="tr-cientifico"><i>{primera.cientifico}</i>{primera.anfibio ? ", un anfibio" : ""}</p>}
                        </>
                    ) : (
                        <>
                            <h3 className="tr-nombre tr-nombre-dudoso">No se oye un ave con claridad</h3>
                            <p className="tr-cientifico">{l.sonido ? `Se oye más bien ${l.sonido}. ` : ""}{l.otras.length ? `Si hay un canto de fondo, lo más parecido es ${l.otras[0].nombre.toLowerCase()}.` : "Prueba grabando más cerca del canto."}</p>
                        </>
                    )}
                </div>
                <figure className="tr-espectro" aria-labelledby="tr-espectro-pie" style={{ "--va": va / r.duracion } as CSSProperties}>
                    <div className="tr-lienzo" onClick={(e) => { const c = e.currentTarget.getBoundingClientRect(); ir(((e.clientX - c.left) / c.width) * r.duracion); }}>
                        <canvas ref={lienzo} aria-hidden="true" />
                    </div>
                    {l.oidas.length > 0 && (
                        <ul className="tr-pistas">
                            {l.oidas.slice(0, 8).map((e) => (
                                <li key={e.i}>
                                    <span>{e.nombre}</span>
                                    <div>{e.tramos.map((t) => <button key={t.desde} type="button" style={{ "--de": t.desde / r.duracion, "--a": Math.min(1, t.hasta / r.duracion) } as CSSProperties} onClick={() => ir(t.desde)} aria-label={`Oír ${e.nombre.toLowerCase()} desde ${reloj(t.desde)}`} />)}</div>
                                </li>
                            ))}
                        </ul>
                    )}
                    <figcaption id="tr-espectro-pie">
                        {reloj(r.duracion)} de audio. Abajo los sonidos graves y arriba los agudos, hasta 12 kHz{l.oidas.length ? "; las franjas marcan dónde canta cada especie, y al tocarlas suena." : "."}
                    </figcaption>
                </figure>
                <audio ref={audio} controls src={r.url} preload="metadata" onTimeUpdate={(e) => setVa(e.currentTarget.currentTime)}><track kind="captions" /></audio>
                <Despues caso="trino" resultado={r.url} version={r} pieza={async () => ({
                    titulo: primera ? lista.format(l.oidas.slice(0, 3).map((e) => e.nombre)) : "Canto sin reconocer", nombre: /\.[a-z0-9]{2,5}$/i.test(r.nombre) ? r.nombre : "", archivo: await (await fetch(r.url)).blob(),
                    texto: [...l.oidas, ...l.otras].map((e) => `${e.nombre} (${e.cientifico}), ${porcentaje(e.p)}`).join("\n"),
                })} />
            </div>
            <div>
                {l.oidas.length > 0 && (<>
                    <h3 className="ia-subtitulo">Lo que se oye</h3>
                    <ListaAves aves={l.oidas} region={region} />
                    <p className="tr-bajar"><button type="button" onClick={() => bajarTexto(`${base}-aves.csv`, aLista(l.oidas), "text/csv")}>Bajar como planilla</button></p>
                </>)}
                {l.otras.length > 0 && (<>
                    <h3 className="ia-subtitulo">{l.oidas.length ? "Lo que también podría ser" : "Lo más parecido"}</h3>
                    <ListaAves aves={l.otras} region={region} />
                </>)}
                <p className="ia-nota">
                    El porcentaje es qué tan seguido acierta cuando da ese puntaje, medido con 953 grabaciones de Chile. Para anotar un ave rara, compárala con sus cantos o pregúntale a alguien que sepa.
                </p>
            </div>
        </div>
    );
}
function ListaAves({ aves, region }: { aves: Especie[]; region: string | null }) {
    return (
        <ol className="tr-lista">
            {aves.map((e) => (
                <li key={e.i} style={{ "--p": e.p } as CSSProperties}>
                    <span className="tr-lista-nombre">{e.nombre} <i>{e.cientifico}</i></span>
                    <b>{porcentaje(e.p)}</b>
                    {e.rara && <small>Casi sin registros en {region ?? "Chile"}: tómalo con duda.</small>}
                    <a href={`https://www.inaturalist.org/taxa/search?q=${encodeURIComponent(e.cientifico)}`} target="_blank" rel="noopener noreferrer">Ver fotos y cantos<span className="ia-oculto"> de {e.nombre}, en iNaturalist (se abre en otra pestaña)</span></a>
                </li>
            ))}
        </ol>
    );
}
const REGIONES = ["Aysén", "Antofagasta", "La Araucanía", "Arica y Parinacota", "Atacama", "Biobío", "Coquimbo", "O'Higgins", "Los Lagos", "Los Ríos", "Magallanes", "Maule", "Ñuble", "Metropolitana", "Tarapacá", "Valparaíso"];
